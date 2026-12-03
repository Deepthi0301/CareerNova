"""
skills_router.py – Skill Gap Analysis powered by real saved profile data.
Compares candidate skills against role requirements. No fake data.
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, Form
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
import models, auth
from database import get_db

router = APIRouter(prefix="/api/skills", tags=["Skill Gap Analysis"])

# ── Role skill requirements ────────────────────────────────────────────────
ROLE_REQUIREMENTS: Dict[str, Dict[str, Any]] = {
    "software_engineer": {
        "title": "Software Engineer",
        "core_skills": ["python", "java", "data structures", "algorithms", "system design", "git", "sql", "rest api", "object-oriented"],
        "advanced_skills": ["kubernetes", "docker", "microservices", "ci/cd", "cloud", "distributed systems"],
        "soft_skills": ["communication", "problem solving", "teamwork", "critical thinking"],
        "learning_resources": {
            "data structures": {"platform": "LeetCode / GeeksforGeeks", "url": "https://leetcode.com", "duration": "4-6 weeks"},
            "system design": {"platform": "Grokking System Design", "url": "https://www.educative.io/courses/grokking-the-system-design-interview", "duration": "3-4 weeks"},
            "kubernetes": {"platform": "KodeKloud", "url": "https://kodekloud.com", "duration": "2-3 weeks"},
            "docker": {"platform": "Docker Official Docs", "url": "https://docs.docker.com/get-started/", "duration": "1-2 weeks"},
            "microservices": {"platform": "Udemy / Coursera", "url": "https://www.coursera.org", "duration": "3-4 weeks"},
        },
    },
    "data_scientist": {
        "title": "Data Scientist",
        "core_skills": ["python", "pandas", "numpy", "scikit-learn", "sql", "machine learning", "statistics", "data visualization"],
        "advanced_skills": ["tensorflow", "pytorch", "deep learning", "nlp", "computer vision", "spark", "aws"],
        "soft_skills": ["analytical", "communication", "problem solving", "attention to detail"],
        "learning_resources": {
            "machine learning": {"platform": "Coursera (Andrew Ng)", "url": "https://www.coursera.org/learn/machine-learning", "duration": "6-8 weeks"},
            "tensorflow": {"platform": "TensorFlow Official", "url": "https://www.tensorflow.org/tutorials", "duration": "3-4 weeks"},
            "deep learning": {"platform": "fast.ai", "url": "https://www.fast.ai", "duration": "4-6 weeks"},
            "nlp": {"platform": "Hugging Face", "url": "https://huggingface.co/learn/nlp-course", "duration": "3-4 weeks"},
            "spark": {"platform": "Databricks Academy", "url": "https://academy.databricks.com", "duration": "2-3 weeks"},
        },
    },
    "frontend_developer": {
        "title": "Frontend Developer",
        "core_skills": ["javascript", "react", "html", "css", "typescript", "git", "rest api", "responsive design"],
        "advanced_skills": ["next.js", "graphql", "webpack", "jest", "tailwind", "redux", "vite"],
        "soft_skills": ["creativity", "attention to detail", "communication", "teamwork"],
        "learning_resources": {
            "typescript": {"platform": "TypeScript Official", "url": "https://www.typescriptlang.org/docs/", "duration": "2-3 weeks"},
            "next.js": {"platform": "Next.js Official Docs", "url": "https://nextjs.org/learn", "duration": "2-3 weeks"},
            "graphql": {"platform": "Apollo GraphQL", "url": "https://www.apollographql.com/tutorials/", "duration": "1-2 weeks"},
            "redux": {"platform": "Redux Official Docs", "url": "https://redux.js.org/tutorials/index", "duration": "1-2 weeks"},
            "jest": {"platform": "Testing Library", "url": "https://testing-library.com/docs/", "duration": "1-2 weeks"},
        },
    },
    "backend_developer": {
        "title": "Backend Developer",
        "core_skills": ["python", "java", "node.js", "sql", "postgresql", "rest api", "git", "authentication"],
        "advanced_skills": ["docker", "redis", "kafka", "microservices", "aws", "fastapi", "graphql"],
        "soft_skills": ["problem solving", "analytical", "communication", "attention to detail"],
        "learning_resources": {
            "fastapi": {"platform": "FastAPI Official Docs", "url": "https://fastapi.tiangolo.com/tutorial/", "duration": "1-2 weeks"},
            "redis": {"platform": "Redis University", "url": "https://university.redis.com", "duration": "1-2 weeks"},
            "kafka": {"platform": "Confluent Learn", "url": "https://developer.confluent.io/learn-kafka/", "duration": "2-3 weeks"},
            "docker": {"platform": "Docker Official Docs", "url": "https://docs.docker.com/get-started/", "duration": "1-2 weeks"},
            "microservices": {"platform": "Udemy / Coursera", "url": "https://www.coursera.org", "duration": "3-4 weeks"},
        },
    },
    "devops_engineer": {
        "title": "DevOps Engineer",
        "core_skills": ["linux", "docker", "kubernetes", "aws", "ci/cd", "bash", "git", "networking"],
        "advanced_skills": ["terraform", "ansible", "jenkins", "prometheus", "grafana", "helm", "python"],
        "soft_skills": ["problem solving", "teamwork", "communication", "analytical"],
        "learning_resources": {
            "kubernetes": {"platform": "KodeKloud", "url": "https://kodekloud.com", "duration": "3-4 weeks"},
            "terraform": {"platform": "HashiCorp Learn", "url": "https://developer.hashicorp.com/terraform/tutorials", "duration": "2-3 weeks"},
            "ansible": {"platform": "Red Hat / Udemy", "url": "https://www.udemy.com/topic/ansible/", "duration": "2-3 weeks"},
            "jenkins": {"platform": "Jenkins Official", "url": "https://www.jenkins.io/doc/tutorials/", "duration": "1-2 weeks"},
            "prometheus": {"platform": "Prometheus Docs", "url": "https://prometheus.io/docs/tutorials/", "duration": "1-2 weeks"},
        },
    },
    "ml_engineer": {
        "title": "ML Engineer",
        "core_skills": ["python", "pytorch", "tensorflow", "machine learning", "deep learning", "numpy", "pandas", "git"],
        "advanced_skills": ["mlflow", "docker", "kubernetes", "aws", "data engineering", "computer vision", "nlp"],
        "soft_skills": ["analytical", "research", "communication", "problem solving"],
        "learning_resources": {
            "pytorch": {"platform": "PyTorch Tutorials", "url": "https://pytorch.org/tutorials/", "duration": "3-4 weeks"},
            "mlflow": {"platform": "MLflow Docs", "url": "https://mlflow.org/docs/latest/tutorials-and-examples/", "duration": "1-2 weeks"},
            "computer vision": {"platform": "fast.ai", "url": "https://www.fast.ai", "duration": "4-6 weeks"},
            "data engineering": {"platform": "DataCamp", "url": "https://www.datacamp.com", "duration": "4-6 weeks"},
            "nlp": {"platform": "Hugging Face", "url": "https://huggingface.co/learn/nlp-course", "duration": "3-4 weeks"},
        },
    },
}


def _normalise(skill: str) -> str:
    return skill.lower().strip()


def _gap_analysis(candidate_skills: List[str], role_key: str) -> Dict[str, Any]:
    """Compare candidate skills to role requirements. Returns real gap analysis."""
    role = ROLE_REQUIREMENTS.get(role_key)
    if not role:
        raise HTTPException(404, f"Role '{role_key}' not found")

    cand_norm = {_normalise(s) for s in candidate_skills}

    def matches(skill: str) -> bool:
        norm = _normalise(skill)
        return norm in cand_norm or any(norm in c or c in norm for c in cand_norm)

    # Core skills analysis
    core_matched = [s for s in role["core_skills"] if matches(s)]
    core_missing = [s for s in role["core_skills"] if not matches(s)]

    # Advanced skills analysis
    adv_matched = [s for s in role["advanced_skills"] if matches(s)]
    adv_missing = [s for s in role["advanced_skills"] if not matches(s)]

    # Soft skills
    soft_matched = [s for s in role["soft_skills"] if matches(s)]
    soft_missing = [s for s in role["soft_skills"] if not matches(s)]

    # Score: core 60%, advanced 30%, soft 10%
    core_score = (len(core_matched) / len(role["core_skills"]) * 60) if role["core_skills"] else 60
    adv_score = (len(adv_matched) / len(role["advanced_skills"]) * 30) if role["advanced_skills"] else 15
    soft_score = (len(soft_matched) / len(role["soft_skills"]) * 10) if role["soft_skills"] else 5
    total_score = int(core_score + adv_score + soft_score)

    # Build learning roadmap for missing core skills first, then advanced
    roadmap = []
    priority_missing = core_missing[:5] + [s for s in adv_missing if s in role.get("learning_resources", {})][:3]
    for skill in priority_missing:
        resource = role.get("learning_resources", {}).get(_normalise(skill))
        roadmap.append({
            "skill": skill,
            "priority": "high" if skill in core_missing else "medium",
            "platform": resource["platform"] if resource else "Coursera / Udemy",
            "url": resource["url"] if resource else "https://www.coursera.org",
            "estimated_duration": resource["duration"] if resource else "2-4 weeks",
        })

    return {
        "role": role_key,
        "role_title": role["title"],
        "readiness_score": total_score,
        "core_skills": {
            "matched": core_matched,
            "missing": core_missing,
            "total": len(role["core_skills"]),
            "score": int(core_score),
        },
        "advanced_skills": {
            "matched": adv_matched,
            "missing": adv_missing,
            "total": len(role["advanced_skills"]),
            "score": int(adv_score),
        },
        "soft_skills": {
            "matched": soft_matched,
            "missing": soft_missing,
            "total": len(role["soft_skills"]),
            "score": int(soft_score),
        },
        "all_matched": core_matched + adv_matched + soft_matched,
        "all_missing": core_missing + adv_missing + soft_missing,
        "learning_roadmap": roadmap,
    }


@router.get("/roles")
def list_roles():
    """List all supported target roles."""
    return [
        {"key": k, "title": v["title"], "core_count": len(v["core_skills"])}
        for k, v in ROLE_REQUIREMENTS.items()
    ]


@router.get("/gap/{role_key}")
def skill_gap_for_role(
    role_key: str,
    skills: Optional[str] = Query(None, description="Comma-separated skills (overrides profile)"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    Return real skill gap analysis for the authenticated user vs a target role.
    If ?skills= provided those are used directly, otherwise loads from saved profile.
    """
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

    analysis = _gap_analysis(candidate_skills, role_key)
    analysis["candidate_skills"] = candidate_skills
    analysis["profile_complete"] = bool(candidate_skills)
    analysis["source"] = source
    return analysis


@router.post("/gap-from-resume")
async def gap_from_resume(
    file: UploadFile = File(...),
    role_key: str = Form(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a resume and immediately return skill gap analysis for the given role."""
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

    analysis = _gap_analysis(candidate_skills, role_key)
    analysis["candidate_skills"] = candidate_skills
    analysis["profile_complete"] = bool(candidate_skills)
    analysis["source"] = "uploaded_resume"
    analysis["file_name"] = fname
    return analysis


@router.get("/gap")
def skill_gap_all_roles(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Return gap analysis for all roles — useful for overview."""
    profile = db.query(models.UserProfile).filter(
        models.UserProfile.user_id == current_user.id
    ).first()

    candidate_skills = []
    if profile:
        candidate_skills = (profile.technical_skills or []) + (profile.soft_skills or [])

    results = []
    for role_key in ROLE_REQUIREMENTS:
        try:
            a = _gap_analysis(candidate_skills, role_key)
            results.append({
                "role": role_key,
                "role_title": a["role_title"],
                "readiness_score": a["readiness_score"],
                "matched_count": len(a["all_matched"]),
                "missing_count": len(a["all_missing"]),
            })
        except Exception:
            pass

    results.sort(key=lambda x: x["readiness_score"], reverse=True)
    return {
        "roles": results,
        "candidate_skills": candidate_skills,
        "profile_complete": bool(candidate_skills),
    }
