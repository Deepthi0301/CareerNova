"""
jobs_router.py – Internship / Job Matching powered by saved profile data OR
                  an ad-hoc skill list from a freshly parsed resume.
No hardcoded scores. All percentages calculated from real candidate skills.
"""
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional
import models, auth
from database import get_db

router = APIRouter(prefix="/api/jobs", tags=["Job Matching"])

# ── Internship catalogue ────────────────────────────────────────────────────
INTERNSHIPS = [
    {
        "id": 1, "title": "Software Engineering Intern", "company": "Google",
        "location": "Bangalore, India", "type": "Full-time Internship",
        "duration": "6 months", "stipend": "₹80,000/month",
        "description": "Work on large-scale distributed systems, contribute to Google's core infrastructure products, and collaborate with senior engineers.",
        "required_skills": ["python", "java", "data structures", "algorithms", "system design", "git"],
        "good_to_have": ["kubernetes", "go", "distributed systems", "machine learning"],
        "domain": "Software Engineering", "logo_color": "blue",
    },
    {
        "id": 2, "title": "Frontend Developer Intern", "company": "Microsoft",
        "location": "Hyderabad, India", "type": "Full-time Internship",
        "duration": "6 months", "stipend": "₹60,000/month",
        "description": "Build and improve Microsoft's web products using modern frameworks.",
        "required_skills": ["javascript", "react", "html", "css", "typescript", "git"],
        "good_to_have": ["next.js", "tailwind", "azure", "graphql"],
        "domain": "Frontend Development", "logo_color": "indigo",
    },
    {
        "id": 3, "title": "Data Science Intern", "company": "Amazon",
        "location": "Remote", "type": "Remote Internship",
        "duration": "3 months", "stipend": "₹50,000/month",
        "description": "Apply machine learning and statistical analysis to real business problems.",
        "required_skills": ["python", "machine learning", "pandas", "numpy", "sql", "scikit-learn"],
        "good_to_have": ["tensorflow", "pytorch", "aws", "spark", "deep learning"],
        "domain": "Data Science", "logo_color": "orange",
    },
    {
        "id": 4, "title": "Full Stack Developer Intern", "company": "Flipkart",
        "location": "Bangalore, India", "type": "Full-time Internship",
        "duration": "6 months", "stipend": "₹45,000/month",
        "description": "Build scalable full-stack features for Flipkart's e-commerce platform.",
        "required_skills": ["javascript", "react", "node.js", "sql", "git", "rest api"],
        "good_to_have": ["docker", "redis", "mongodb", "microservices"],
        "domain": "Full Stack", "logo_color": "yellow",
    },
    {
        "id": 5, "title": "Machine Learning Intern", "company": "NVIDIA",
        "location": "Pune, India", "type": "Full-time Internship",
        "duration": "6 months", "stipend": "₹70,000/month",
        "description": "Develop and optimize deep learning models for computer vision and NLP.",
        "required_skills": ["python", "pytorch", "tensorflow", "deep learning", "numpy", "machine learning"],
        "good_to_have": ["computer vision", "nlp", "cuda", "docker", "git"],
        "domain": "Machine Learning", "logo_color": "green",
    },
    {
        "id": 6, "title": "DevOps / Cloud Intern", "company": "Infosys",
        "location": "Chennai, India", "type": "Full-time Internship",
        "duration": "6 months", "stipend": "₹35,000/month",
        "description": "Manage cloud infrastructure, automate CI/CD pipelines, and monitor production systems.",
        "required_skills": ["linux", "docker", "kubernetes", "aws", "ci/cd", "bash"],
        "good_to_have": ["terraform", "ansible", "python", "jenkins", "monitoring"],
        "domain": "DevOps", "logo_color": "purple",
    },
    {
        "id": 7, "title": "Backend Developer Intern", "company": "Razorpay",
        "location": "Bangalore, India", "type": "Full-time Internship",
        "duration": "6 months", "stipend": "₹55,000/month",
        "description": "Build high-performance payment APIs and microservices.",
        "required_skills": ["python", "java", "postgresql", "rest api", "git", "sql"],
        "good_to_have": ["redis", "kafka", "docker", "microservices", "fastapi"],
        "domain": "Backend Development", "logo_color": "blue",
    },
    {
        "id": 8, "title": "Android Developer Intern", "company": "Swiggy",
        "location": "Bangalore, India", "type": "Full-time Internship",
        "duration": "4 months", "stipend": "₹40,000/month",
        "description": "Build features in Swiggy's Android app used by millions.",
        "required_skills": ["kotlin", "java", "android", "git", "rest api"],
        "good_to_have": ["jetpack compose", "firebase", "rxjava", "mvvm"],
        "domain": "Mobile Development", "logo_color": "pink",
    },
]

# ── JOBS catalogue (full-time roles) ───────────────────────────────────────
JOBS = [
    {
        "id": 101, "title": "Software Engineer", "company": "Zomato",
        "location": "Gurugram, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹18-25 LPA",
        "description": "Build scalable backend systems for India's largest food delivery platform.",
        "required_skills": ["python", "java", "system design", "sql", "rest api", "git"],
        "good_to_have": ["kafka", "redis", "kubernetes", "microservices"],
        "domain": "Software Engineering", "logo_color": "orange",
    },
    {
        "id": 102, "title": "React Developer", "company": "Paytm",
        "location": "Noida, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹12-18 LPA",
        "description": "Build consumer-facing React applications for 300M+ users.",
        "required_skills": ["javascript", "react", "html", "css", "git", "rest api"],
        "good_to_have": ["typescript", "redux", "next.js", "tailwind"],
        "domain": "Frontend Development", "logo_color": "blue",
    },
    {
        "id": 103, "title": "Data Analyst", "company": "PhonePe",
        "location": "Bangalore, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹10-16 LPA",
        "description": "Analyse transaction data, build dashboards and drive business insights.",
        "required_skills": ["python", "sql", "pandas", "data visualization", "statistics"],
        "good_to_have": ["tableau", "power bi", "spark", "machine learning"],
        "domain": "Data Science", "logo_color": "purple",
    },
    {
        "id": 104, "title": "ML Engineer", "company": "Meesho",
        "location": "Bangalore, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹20-30 LPA",
        "description": "Build recommendation and ranking ML systems at scale.",
        "required_skills": ["python", "machine learning", "tensorflow", "pytorch", "sql"],
        "good_to_have": ["mlflow", "docker", "kubernetes", "spark", "deep learning"],
        "domain": "Machine Learning", "logo_color": "pink",
    },
    {
        "id": 105, "title": "DevOps Engineer", "company": "CRED",
        "location": "Bangalore, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹15-22 LPA",
        "description": "Maintain and scale CRED's cloud infrastructure on AWS.",
        "required_skills": ["aws", "docker", "kubernetes", "linux", "ci/cd", "terraform"],
        "good_to_have": ["prometheus", "grafana", "ansible", "python", "bash"],
        "domain": "DevOps", "logo_color": "green",
    },
    {
        "id": 106, "title": "Backend Engineer", "company": "Swiggy",
        "location": "Bangalore, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹18-28 LPA",
        "description": "Design and build microservices powering real-time food delivery.",
        "required_skills": ["java", "python", "postgresql", "kafka", "rest api", "git"],
        "good_to_have": ["redis", "docker", "microservices", "system design"],
        "domain": "Backend Development", "logo_color": "indigo",
    },
    {
        "id": 107, "title": "Full Stack Developer", "company": "Razorpay",
        "location": "Bangalore, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹16-24 LPA",
        "description": "Build fintech products across the full stack.",
        "required_skills": ["javascript", "react", "node.js", "sql", "rest api", "git"],
        "good_to_have": ["typescript", "docker", "redis", "postgresql"],
        "domain": "Full Stack", "logo_color": "yellow",
    },
    {
        "id": 108, "title": "Android Developer", "company": "Ola",
        "location": "Bangalore, India", "type": "Full-time",
        "duration": "Permanent", "stipend": "₹14-20 LPA",
        "description": "Build the Ola app for millions of daily riders.",
        "required_skills": ["kotlin", "java", "android", "git", "rest api"],
        "good_to_have": ["jetpack compose", "mvvm", "firebase", "rxjava"],
        "domain": "Mobile Development", "logo_color": "blue",
    },
]


def _normalise(skill: str) -> str:
    return skill.lower().strip()


def _calculate_match(candidate_skills: List[str], required: List[str], good_to_have: List[str]):
    if not candidate_skills:
        return 0, [], required, []
    cand_norm = {_normalise(s) for s in candidate_skills}
    matched_req, missing_req = [], []
    for skill in required:
        norm = _normalise(skill)
        if norm in cand_norm or any(norm in c or c in norm for c in cand_norm):
            matched_req.append(skill)
        else:
            missing_req.append(skill)
    matched_gth = []
    for skill in good_to_have:
        norm = _normalise(skill)
        if norm in cand_norm or any(norm in c or c in norm for c in cand_norm):
            matched_gth.append(skill)
    req_score = (len(matched_req) / len(required) * 70) if required else 70
    gth_score = (len(matched_gth) / len(good_to_have) * 30) if good_to_have else 15
    total = int(req_score + gth_score)
    return min(total, 100), matched_req + matched_gth, missing_req, matched_req


def _run_match(candidate_skills: List[str], catalogue: list):
    results = []
    for job in catalogue:
        score, matched, missing, matched_req = _calculate_match(
            candidate_skills, job["required_skills"], job["good_to_have"]
        )
        results.append({
            **job,
            "match_score": score,
            "matched_skills": matched,
            "missing_skills": missing,
            "required_matched": matched_req,
            "has_profile": bool(candidate_skills),
        })
    results.sort(key=lambda x: x["match_score"], reverse=True)
    return results


# ── Internship endpoints ────────────────────────────────────────────────────
@router.get("/match")
def match_internships(
    skills: Optional[str] = Query(None, description="Comma-separated skills (overrides profile)"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Match internships. If ?skills= provided, use those; else use saved profile."""
    if skills:
        candidate_skills = [s.strip() for s in skills.split(",") if s.strip()]
        source = "resume"
    else:
        profile = db.query(models.UserProfile).filter(
            models.UserProfile.user_id == current_user.id
        ).first()
        candidate_skills = []
        if profile:
            candidate_skills = (profile.technical_skills or []) + (profile.soft_skills or [])
        source = "profile"

    results = _run_match(candidate_skills, INTERNSHIPS)
    return {
        "jobs": results,
        "candidate_skills": candidate_skills,
        "profile_complete": bool(candidate_skills),
        "total": len(results),
        "source": source,
    }


@router.post("/match-from-resume")
async def match_internships_from_resume(
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a resume, parse it, and immediately return internship matches."""
    from parsers.text_extractor import extract_text
    from parsers.hybrid_parser import parse_with_hybrid

    fname = file.filename or ""
    if not (fname.lower().endswith(".pdf") or fname.lower().endswith(".docx")):
        raise HTTPException(400, "Only PDF and DOCX files are supported")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 10MB)")

    try:
        raw_text = extract_text(contents, fname)
    except Exception as e:
        raise HTTPException(422, f"Text extraction failed: {e}")

    if len(raw_text.strip()) < 50:
        raise HTTPException(422, "Could not extract sufficient text from resume")

    extracted = parse_with_hybrid(raw_text)
    candidate_skills = (extracted.get("technical_skills", []) +
                        extracted.get("soft_skills", []))

    results = _run_match(candidate_skills, INTERNSHIPS)
    return {
        "jobs": results,
        "candidate_skills": candidate_skills,
        "profile_complete": bool(candidate_skills),
        "total": len(results),
        "source": "uploaded_resume",
        "file_name": fname,
        "extracted_name": extracted.get("name", ""),
    }


# ── Job endpoints ───────────────────────────────────────────────────────────
@router.get("/jobs-match")
def match_jobs(
    skills: Optional[str] = Query(None, description="Comma-separated skills (overrides profile)"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Match full-time jobs. If ?skills= provided, use those; else use saved profile."""
    if skills:
        candidate_skills = [s.strip() for s in skills.split(",") if s.strip()]
        source = "resume"
    else:
        profile = db.query(models.UserProfile).filter(
            models.UserProfile.user_id == current_user.id
        ).first()
        candidate_skills = []
        if profile:
            candidate_skills = (profile.technical_skills or []) + (profile.soft_skills or [])
        source = "profile"

    results = _run_match(candidate_skills, JOBS)
    return {
        "jobs": results,
        "candidate_skills": candidate_skills,
        "profile_complete": bool(candidate_skills),
        "total": len(results),
        "source": source,
    }


@router.post("/jobs-match-from-resume")
async def match_jobs_from_resume(
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a resume, parse it, and immediately return job matches."""
    from parsers.text_extractor import extract_text
    from parsers.hybrid_parser import parse_with_hybrid

    fname = file.filename or ""
    if not (fname.lower().endswith(".pdf") or fname.lower().endswith(".docx")):
        raise HTTPException(400, "Only PDF and DOCX files are supported")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 10MB)")

    try:
        raw_text = extract_text(contents, fname)
    except Exception as e:
        raise HTTPException(422, f"Text extraction failed: {e}")

    if len(raw_text.strip()) < 50:
        raise HTTPException(422, "Could not extract sufficient text from resume")

    extracted = parse_with_hybrid(raw_text)
    candidate_skills = (extracted.get("technical_skills", []) +
                        extracted.get("soft_skills", []))

    results = _run_match(candidate_skills, JOBS)
    return {
        "jobs": results,
        "candidate_skills": candidate_skills,
        "profile_complete": bool(candidate_skills),
        "total": len(results),
        "source": "uploaded_resume",
        "file_name": fname,
        "extracted_name": extracted.get("name", ""),
    }


@router.get("/match/{job_id}")
def get_job_detail(
    job_id: int,
    skills: Optional[str] = Query(None),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    all_listings = INTERNSHIPS + JOBS
    job = next((j for j in all_listings if j["id"] == job_id), None)
    if not job:
        raise HTTPException(404, "Job not found")

    if skills:
        candidate_skills = [s.strip() for s in skills.split(",") if s.strip()]
    else:
        profile = db.query(models.UserProfile).filter(
            models.UserProfile.user_id == current_user.id
        ).first()
        candidate_skills = []
        if profile:
            candidate_skills = (profile.technical_skills or []) + (profile.soft_skills or [])

    score, matched, missing, _ = _calculate_match(
        candidate_skills, job["required_skills"], job["good_to_have"]
    )
    return {
        **job,
        "match_score": score,
        "matched_skills": matched,
        "missing_skills": missing,
        "candidate_skills": candidate_skills,
    }
