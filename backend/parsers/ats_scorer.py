"""
ats_scorer.py – Real rule-based ATS scoring engine.
No random scores. Every point is earned from actual content analysis.
"""
import re
from typing import Dict, List, Any

# ── Action verbs list ─────────────────────────────────────────────────────
ACTION_VERBS = {
    "achieved", "administered", "analyzed", "architected", "automated",
    "built", "collaborated", "coordinated", "created", "decreased",
    "delivered", "deployed", "designed", "developed", "directed", "drove",
    "eliminated", "engineered", "established", "exceeded", "executed",
    "expanded", "generated", "identified", "implemented", "improved",
    "increased", "initiated", "integrated", "launched", "led", "managed",
    "mentored", "migrated", "optimized", "orchestrated", "overhauled",
    "partnered", "planned", "presented", "produced", "programmed",
    "published", "redesigned", "reduced", "refactored", "researched",
    "resolved", "scaled", "secured", "simplified", "spearheaded",
    "streamlined", "structured", "supervised", "tested", "trained",
    "transformed", "upgraded", "utilized", "validated",
}

# ── Important resume sections ─────────────────────────────────────────────
IMPORTANT_SECTIONS = [
    "summary", "objective", "experience", "education", "skills",
    "projects", "certifications", "achievements",
]

# ── Common tech keywords ───────────────────────────────────────────────────
TECH_KEYWORDS = {
    "python", "javascript", "java", "react", "node", "sql", "aws", "git",
    "docker", "kubernetes", "machine learning", "api", "rest", "agile",
    "typescript", "html", "css", "linux", "postgresql", "mongodb",
    "fastapi", "django", "flask", "spring", "tensorflow", "pytorch",
    "data science", "devops", "ci/cd", "microservices", "cloud",
}


def count_action_verbs(text: str) -> List[str]:
    words = set(re.findall(r'\b[a-z]+\b', text.lower()))
    return sorted(words & ACTION_VERBS)


def count_impact_metrics(text: str) -> List[str]:
    """Find quantifiable achievements (numbers, %, $, x multipliers)."""
    patterns = [
        r'\d+\s*%',                      # 20%
        r'\$\s*\d+[\d,\.]*[kKmMbB]?',   # $50K
        r'\d+[\d,]*\s*\+?\s*users',      # 10,000 users
        r'\d+x\b',                       # 3x
        r'reduced\s+\w+\s+by\s+\d+',    # reduced X by 50
        r'increased\s+\w+\s+by\s+\d+',  # increased X by 30
        r'\d+\s+(?:team|people|engineers|developers|clients|customers)',
    ]
    found = []
    for pattern in patterns:
        found.extend(re.findall(pattern, text, re.IGNORECASE))
    return list(set(found))


def score_contact_info(data: Dict) -> Dict:
    """Up to 10 points for contact completeness."""
    fields = {
        "name": 3,
        "email": 3,
        "phone": 2,
        "location": 1,
        "linkedin": 1,
    }
    earned = 0
    details = {}
    for field, pts in fields.items():
        val = data.get(field) or data.get(f"{field}_url") or ""
        present = bool(str(val).strip())
        details[field] = {"present": present, "pts": pts if present else 0}
        if present:
            earned += pts
    return {"score": earned, "max": 10, "details": details}


def score_summary(data: Dict) -> Dict:
    """Up to 10 points for professional summary."""
    summary = data.get("professional_summary") or data.get("summary") or ""
    words = len(summary.split())
    if words >= 50:
        score = 10
        note = "Excellent summary length"
    elif words >= 25:
        score = 7
        note = "Good summary – consider expanding to 50+ words"
    elif words >= 10:
        score = 4
        note = "Summary is too brief – aim for 50+ words"
    elif words > 0:
        score = 2
        note = "Summary detected but very short"
    else:
        score = 0
        note = "No professional summary found – add one!"
    return {"score": score, "max": 10, "words": words, "note": note}


def score_experience(data: Dict, text: str) -> Dict:
    """Up to 25 points for work experience quality."""
    experience = data.get("work_experience") or []
    action_verbs = count_action_verbs(text)
    impact_metrics = count_impact_metrics(text)

    # Has experience entries (5 pts)
    has_exp = min(len(experience), 1) * 5

    # Action verbs score (10 pts)
    verb_score = min(len(action_verbs) * 1.5, 10)

    # Impact metrics score (10 pts)
    impact_score = min(len(impact_metrics) * 2.5, 10)

    total = int(has_exp + verb_score + impact_score)
    return {
        "score": min(total, 25),
        "max": 25,
        "entries": len(experience),
        "action_verbs_found": len(action_verbs),
        "impact_metrics_found": len(impact_metrics),
        "note": f"{len(action_verbs)} action verbs, {len(impact_metrics)} measurable achievements",
    }


def score_skills(data: Dict) -> Dict:
    """Up to 15 points for skills section."""
    tech_skills = data.get("technical_skills") or []
    soft_skills = data.get("soft_skills") or []
    total_skills = len(tech_skills) + len(soft_skills)
    score = min(total_skills * 1.0, 15)
    return {
        "score": int(score),
        "max": 15,
        "technical": len(tech_skills),
        "soft": len(soft_skills),
        "total": total_skills,
        "note": f"{total_skills} skills detected" if total_skills > 0 else "No skills section found",
    }


def score_education(data: Dict) -> Dict:
    """Up to 10 points for education."""
    education = data.get("education") or []
    if len(education) >= 2:
        score, note = 10, "Multiple education entries found"
    elif len(education) == 1:
        score, note = 8, "Education section present"
    else:
        score, note = 0, "No education found – add your qualifications"
    return {"score": score, "max": 10, "entries": len(education), "note": note}


def score_keywords(data: Dict, text: str) -> Dict:
    """Up to 15 points for tech keyword coverage."""
    text_lower = text.lower()
    found = [kw for kw in TECH_KEYWORDS if kw in text_lower]
    score = min(len(found) * 1.5, 15)
    missing = [kw for kw in list(TECH_KEYWORDS)[:10] if kw not in text_lower]
    return {
        "score": int(score),
        "max": 15,
        "found_count": len(found),
        "found": found[:10],
        "missing_suggestions": missing[:5],
        "note": f"{len(found)} industry keywords found",
    }


def score_sections(data: Dict, text: str) -> Dict:
    """Up to 10 points for section completeness."""
    text_lower = text.lower()
    present = []
    missing = []
    for section in IMPORTANT_SECTIONS:
        if section in text_lower:
            present.append(section)
        else:
            missing.append(section)
    score = int((len(present) / len(IMPORTANT_SECTIONS)) * 10)
    return {
        "score": score,
        "max": 10,
        "present": present,
        "missing": missing,
        "note": f"{len(present)}/{len(IMPORTANT_SECTIONS)} key sections found",
    }


def score_projects(data: Dict) -> Dict:
    """Up to 5 bonus points for projects."""
    projects = data.get("projects") or []
    score = min(len(projects) * 2, 5)
    return {"score": score, "max": 5, "entries": len(projects)}


def calculate_ats_score(data: Dict, raw_text: str) -> Dict:
    """
    Calculate full ATS score from real content analysis.
    Returns breakdown dict + total score (0–100) + recommendations.
    """
    breakdown = {
        "contact": score_contact_info(data),
        "summary": score_summary(data),
        "experience": score_experience(data, raw_text),
        "skills": score_skills(data),
        "education": score_education(data),
        "keywords": score_keywords(data, raw_text),
        "sections": score_sections(data, raw_text),
        "projects": score_projects(data),
    }

    total = sum(v["score"] for v in breakdown.values())
    max_possible = sum(v["max"] for v in breakdown.values())

    # Normalize to 100
    final_score = int((total / max_possible) * 100)

    # Build recommendations
    recommendations = []
    if breakdown["contact"]["score"] < 8:
        recommendations.append("Add missing contact details (name, email, phone, LinkedIn)")
    if breakdown["summary"]["score"] < 7:
        recommendations.append("Write a compelling professional summary (50+ words)")
    if breakdown["experience"]["score"] < 15:
        recommendations.append("Use more action verbs (led, built, optimized) and add measurable achievements")
    if breakdown["skills"]["score"] < 10:
        recommendations.append("Expand your skills section with both technical and soft skills")
    if breakdown["education"]["score"] == 0:
        recommendations.append("Add your educational background")
    if breakdown["keywords"]["score"] < 8:
        recommendations.append(f"Add more industry keywords: {', '.join(breakdown['keywords']['missing_suggestions'])}")
    if breakdown["sections"]["missing"]:
        recommendations.append(f"Add missing sections: {', '.join(breakdown['sections']['missing'])}")

    # Candidate strength label
    if final_score >= 85:
        strength = "Excellent"
    elif final_score >= 70:
        strength = "Strong"
    elif final_score >= 55:
        strength = "Good"
    elif final_score >= 40:
        strength = "Fair"
    else:
        strength = "Needs Work"

    action_verbs_found = count_action_verbs(raw_text)
    impact_metrics_found = count_impact_metrics(raw_text)

    return {
        "total_score": final_score,
        "strength": strength,
        "breakdown": breakdown,
        "recommendations": recommendations,
        "stats": {
            "action_verbs": action_verbs_found,
            "action_verbs_count": len(action_verbs_found),
            "impact_metrics": impact_metrics_found,
            "impact_metrics_count": len(impact_metrics_found),
            "skills_count": len((data.get("technical_skills") or []) + (data.get("soft_skills") or [])),
            "roles_count": len(data.get("work_experience") or []),
        }
    }
