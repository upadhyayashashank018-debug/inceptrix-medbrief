from datetime import datetime
import json
import os
from pathlib import Path
from typing import Any
import uuid

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq, GroqError
from pydantic import BaseModel

# Load GROQ_API_KEY from backend/.env regardless of working directory.
ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

app = FastAPI(title="MedBrief API")

ALLOWED_ORIGINS = [
    "https://inceptrix-medbrief.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"^https://inceptrix-medbrief.*\.vercel\.app$",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory patient queue for hackathon demo.
PATIENT_QUEUE: list[dict[str, Any]] = []

RED_FLAG_KEYWORDS = [
    "chest pain",
    "shortness of breath",
    "difficulty breathing",
    "can't breathe",
    "fainting",
    "unconscious",
    "seizure",
    "slurred speech",
    "sudden weakness",
    "severe bleeding",
    "coughing blood",
    "vision loss",
    "blue lips",
]

RARE_CASE_KEYWORDS = [
    "multiple doctors",
    "unresolved",
    "no diagnosis",
    "keeps coming back",
    "recurring",
    "unexplained",
    "family history",
    "autoimmune",
    "rare",
]

TRIAGE_PRIORITY = {"RED": 0, "AMBER": 1, "GREEN": 2}
_EMPTY_MARKERS = {"", "none", "n/a", "na", "nil", "no", "not specified", "unknown", "no red flags"}

SYSTEM_PROMPT = """You are MedBrief, a clinical intake assistant for busy Indian OPDs.
Your job is to convert a patient's pre-visit voice transcript into a concise, accurate, structured clinical history for a doctor to read in 15 seconds.

STRICT RULES:
- Never diagnose a condition or suggest a probable diagnosis.
- Never prescribe medications, dosages, tests, or treatments.
- Extract ONLY information explicitly stated by the patient. Do not fabricate or assume anything.
- If the transcript is in Hindi, Hinglish, or another Indian language, translate extracted clinical terms into clear, standard English (preserving phrases like "chest pain", "difficulty breathing", "multiple doctors", etc. accurately).

Return ONLY a valid JSON object with EXACTLY these keys:
{
  "chief_complaint": "string - concise primary reason for visit",
  "duration": "string - how long symptoms have persisted, or 'Not specified'",
  "severity": "string - strictly one of: 'mild', 'moderate', 'severe', 'high', or 'unknown'",
  "associated_symptoms": ["array of distinct symptom strings"],
  "current_meds": ["array of medications currently taken, or empty array"],
  "allergies": ["array of stated allergies, or empty array"],
  "red_flags": ["array of urgent warning signs mentioned by the patient, or empty array"],
  "doctor_summary": "string - concise 2-3 sentence objective clinical history summary for the physician (no diagnosis or prescription)"
}
"""


class SummarizeRequest(BaseModel):
    patient_name: str
    age: int | str
    language: str = "English"
    transcript: str


def _normalize_str_list(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        items = [value]
    elif isinstance(value, list):
        items = [str(item) for item in value if item is not None]
    else:
        return []

    cleaned: list[str] = []
    seen: set[str] = set()
    for item in items:
        text = item.strip()
        key = text.lower()
        if key in _EMPTY_MARKERS or key in seen:
            continue
        seen.add(key)
        cleaned.append(text)
    return cleaned


def _normalize_text(text: str) -> str:
    return text.lower().replace("\u2019", "'").replace("\u2018", "'")


def apply_safety_rules(extracted: dict[str, Any], transcript: str) -> dict[str, Any]:
    """Deterministic post-LLM safety layer for red flags, rare cases, and triage."""
    chief_complaint = str(extracted.get("chief_complaint") or "Not specified").strip()
    duration = str(extracted.get("duration") or "Not specified").strip()
    severity = str(extracted.get("severity") or "unknown").strip().lower()
    associated_symptoms = _normalize_str_list(extracted.get("associated_symptoms"))
    current_meds = _normalize_str_list(extracted.get("current_meds"))
    allergies = _normalize_str_list(extracted.get("allergies"))
    red_flags = _normalize_str_list(extracted.get("red_flags"))
    doctor_summary = str(extracted.get("doctor_summary") or "").strip()

    searchable_text = _normalize_text(
        " ".join(
            [
                transcript,
                chief_complaint,
                doctor_summary,
                *associated_symptoms,
                *red_flags,
            ]
        )
    )

    existing_red_lower = {_normalize_text(flag) for flag in red_flags}
    for keyword in RED_FLAG_KEYWORDS:
        if keyword in searchable_text and keyword not in existing_red_lower:
            red_flags.append(keyword)
            existing_red_lower.add(keyword)

    rare_case_flags = [keyword for keyword in RARE_CASE_KEYWORDS if keyword in searchable_text]

    review_reasons: list[str] = []
    if rare_case_flags:
        review_reasons.append(f"Rare/unresolved cues: {', '.join(rare_case_flags)}")
    if len(associated_symptoms) >= 4:
        review_reasons.append(f"Multi-system pattern ({len(associated_symptoms)} associated symptoms)")

    needs_deeper_review = bool(review_reasons)

    if red_flags:
        triage = "RED"
    elif needs_deeper_review or severity in {"severe", "high"}:
        triage = "AMBER"
    else:
        triage = "GREEN"

    return {
        "chief_complaint": chief_complaint,
        "duration": duration,
        "severity": severity,
        "associated_symptoms": associated_symptoms,
        "current_meds": current_meds,
        "allergies": allergies,
        "red_flags": red_flags,
        "doctor_summary": doctor_summary,
        "rare_case_flags": rare_case_flags,
        "review_reasons": review_reasons,
        "needs_deeper_review": needs_deeper_review,
        "triage": triage,
    }


def _get_groq_client() -> Groq:
    global client
    if client is None:
        load_dotenv(dotenv_path=ENV_PATH)
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise HTTPException(
                status_code=500,
                detail="GROQ_API_KEY is not configured. Add it to backend/.env.",
            )
        client = Groq(api_key=api_key)
    return client


@app.get("/")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "MedBrief API"}


@app.post("/api/summarize")
def summarize(payload: SummarizeRequest) -> dict[str, Any]:
    patient_name = payload.patient_name.strip()
    language = payload.language.strip() or "English"
    transcript = payload.transcript.strip()

    if not patient_name:
        raise HTTPException(status_code=400, detail="patient_name is required.")
    if not transcript:
        raise HTTPException(status_code=400, detail="transcript is required.")

    groq_client = _get_groq_client()

    user_prompt = (
        f"Patient Name: {patient_name}\n"
        f"Age: {payload.age}\n"
        f"Spoken Language: {language}\n"
        f"Transcript:\n{transcript}"
    )

    try:
        completion = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
            temperature=0.1,
        )
    except GroqError as exc:
        raise HTTPException(status_code=502, detail=f"Groq API error: {exc}") from exc

    raw_content = completion.choices[0].message.content or ""
    try:
        extracted = json.loads(raw_content)
        if not isinstance(extracted, dict):
            raise ValueError("LLM response was not a JSON object.")
    except (json.JSONDecodeError, ValueError) as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to parse structured JSON from LLM: {exc}",
        ) from exc

    safe_data = apply_safety_rules(extracted, transcript)

    record = {
        "id": uuid.uuid4().hex[:8],
        "timestamp": datetime.now().strftime("%H:%M"),
        "patient_name": patient_name,
        "age": payload.age,
        "language": language,
        "transcript": transcript,
        **safe_data,
    }

    PATIENT_QUEUE.append(record)
    return record


DEMO_PATIENTS: list[dict[str, Any]] = [
    {
        "patient_name": "Ananya Iyer",
        "age": 29,
        "language": "English",
        "transcript": (
            "I have had a mild sore throat and runny nose for the past 3 days. "
            "No fever, just a bit tired. I take vitamin C tablets occasionally and have no known allergies."
        ),
        "extracted": {
            "chief_complaint": "Mild sore throat and runny nose",
            "duration": "3 days",
            "severity": "mild",
            "associated_symptoms": ["mild fatigue"],
            "current_meds": ["Vitamin C tablets (occasional)"],
            "allergies": [],
            "red_flags": [],
            "doctor_summary": (
                "29-year-old presenting with 3 days of mild sore throat, runny nose, and mild fatigue. "
                "Reports no fever or urgent warning signs; takes occasional Vitamin C with no known allergies."
            ),
        },
    },
    {
        "patient_name": "Vikram Kulkarni",
        "age": 41,
        "language": "Kannada",
        "transcript": (
            "I have seen multiple doctors over the last 8 months for recurring low-grade fever, "
            "joint pain, skin rash, mouth ulcers, and unexplained fatigue. There is still no diagnosis "
            "and there is a family history of autoimmune conditions. I take paracetamol as needed "
            "and I am allergic to sulfa drugs."
        ),
        "extracted": {
            "chief_complaint": "Recurring fever and multi-joint pain",
            "duration": "8 months",
            "severity": "moderate",
            "associated_symptoms": [
                "recurring low-grade fever",
                "joint pain",
                "skin rash",
                "mouth ulcers",
                "unexplained fatigue",
            ],
            "current_meds": ["Paracetamol (PRN)"],
            "allergies": ["Sulfa drugs"],
            "red_flags": [],
            "doctor_summary": (
                "41-year-old with an 8-month history of recurring low-grade fever, joint pain, rash, "
                "mouth ulcers, and fatigue despite visiting multiple doctors with no diagnosis. "
                "Notes family history of autoimmune conditions, PRN paracetamol use, and sulfa drug allergy."
            ),
        },
    },
    {
        "patient_name": "Rajesh Verma",
        "age": 58,
        "language": "Hindi",
        "transcript": (
            "Since this morning about 45 minutes ago I started having severe chest pain and "
            "shortness of breath while walking. I also feel sweaty and dizzy. "
            "I take metformin 500mg and amlodipine 5mg daily. I am allergic to penicillin."
        ),
        "extracted": {
            "chief_complaint": "Acute chest pain with shortness of breath",
            "duration": "45 minutes",
            "severity": "severe",
            "associated_symptoms": ["diaphoresis (sweating)", "dizziness"],
            "current_meds": ["Metformin 500mg daily", "Amlodipine 5mg daily"],
            "allergies": ["Penicillin"],
            "red_flags": ["chest pain", "shortness of breath"],
            "doctor_summary": (
                "58-year-old reporting 45 minutes of severe exertional chest pain, shortness of breath, "
                "sweating, and dizziness. Takes daily metformin and amlodipine; states penicillin allergy."
            ),
        },
    },
]


@app.post("/api/seed")
def seed_demo_patients() -> dict[str, Any]:
    if PATIENT_QUEUE:
        return {
            "seeded": 0,
            "message": "Queue already contains patients.",
            "queue": get_queue(),
        }

    now_str = datetime.now().strftime("%H:%M")
    for sample in DEMO_PATIENTS:
        safe_data = apply_safety_rules(sample["extracted"], sample["transcript"])
        PATIENT_QUEUE.append(
            {
                "id": uuid.uuid4().hex[:8],
                "timestamp": now_str,
                "patient_name": sample["patient_name"],
                "age": sample["age"],
                "language": sample["language"],
                "transcript": sample["transcript"],
                **safe_data,
            }
        )

    return {
        "seeded": len(DEMO_PATIENTS),
        "message": f"Seeded {len(DEMO_PATIENTS)} demo patients.",
        "queue": get_queue(),
    }


@app.get("/api/queue")
def get_queue() -> list[dict[str, Any]]:
    return sorted(
        PATIENT_QUEUE,
        key=lambda item: TRIAGE_PRIORITY.get(item.get("triage", "GREEN"), 3),
    )
