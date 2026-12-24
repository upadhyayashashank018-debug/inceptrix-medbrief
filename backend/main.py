from datetime import datetime
import json
import os
from pathlib import Path
import re
from typing import Any
import uuid

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq, GroqError
from pydantic import BaseModel, Field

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

# In-memory patient queue and sequential OPD token counter.
PATIENT_QUEUE: list[dict[str, Any]] = []
TOKEN_COUNTER = 0

# Doctor-approved deterministic red-flag rules (rule name -> multilingual trigger keywords).
RED_FLAG_RULES: list[tuple[str, list[str]]] = [
    (
        "Breathing difficulty / shortness of breath",
        [
            "breathing difficulty",
            "difficulty breathing",
            "shortness of breath",
            "can't breathe",
            "cannot breathe",
            "breathless",
            "saans",
            "सांस",
            "ಉಸಿರಾಟ",
            "ಉಸಿರಾಡಲು",
        ],
    ),
    (
        "Chest pain",
        [
            "chest pain",
            "chest tightness",
            "chest pressure",
            "seene mein dard",
            "सीने में दर्द",
            "छाती में दर्द",
            "ಎದೆ ನೋವು",
        ],
    ),
    (
        "Confusion / severe drowsiness / seizures",
        [
            "confusion",
            "confused",
            "drowsiness",
            "severe drowsiness",
            "drowsy",
            "seizure",
            "seizures",
            "fits",
            "fainting",
            "unconscious",
            "slurred speech",
            "sudden weakness",
            "behosh",
            "बेहोश",
            "भ्रम",
            "दौरा",
            "ಗೊಂದಲ",
            "ಮಂಪರು",
            "ಪ್ರಜ್ಞೆ",
            "ಫಿಟ್ಸ್",
        ],
    ),
    (
        "Fever > 7 days or persistent vomiting/dehydration",
        [
            ">7 days",
            "> 7 days",
            "more than 7 days",
            "over 7 days",
            "persistent vomiting",
            "continuous vomiting",
            "dehydration",
            "unable to keep fluids",
            "लगातार उल्टी",
            "पानी की कमी",
            "7 दिन से ज्यादा",
            "ಪದೇ ಪದೇ ವಾಂತಿ",
            "ನಿರ್ಜಲೀಕರಣ",
            "7 ದಿನಕ್ಕಿಂತ ಹೆಚ್ಚು",
        ],
    ),
    (
        "Bleeding / severe rash",
        [
            "bleeding",
            "severe bleeding",
            "coughing blood",
            "blood in vomit",
            "blood in stool",
            "severe rash",
            "purple rash",
            "petechiae",
            "blue lips",
            "vision loss",
            "खून",
            "रक्तस्राव",
            "ರಕ್ತಸ್ರಾವ",
            "ರಕ್ತ",
            "ತೀವ್ರ ದದ್ದು",
        ],
    ),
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

_DURATION_OVER_7_RE = re.compile(
    r"\b(?:[8-9]|\d{2,})\s*days?\b|\b(?:[2-9]|\d{2,})\s*weeks?\b|\b\d+\s*months?\b",
    re.IGNORECASE,
)

SYSTEM_PROMPT = """You are MedBrief, a fever-focused clinical intake assistant for small and government Indian OPDs.
Convert a patient's pre-visit guided intake and voice notes into a crisp, 15-second objective clinical brief for the physician.

STRICT RULES:
- Never diagnose a condition or suggest a probable diagnosis.
- Never prescribe medications, dosages, tests, or treatments.
- Extract ONLY facts explicitly stated by the patient. Never invent data.
- Preserve every red-flag warning sign accurately in standard English (e.g., "breathing difficulty", "chest pain", "confusion", "drowsiness", "seizures", "bleeding", "severe rash", "persistent vomiting").
- If input is in Hindi, Hinglish, or Kannada, translate clinical terms accurately into standard English.

Return ONLY a valid JSON object with EXACTLY these keys:
{
  "chief_complaint": "string - concise fever/primary reason for visit",
  "duration": "string - fever duration (e.g. 'Today', '2-3 days', '4-7 days', '>7 days')",
  "severity": "string - strictly one of: 'mild', 'moderate', 'severe', 'high', or 'unknown'",
  "associated_symptoms": ["array of distinct symptom strings"],
  "current_meds": ["array of medications currently taken, or empty array"],
  "allergies": ["array of stated allergies or chronic conditions, or empty array"],
  "red_flags": ["array of urgent warning signs mentioned by the patient, or empty array"],
  "doctor_summary": "string - concise 2-sentence objective clinical history summary for a 15-second OPD scan (no diagnosis or prescription)"
}
"""


class SummarizeRequest(BaseModel):
    patient_name: str = ""
    age: int | str = ""
    language: str = "Hindi"
    transcript: str = ""
    consent_given: bool = False
    fever_duration: str = ""
    selected_symptoms: list[str] = Field(default_factory=list)
    medications_text: str = ""
    medication_dates: str = ""
    med_photo_attached: bool = False
    med_photo_name: str = ""
    allergies_conditions: list[str] = Field(default_factory=list)
    allergies_notes: str = ""
    unverified_items: list[str] = Field(default_factory=list)


def _next_token_number() -> str:
    global TOKEN_COUNTER
    TOKEN_COUNTER += 1
    return f"OPD-{TOKEN_COUNTER:03d}"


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


def evaluate_red_flags(
    text: str,
    fever_duration: str = "",
    selected_symptoms: list[str] | None = None,
) -> list[str]:
    """Deterministic doctor-approved red-flag checks (run BEFORE and AFTER LLM)."""
    combined = _normalize_text(
        " ".join([text or "", fever_duration or "", *(selected_symptoms or [])])
    )
    triggered: list[str] = []

    for rule_name, keywords in RED_FLAG_RULES:
        if any(kw in combined for kw in keywords):
            if rule_name not in triggered:
                triggered.append(rule_name)

    # Extra regex check for >7 days / weeks / months of fever.
    fever_rule = "Fever > 7 days or persistent vomiting/dehydration"
    if fever_rule not in triggered and _DURATION_OVER_7_RE.search(
        f"{fever_duration} {combined}"
    ):
        if "fever" in combined or "बुखार" in combined or "ಜ್ವರ" in combined or fever_duration:
            triggered.append(fever_rule)

    return triggered


def _merge_lists(*lists: list[str]) -> list[str]:
    merged: list[str] = []
    seen: set[str] = set()
    for lst in lists:
        for item in _normalize_str_list(lst):
            key = item.lower()
            if key not in seen:
                seen.add(key)
                merged.append(item)
    return merged


def apply_safety_rules(
    extracted: dict[str, Any],
    transcript: str,
    pre_red_flags: list[str] | None = None,
    fever_duration: str = "",
    selected_symptoms: list[str] | None = None,
    extra_meds: list[str] | None = None,
    extra_allergies: list[str] | None = None,
    unverified_items: list[str] | None = None,
    med_photo_attached: bool = False,
) -> dict[str, Any]:
    """Deterministic safety layer merging pre-LLM rules, tapped fields, and LLM output."""
    duration = (fever_duration or "").strip() or str(
        extracted.get("duration") or "Not specified"
    ).strip()
    chief_complaint = str(extracted.get("chief_complaint") or "").strip()
    if not chief_complaint:
        chief_complaint = f"Fever ({duration})" if duration != "Not specified" else "Fever complaint"

    severity = str(extracted.get("severity") or "unknown").strip().lower()
    associated_symptoms = _merge_lists(
        selected_symptoms or [],
        _normalize_str_list(extracted.get("associated_symptoms")),
    )
    current_meds = _merge_lists(
        extra_meds or [],
        _normalize_str_list(extracted.get("current_meds")),
    )
    allergies = _merge_lists(
        extra_allergies or [],
        _normalize_str_list(extracted.get("allergies")),
    )
    doctor_summary = str(extracted.get("doctor_summary") or "").strip()

    searchable_text = " ".join(
        [
            transcript,
            chief_complaint,
            duration,
            doctor_summary,
            *associated_symptoms,
            *_normalize_str_list(extracted.get("red_flags")),
        ]
    )

    rule_flags = evaluate_red_flags(
        text=searchable_text,
        fever_duration=duration,
        selected_symptoms=associated_symptoms,
    )
    red_flags = _merge_lists(pre_red_flags or [], rule_flags)

    # Also keep any non-empty LLM-detected red flag not covered by rule names.
    llm_red_flags = _normalize_str_list(extracted.get("red_flags"))
    if llm_red_flags:
        lowered_rules = " ".join(r.lower() for r in red_flags)
        for flag in llm_red_flags:
            if flag.lower() not in lowered_rules:
                red_flags.append(flag)

    norm_search = _normalize_text(searchable_text)
    rare_case_flags = [kw for kw in RARE_CASE_KEYWORDS if kw in norm_search]

    review_reasons: list[str] = []
    if rare_case_flags:
        review_reasons.append(f"Rare/unresolved cues: {', '.join(rare_case_flags)}")
    if len(associated_symptoms) >= 4:
        review_reasons.append(f"Multi-system pattern ({len(associated_symptoms)} associated symptoms)")

    unverified = _merge_lists(unverified_items or [])
    if med_photo_attached and "Medicine strip photo pending doctor review" not in unverified:
        unverified.append("Medicine strip photo pending doctor review")

    needs_deeper_review = bool(review_reasons)

    if red_flags:
        triage = "RED"
        severity = "severe" if severity in {"", "unknown", "mild", "moderate"} else severity
    elif needs_deeper_review or severity in {"severe", "high"}:
        triage = "AMBER"
    else:
        triage = "GREEN"
        if severity in {"", "unknown"}:
            severity = "mild"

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
        "unverified_items": unverified,
        "staff_alert": triage == "RED",
        "triage": triage,
    }


def _build_fallback_extraction(
    patient_name: str,
    age: int | str,
    fever_duration: str,
    selected_symptoms: list[str],
    medications_list: list[str],
    allergies_list: list[str],
    med_photo_attached: bool,
    pre_red_flags: list[str],
) -> dict[str, Any]:
    """Deterministic summary when Groq API key is unavailable or unreachable."""
    duration_str = fever_duration or "Not specified"
    symptom_str = ", ".join(selected_symptoms) if selected_symptoms else "no other symptoms selected"
    age_str = f"{age}-year-old" if str(age).strip() else "Patient"
    meds_note = (
        f"Reports current medicines: {', '.join(medications_list)} (UNVERIFIED)."
        if medications_list
        else "No current medicines reported."
    )
    if med_photo_attached:
        meds_note += " Medicine strip photo attached (pending doctor review)."
    if allergies_list:
        meds_note += f" Noted allergies/conditions: {', '.join(allergies_list)}."

    summary = (
        f"{age_str} ({patient_name}) presenting with fever ({duration_str}) "
        f"and {symptom_str}. {meds_note}"
    )

    return {
        "chief_complaint": f"Fever ({duration_str})" if fever_duration else "Fever complaint",
        "duration": duration_str,
        "severity": "severe" if pre_red_flags else "moderate" if len(selected_symptoms) >= 3 else "mild",
        "associated_symptoms": selected_symptoms,
        "current_meds": medications_list,
        "allergies": allergies_list,
        "red_flags": pre_red_flags,
        "doctor_summary": summary,
    }


def _get_groq_client() -> Groq | None:
    global client
    if client is None:
        load_dotenv(dotenv_path=ENV_PATH)
        api_key = os.getenv("GROQ_API_KEY")
        if api_key:
            client = Groq(api_key=api_key)
    return client


@app.get("/")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "MedBrief API"}


@app.post("/api/summarize")
def summarize(payload: SummarizeRequest) -> dict[str, Any]:
    patient_name = payload.patient_name.strip() or "Anonymous / Walk-in"
    age_val: int | str = payload.age if str(payload.age).strip() != "" else "Not given"
    language = payload.language.strip() or "Hindi"
    fever_duration = payload.fever_duration.strip()
    selected_symptoms = _normalize_str_list(payload.selected_symptoms)
    meds_text = payload.medications_text.strip()
    med_dates = payload.medication_dates.strip()
    allergies_list = _merge_lists(
        _normalize_str_list(payload.allergies_conditions),
        _normalize_str_list([payload.allergies_notes] if payload.allergies_notes.strip() else []),
    )

    medications_list: list[str] = []
    unverified_items = _normalize_str_list(payload.unverified_items)
    if meds_text:
        med_entry = f"{meds_text} ({med_dates})" if med_dates else meds_text
        medications_list.append(med_entry)
        unverified_items.append(f"Medicine/dates: {med_entry}")
    elif med_dates:
        unverified_items.append(f"Medicine dates: {med_dates}")

    if payload.med_photo_attached:
        photo_label = payload.med_photo_name.strip() or "Medicine strip photo"
        unverified_items.append(f"Photo attached (pending review): {photo_label}")

    raw_transcript = payload.transcript.strip()
    has_structured_input = bool(
        fever_duration or selected_symptoms or meds_text or allergies_list or payload.med_photo_attached
    )
    if not raw_transcript and not has_structured_input:
        raise HTTPException(
            status_code=400,
            detail="Please provide fever details or a symptom transcript.",
        )

    # Compose canonical text summary (no raw audio stored).
    parts: list[str] = []
    if fever_duration:
        parts.append(f"Fever duration: {fever_duration}.")
    if selected_symptoms:
        parts.append(f"Symptoms: {', '.join(selected_symptoms)}.")
    if medications_list:
        parts.append(f"Current medicines/dates (UNVERIFIED): {', '.join(medications_list)}.")
    if payload.med_photo_attached:
        parts.append("Medicine strip photo attached (pending doctor review).")
    if allergies_list:
        parts.append(f"Allergies / chronic conditions: {', '.join(allergies_list)}.")
    if raw_transcript:
        parts.append(f"Patient voice/notes: {raw_transcript}")
    transcript = " ".join(parts)

    # STEP 1: Deterministic red-flag check BEFORE calling LLM.
    pre_red_flags = evaluate_red_flags(
        text=transcript,
        fever_duration=fever_duration,
        selected_symptoms=selected_symptoms,
    )

    # STEP 2: Optional Groq LLM enrichment with graceful deterministic fallback for kiosk resilience.
    groq_client = _get_groq_client()
    extracted: dict[str, Any]
    summary_source = "deterministic"

    if groq_client is not None:
        user_prompt = (
            f"Patient Name: {patient_name}\n"
            f"Age: {age_val}\n"
            f"Language: {language}\n"
            f"Structured Intake:\n{transcript}"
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
            raw_content = completion.choices[0].message.content or ""
            parsed = json.loads(raw_content)
            if not isinstance(parsed, dict):
                raise ValueError("LLM response was not a JSON object.")
            extracted = parsed
            summary_source = "groq"
        except (GroqError, json.JSONDecodeError, ValueError) as exc:
            if not has_structured_input:
                raise HTTPException(status_code=502, detail=f"Groq API error: {exc}") from exc
            extracted = _build_fallback_extraction(
                patient_name=patient_name,
                age=age_val,
                fever_duration=fever_duration,
                selected_symptoms=selected_symptoms,
                medications_list=medications_list,
                allergies_list=allergies_list,
                med_photo_attached=payload.med_photo_attached,
                pre_red_flags=pre_red_flags,
            )
    else:
        if not has_structured_input:
            raise HTTPException(
                status_code=500,
                detail="GROQ_API_KEY is not configured. Add it to backend/.env.",
            )
        extracted = _build_fallback_extraction(
            patient_name=patient_name,
            age=age_val,
            fever_duration=fever_duration,
            selected_symptoms=selected_symptoms,
            medications_list=medications_list,
            allergies_list=allergies_list,
            med_photo_attached=payload.med_photo_attached,
            pre_red_flags=pre_red_flags,
        )

    # STEP 3: Merge pre-LLM rules, tapped fields, and LLM output.
    safe_data = apply_safety_rules(
        extracted=extracted,
        transcript=transcript,
        pre_red_flags=pre_red_flags,
        fever_duration=fever_duration,
        selected_symptoms=selected_symptoms,
        extra_meds=medications_list,
        extra_allergies=allergies_list,
        unverified_items=unverified_items,
        med_photo_attached=payload.med_photo_attached,
    )

    record = {
        "id": uuid.uuid4().hex[:8],
        "token_number": _next_token_number(),
        "timestamp": datetime.now().strftime("%H:%M"),
        "patient_name": patient_name,
        "age": age_val,
        "language": language,
        "consent_given": bool(payload.consent_given),
        "med_photo_attached": bool(payload.med_photo_attached),
        "med_photo_status": (
            f"Attached ({payload.med_photo_name.strip() or 'photo'}) — pending doctor review"
            if payload.med_photo_attached
            else ""
        ),
        "summary_source": summary_source,
        "transcript": transcript,
        **safe_data,
    }

    PATIENT_QUEUE.append(record)
    return record


DEMO_PATIENTS: list[dict[str, Any]] = [
    {
        "patient_name": "Ananya I.",
        "age": 29,
        "language": "English",
        "fever_duration": "2–3 days",
        "selected_symptoms": ["Cough", "Cold", "Body ache"],
        "medications": ["Paracetamol 500mg (yesterday)"],
        "allergies": [],
        "unverified_items": ["Medicine/dates: Paracetamol 500mg (yesterday)"],
        "med_photo_attached": False,
        "transcript": (
            "Fever duration: 2–3 days. Symptoms: Cough, Cold, Body ache. "
            "Current medicines/dates (UNVERIFIED): Paracetamol 500mg (yesterday)."
        ),
        "extracted": {
            "chief_complaint": "Fever (2–3 days)",
            "duration": "2–3 days",
            "severity": "mild",
            "associated_symptoms": ["Cough", "Cold", "Body ache"],
            "current_meds": ["Paracetamol 500mg (yesterday)"],
            "allergies": [],
            "red_flags": [],
            "doctor_summary": (
                "29-year-old with 2–3 days of fever, cough, cold, and body ache. "
                "Reports taking Paracetamol 500mg yesterday (UNVERIFIED); no red-flag symptoms."
            ),
        },
    },
    {
        "patient_name": "Vikram K.",
        "age": 41,
        "language": "Kannada",
        "fever_duration": "4–7 days",
        "selected_symptoms": ["Body ache", "Headache", "Chills", "Rash", "Vomiting/Loose stools"],
        "medications": ["Unknown tablet from local chemist (3 days ago)"],
        "allergies": ["Sulfa drugs"],
        "unverified_items": [
            "Medicine/dates: Unknown tablet from local chemist (3 days ago)",
            "Medicine strip photo pending doctor review",
        ],
        "med_photo_attached": True,
        "transcript": (
            "Fever duration: 4–7 days. Saw multiple doctors, recurring unexplained fever, no diagnosis. "
            "Symptoms: Body ache, Headache, Chills, Rash, Vomiting/Loose stools. "
            "Allergies: Sulfa drugs."
        ),
        "extracted": {
            "chief_complaint": "Recurring fever (4–7 days)",
            "duration": "4–7 days",
            "severity": "moderate",
            "associated_symptoms": ["Body ache", "Headache", "Chills", "Rash", "Vomiting/Loose stools"],
            "current_meds": ["Unknown tablet from local chemist (3 days ago)"],
            "allergies": ["Sulfa drugs"],
            "red_flags": [],
            "doctor_summary": (
                "41-year-old with recurring 4–7 day fever, headache, body ache, chills, rash, and GI symptoms "
                "after seeing multiple doctors with no diagnosis. Unverified tablet taken 3 days ago; sulfa allergy noted."
            ),
        },
    },
    {
        "patient_name": "Rajesh V.",
        "age": 58,
        "language": "Hindi",
        "fever_duration": "4–7 days",
        "selected_symptoms": ["Breathing difficulty", "Chest pain", "Chills"],
        "medications": ["Metformin 500mg daily", "Amlodipine 5mg daily"],
        "allergies": ["Penicillin", "Diabetes", "High BP"],
        "unverified_items": ["Medicine/dates: Metformin 500mg daily, Amlodipine 5mg daily"],
        "med_photo_attached": False,
        "transcript": (
            "Fever duration: 4–7 days. Symptoms: Breathing difficulty, Chest pain, Chills. "
            "Allergies/conditions: Penicillin, Diabetes, High BP."
        ),
        "extracted": {
            "chief_complaint": "Fever with breathing difficulty and chest pain",
            "duration": "4–7 days",
            "severity": "severe",
            "associated_symptoms": ["Breathing difficulty", "Chest pain", "Chills"],
            "current_meds": ["Metformin 500mg daily", "Amlodipine 5mg daily"],
            "allergies": ["Penicillin", "Diabetes", "High BP"],
            "red_flags": [],
            "doctor_summary": (
                "58-year-old with 4–7 days of fever reporting breathing difficulty, chest pain, and chills. "
                "Known diabetes and high BP on daily metformin/amlodipine (UNVERIFIED); penicillin allergy."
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
        pre_flags = evaluate_red_flags(
            text=sample["transcript"],
            fever_duration=sample["fever_duration"],
            selected_symptoms=sample["selected_symptoms"],
        )
        safe_data = apply_safety_rules(
            extracted=sample["extracted"],
            transcript=sample["transcript"],
            pre_red_flags=pre_flags,
            fever_duration=sample["fever_duration"],
            selected_symptoms=sample["selected_symptoms"],
            extra_meds=sample["medications"],
            extra_allergies=sample["allergies"],
            unverified_items=sample["unverified_items"],
            med_photo_attached=sample["med_photo_attached"],
        )
        PATIENT_QUEUE.append(
            {
                "id": uuid.uuid4().hex[:8],
                "token_number": _next_token_number(),
                "timestamp": now_str,
                "patient_name": sample["patient_name"],
                "age": sample["age"],
                "language": sample["language"],
                "consent_given": True,
                "med_photo_attached": sample["med_photo_attached"],
                "med_photo_status": (
                    "Attached (strip_sample.jpg) — pending doctor review"
                    if sample["med_photo_attached"]
                    else ""
                ),
                "summary_source": "demo",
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
