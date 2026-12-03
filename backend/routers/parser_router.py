"""
parser_router.py – FastAPI endpoints for Module 2: Resume Parsing & ATS Audit
"""
import os, io
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Body
from sqlalchemy.orm import Session
import models, schemas, auth
from database import get_db
from parsers.text_extractor import extract_text
from parsers.regex_parser import parse_with_regex
from parsers.llm_parser import parse_with_llm
from parsers.hybrid_parser import parse_with_hybrid
from parsers.ats_scorer import calculate_ats_score

router = APIRouter(prefix="/api/parser", tags=["Resume Parser"])

ALLOWED = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/msword": "doc",
}


def _get_parser(mode: str):
    return {"regex": parse_with_regex, "llm": parse_with_llm, "hybrid": parse_with_hybrid}.get(mode, parse_with_hybrid)


@router.post("/parse", response_model=schemas.ParsedResumeOut, status_code=201)
async def parse_resume(
    file: UploadFile = File(...),
    parser_type: str = Form(default="hybrid"),
    resume_id: Optional[int] = Form(default=None),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    # Validate file type
    ext = None
    fname = file.filename or ""
    if file.content_type in ALLOWED:
        ext = ALLOWED[file.content_type]
    elif fname.lower().endswith(".pdf"):
        ext = "pdf"
    elif fname.lower().endswith(".docx"):
        ext = "docx"
    else:
        raise HTTPException(400, "Only PDF and DOCX files are supported")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 10MB)")

    # Extract raw text
    try:
        raw_text = extract_text(contents, fname)
    except Exception as e:
        raise HTTPException(422, f"Text extraction failed: {e}")

    if len(raw_text.strip()) < 50:
        raise HTTPException(422, "Could not extract sufficient text from resume")

    # Parse
    parse_fn = _get_parser(parser_type)
    extracted = parse_fn(raw_text)

    # ATS score
    ats_result = calculate_ats_score(extracted, raw_text)

    # Save to DB
    record = models.ParsedResume(
        user_id=current_user.id,
        resume_id=resume_id,
        raw_text=raw_text,
        file_name=fname,
        parser_type=parser_type,
        extracted_data=extracted,
        ats_score=ats_result["total_score"],
        ats_breakdown=ats_result["breakdown"],
        ats_recommendations=ats_result["recommendations"],
        ats_stats=ats_result["stats"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.post("/parse-and-update-profile", response_model=schemas.ParsedResumeOut, status_code=201)
async def parse_and_update_profile(
    file: UploadFile = File(...),
    parser_type: str = Form(default="hybrid"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    Parse a resume AND automatically update the user's profile with extracted data.
    This is the single endpoint that powers the Upload → Parse → Autofill workflow.
    """
    # Validate file type
    ext = None
    fname = file.filename or ""
    if file.content_type in ALLOWED:
        ext = ALLOWED[file.content_type]
    elif fname.lower().endswith(".pdf"):
        ext = "pdf"
    elif fname.lower().endswith(".docx"):
        ext = "docx"
    else:
        raise HTTPException(400, "Only PDF and DOCX files are supported")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 10MB)")

    # Extract raw text
    try:
        raw_text = extract_text(contents, fname)
    except Exception as e:
        raise HTTPException(422, f"Text extraction failed: {e}")

    if len(raw_text.strip()) < 50:
        raise HTTPException(422, "Could not extract sufficient text from resume. Ensure it is a text-based PDF/DOCX.")

    # Parse with chosen strategy
    parse_fn = _get_parser(parser_type)
    extracted = parse_fn(raw_text)

    # ATS score
    ats_result = calculate_ats_score(extracted, raw_text)

    # Save parse record
    record = models.ParsedResume(
        user_id=current_user.id,
        raw_text=raw_text,
        file_name=fname,
        parser_type=parser_type,
        extracted_data=extracted,
        ats_score=ats_result["total_score"],
        ats_breakdown=ats_result["breakdown"],
        ats_recommendations=ats_result["recommendations"],
        ats_stats=ats_result["stats"],
    )
    db.add(record)

    # ── Auto-update profile with extracted data ───────────────────────────
    profile = db.query(models.UserProfile).filter(
        models.UserProfile.user_id == current_user.id
    ).first()
    if not profile:
        profile = models.UserProfile(user_id=current_user.id)
        db.add(profile)
        db.flush()

    # Update user full_name if extracted and currently empty
    if extracted.get("name") and not current_user.full_name:
        current_user.full_name = extracted["name"]

    # Helper: only overwrite if field is currently empty / None / []
    def fill(existing, new_val):
        if new_val and not existing:
            return new_val
        # For lists: replace if currently empty
        if isinstance(new_val, list) and not existing:
            return new_val
        return existing

    profile.phone = fill(profile.phone, extracted.get("phone"))
    profile.location = fill(profile.location, extracted.get("location"))
    profile.professional_summary = fill(profile.professional_summary, extracted.get("professional_summary"))

    # URLs — prefix with https:// if missing
    def fix_url(url_str):
        if url_str and not url_str.startswith("http"):
            return "https://" + url_str
        return url_str

    li = fix_url(extracted.get("linkedin", ""))
    gh = fix_url(extracted.get("github", ""))
    profile.linkedin_url = fill(profile.linkedin_url, li)
    profile.github_url = fill(profile.github_url, gh)

    # Skills — always merge (union), don't replace
    existing_tech = set((profile.technical_skills or []))
    new_tech = set(extracted.get("technical_skills", []))
    if new_tech:
        profile.technical_skills = list(existing_tech | new_tech)

    existing_soft = set((profile.soft_skills or []))
    new_soft = set(extracted.get("soft_skills", []))
    if new_soft:
        profile.soft_skills = list(existing_soft | new_soft)

    # Structured lists — only fill if currently empty
    def map_education(e):
        return {
            "institution": e.get("institution", ""),
            "degree": e.get("degree", ""),
            "field": e.get("field", ""),
            "start_year": e.get("start_year", ""),
            "end_year": e.get("end_year", ""),
            "gpa": e.get("gpa", ""),
            "description": e.get("description", ""),
        }

    def map_experience(e):
        return {
            "company": e.get("company", ""),
            "title": e.get("title", ""),
            "location": e.get("location", ""),
            "start_date": e.get("start_date", e.get("dates", "")),
            "end_date": e.get("end_date", ""),
            "current": bool(e.get("current", False)),
            "description": e.get("description", ""),
        }

    def map_project(p):
        return {
            "name": p.get("name", ""),
            "description": p.get("description", ""),
            "tech_stack": p.get("tech_stack", []),
            "url": p.get("url", ""),
            "github_url": p.get("github_url", ""),
        }

    def map_cert(c):
        return {
            "name": c.get("name", ""),
            "issuer": c.get("issuer", ""),
            "date": c.get("date", ""),
            "expiry": c.get("expiry", ""),
            "credential_id": c.get("credential_id", ""),
            "url": c.get("url", ""),
        }

    if not (profile.education or []) and extracted.get("education"):
        profile.education = [map_education(e) for e in extracted["education"]]
    if not (profile.work_experience or []) and extracted.get("work_experience"):
        profile.work_experience = [map_experience(e) for e in extracted["work_experience"]]
    if not (profile.projects or []) and extracted.get("projects"):
        profile.projects = [map_project(p) for p in extracted["projects"]]
    if not (profile.certifications or []) and extracted.get("certifications"):
        profile.certifications = [map_cert(c) for c in extracted["certifications"]]

    db.commit()
    db.refresh(record)
    return record


async def parse_text_direct(
    text: str = Body(..., embed=True),
    parser_type: str = Body(default="hybrid"),
    file_name: str = Body(default="sample_resume.txt"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Parse raw resume text directly (used by Load Sample Resume)."""
    if len(text.strip()) < 50:
        raise HTTPException(422, "Resume text too short")

    parse_fn = _get_parser(parser_type)
    extracted = parse_fn(text)
    ats_result = calculate_ats_score(extracted, text)

    record = models.ParsedResume(
        user_id=current_user.id,
        raw_text=text,
        file_name=file_name,
        parser_type=parser_type,
        extracted_data=extracted,
        ats_score=ats_result["total_score"],
        ats_breakdown=ats_result["breakdown"],
        ats_recommendations=ats_result["recommendations"],
        ats_stats=ats_result["stats"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/history", response_model=List[schemas.ParsedResumeSummary])
def get_parse_history(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.ParsedResume).filter(
        models.ParsedResume.user_id == current_user.id
    ).order_by(models.ParsedResume.created_at.desc()).limit(20).all()


@router.get("/{parse_id}", response_model=schemas.ParsedResumeOut)
def get_parsed_resume(
    parse_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    rec = db.query(models.ParsedResume).filter(
        models.ParsedResume.id == parse_id,
        models.ParsedResume.user_id == current_user.id,
    ).first()
    if not rec:
        raise HTTPException(404, "Parsed resume not found")
    return rec


@router.put("/{parse_id}/verify", response_model=schemas.ParsedResumeOut)
def verify_parsed_resume(
    parse_id: int,
    verified_data: dict = Body(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    rec = db.query(models.ParsedResume).filter(
        models.ParsedResume.id == parse_id,
        models.ParsedResume.user_id == current_user.id,
    ).first()
    if not rec:
        raise HTTPException(404, "Parsed resume not found")

    rec.verified_data = verified_data
    rec.is_verified = True
    # Recalculate ATS on verified data
    ats = calculate_ats_score(verified_data, rec.raw_text or "")
    rec.ats_score = ats["total_score"]
    rec.ats_breakdown = ats["breakdown"]
    rec.ats_recommendations = ats["recommendations"]
    rec.ats_stats = ats["stats"]
    db.commit()
    db.refresh(rec)
    return rec


@router.delete("/{parse_id}")
def delete_parsed_resume(
    parse_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    rec = db.query(models.ParsedResume).filter(
        models.ParsedResume.id == parse_id,
        models.ParsedResume.user_id == current_user.id,
    ).first()
    if not rec:
        raise HTTPException(404, "Not found")
    db.delete(rec)
    db.commit()
    return {"message": "Deleted"}
