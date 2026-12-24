import os
import json
import uuid
from datetime import datetime
from typing import List

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="MedBrief API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

PATIENT_QUEUE: List[dict] = []

RED_FLAG_KEYWORDS = [
    "chest pain", "shortness of breath", "difficulty breathing", "can't breathe",
    "fainting", "unconscious", "seizure", "slurred speech", "sudden weakness",
    "severe bleeding", "coughing blood", "vision loss", "blue lips"
]

RARE_CASE_KEYWORDS = [
    "multiple doctors", "unresolved", "no diagnosis", "keeps coming back",
    "recurring", "unexplained", "family history", "autoimmune", "rare"
]

class IntakeRequest(BaseModel):
    patient_name: str
    age: int
    language: str = "English"
    transcript: str

def apply_safety_rules(transcript: str, parsed: dict) -> dict:
    text = transcript.lower()
    red_flags = [kw for kw in RED_FLAG_KEYWORDS if kw in text]
    for item in parsed.get("red_flags", []):
        if item not in red_flags:
            red_flags.append(item)

    needs_deeper_review = False
    review_reasons = []

    if any(kw in text for kw in RARE_CASE_KEYWORDS):
        needs_deeper_review = True
        review_reasons.append("Recurring/unresolved or family-history pattern")

    if len(parsed.get("associated_symptoms", [])) >= 4:
        needs_deeper_review = True
        review_reasons.append("Multi-system symptom cluster (4+ associated symptoms)")

    if red_flags:
        triage = "RED"
    elif needs_deeper_review or parsed.get("severity", "").lower() in ["high", "severe"]:
        triage = "AMBER"
    else:
        triage = "GREEN"

    return {
        "triage": triage,
        "red_flags": red_flags,
        "needs_deeper_review": needs_deeper_review,
        "review_reasons": review_reasons,
    }

@app.get("/")
def health_check():
    return {"status": "ok", "service": "MedBrief API"}

@app.post("/api/summarize")
def summarize_patient(req: IntakeRequest):
    if not req.transcript.strip():
        raise HTTPException(status_code=400, detail="Transcript cannot be empty.")

    system_prompt = """
    You are a clinical intake scribe. Do NOT diagnose or prescribe.
    Extract the patient's story into strict JSON with these exact keys:
    {
      "chief_complaint": "short phrase",
      "duration": "e.g., 3 days or Not specified",
      "severity": "Mild | Moderate | Severe | Not specified",
      "associated_symptoms": ["list", "of", "symptoms"],
      "current_meds": ["list or empty"],
      "allergies": ["list or empty"],
      "red_flags": ["urgent danger signs mentioned"],
      "doctor_summary": "2 concise sentences summarizing the timeline and key details"
    }
    Return ONLY valid JSON.
    """

    try:
        completion = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Language: {req.language}\nTranscript: {req.transcript}"},
            ],
            response_format={"type": "json_object"},
            temperature=0.1,
        )
        parsed = json.loads(completion.choices[0].message.content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM extraction failed: {str(e)}")

    safety = apply_safety_rules(req.transcript, parsed)

    record = {
        "id": str(uuid.uuid4())[:8],
        "patient_name": req.patient_name,
        "age": req.age,
        "language": req.language,
        "raw_transcript": req.transcript,
        "timestamp": datetime.now().strftime("%H:%M"),
        "brief": parsed,
        **safety,
    }

    PATIENT_QUEUE.append(record)
    return record

@app.get("/api/queue")
def get_queue():
    priority = {"RED": 0, "AMBER": 1, "GREEN": 2}
    return sorted(PATIENT_QUEUE, key=lambda x: priority.get(x["triage"], 3))
