"""
regex_parser.py – Rule-based resume extraction using regex and heuristics.
Approach 1: Pure regex/NLP, no external AI calls, works offline.
"""
import re
from typing import Dict, List, Optional, Any


# ── Section heading patterns ──────────────────────────────────────────────
SECTION_PATTERNS = {
    "summary": r"(?:professional\s+)?(?:summary|profile|objective|about\s+me|overview)",
    "experience": r"(?:work\s+)?(?:experience|employment|career|work\s+history|professional\s+experience)",
    "education": r"education(?:al\s+background)?|academic|qualifications",
    "skills": r"(?:technical\s+)?skills?(?:\s+&\s+expertise)?|competencies|technologies",
    "projects": r"projects?(?:\s+&\s+portfolio)?|personal\s+projects?|side\s+projects?",
    "certifications": r"certifications?|licen[sc]es?|credentials?|certificates?",
    "achievements": r"achievements?|accomplishments?|awards?|honors?",
    "languages": r"languages?(?:\s+spoken)?",
    "internships": r"internships?|traineeships?",
    "volunteer": r"volunteer(?:ing)?|community\s+service",
}

# ── Contact patterns ──────────────────────────────────────────────────────
EMAIL_RE = re.compile(r'\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b')
PHONE_RE = re.compile(r'(?:\+?\d{1,3}[\s\-.]?)?\(?\d{3}\)?[\s\-.]?\d{3}[\s\-.]?\d{4}')
LINKEDIN_RE = re.compile(r'(?:linkedin\.com/in/|linkedin\.com/pub/)[A-Za-z0-9\-_%]+', re.I)
GITHUB_RE = re.compile(r'(?:github\.com/)[A-Za-z0-9\-_]+', re.I)
PORTFOLIO_RE = re.compile(r'https?://(?!linkedin|github)[A-Za-z0-9\-_.]+\.[A-Za-z]{2,}(?:/[^\s]*)?', re.I)
LOCATION_RE = re.compile(
    r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z]{2}|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b'
)

# ── Degree keywords ──────────────────────────────────────────────────────
DEGREE_KEYWORDS = [
    "bachelor", "master", "phd", "doctorate", "associate", "b.s.", "b.e.",
    "m.s.", "m.e.", "mba", "b.tech", "m.tech", "b.sc", "m.sc", "b.a.", "m.a.",
    "b.com", "bca", "mca", "diploma",
]

# ── Common skill keywords ─────────────────────────────────────────────────
TECH_SKILLS_DB = [
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "ruby",
    "swift", "kotlin", "scala", "r", "matlab", "php", "bash", "shell",
    "react", "angular", "vue", "next.js", "node.js", "express", "django", "flask",
    "fastapi", "spring", "asp.net", "laravel", "rails",
    "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "sqlite", "oracle",
    "aws", "azure", "gcp", "google cloud", "heroku", "vercel", "netlify",
    "docker", "kubernetes", "terraform", "ansible", "jenkins", "ci/cd", "github actions",
    "git", "svn", "jira", "confluence", "linux", "unix", "windows",
    "machine learning", "deep learning", "nlp", "computer vision", "tensorflow",
    "pytorch", "scikit-learn", "pandas", "numpy", "matplotlib", "keras",
    "html", "css", "sass", "tailwind", "bootstrap", "webpack", "vite",
    "rest api", "graphql", "microservices", "agile", "scrum", "devops",
    "data structures", "algorithms", "system design", "object-oriented",
]

SOFT_SKILLS_DB = [
    "leadership", "communication", "teamwork", "problem solving", "critical thinking",
    "time management", "adaptability", "creativity", "collaboration", "mentoring",
    "project management", "analytical", "attention to detail", "multitasking",
    "presentation", "negotiation", "customer service", "strategic thinking",
]


def _split_sections(text: str) -> Dict[str, str]:
    """Split resume text into labelled sections."""
    lines = text.split('\n')
    sections: Dict[str, List[str]] = {"_header": []}
    current = "_header"

    for line in lines:
        stripped = line.strip()
        if not stripped:
            sections.setdefault(current, []).append("")
            continue

        matched_section = None
        for section_key, pattern in SECTION_PATTERNS.items():
            if re.match(rf'^\s*{pattern}\s*:?\s*$', stripped, re.I):
                matched_section = section_key
                break
            if re.match(rf'^[\W_]*{pattern}[\W_]*$', stripped, re.I) and len(stripped) < 60:
                matched_section = section_key
                break

        if matched_section:
            current = matched_section
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(stripped)

    return {k: "\n".join(v).strip() for k, v in sections.items()}


def _extract_name(header_text: str) -> str:
    """Extract name from first few non-empty lines (heuristic: proper case, no @)."""
    lines = [l.strip() for l in header_text.split('\n') if l.strip()]
    for line in lines[:5]:
        # Skip lines with email, phone, URLs
        if EMAIL_RE.search(line) or PHONE_RE.search(line):
            continue
        if re.search(r'http|www|linkedin|github|@', line, re.I):
            continue
        # Must look like a name: 2-4 words, proper-case
        words = line.split()
        if 2 <= len(words) <= 4 and all(w[0].isupper() for w in words if w.isalpha()):
            return line
    return ""


def _extract_education(text: str) -> List[Dict]:
    """Parse education entries from education section text."""
    entries = []
    blocks = re.split(r'\n{2,}', text)
    for block in blocks:
        if not block.strip():
            continue
        entry: Dict[str, Any] = {}
        # Detect degree
        for deg in DEGREE_KEYWORDS:
            if re.search(rf'\b{deg}\b', block, re.I):
                entry["degree"] = deg.title()
                break
        # Institution: line with university/college/institute/school
        inst_match = re.search(
            r'^(.+(?:university|college|institute|school|academy|iit|nit|bits)[^,\n]*)',
            block, re.I | re.M
        )
        if inst_match:
            entry["institution"] = inst_match.group(1).strip()
        # Year range
        year_match = re.search(r'(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|19\d{2}|present|current)', block, re.I)
        if year_match:
            entry["start_year"] = year_match.group(1)
            entry["end_year"] = year_match.group(2)
        # GPA
        gpa_match = re.search(r'(?:gpa|cgpa|grade)[:\s]+(\d+\.?\d*)\s*/?\s*(\d+\.?\d*)?', block, re.I)
        if gpa_match:
            entry["gpa"] = gpa_match.group(0)
        if entry.get("institution") or entry.get("degree"):
            # Field of study
            field_match = re.search(
                r'(?:in|of)\s+(computer\s+science|information\s+technology|engineering|mathematics|physics|chemistry|economics|business|finance|[A-Z][a-z]+(?:\s+[A-Z]?[a-z]+)*)',
                block, re.I
            )
            if field_match:
                entry["field"] = field_match.group(1).strip()
            entry["raw"] = block.strip()
            entries.append(entry)
    return entries


def _extract_experience(text: str) -> List[Dict]:
    """Parse work experience entries."""
    entries = []
    # Split on common job entry separators
    blocks = re.split(r'\n{2,}', text)
    for block in blocks:
        if len(block.strip()) < 20:
            continue
        entry: Dict[str, Any] = {}
        lines = [l.strip() for l in block.split('\n') if l.strip()]
        if not lines:
            continue
        # Title and company usually on first 1-2 lines
        entry["title"] = lines[0]
        if len(lines) > 1:
            entry["company"] = lines[1]
        # Date range
        date_match = re.search(
            r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|20\d{2}|19\d{2})'
            r'[^–\n]*(–|—|to|-)?\s*'
            r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|20\d{2}|19\d{2}|present|current)',
            block, re.I
        )
        if date_match:
            entry["dates"] = date_match.group(0).strip()
        entry["description"] = " ".join(lines[2:]) if len(lines) > 2 else ""
        entry["raw"] = block.strip()
        entries.append(entry)
    return entries[:10]  # cap at 10


def _extract_skills(text: str, skill_db: List[str]) -> List[str]:
    """Find skills from text using known skill database."""
    text_lower = text.lower()
    found = []
    for skill in skill_db:
        if re.search(rf'\b{re.escape(skill)}\b', text_lower):
            found.append(skill.title() if len(skill) > 3 else skill.upper())
    return list(dict.fromkeys(found))  # dedup, preserve order


def _extract_projects(text: str) -> List[Dict]:
    """Extract project entries."""
    entries = []
    blocks = re.split(r'\n{2,}', text)
    for block in blocks:
        if len(block.strip()) < 15:
            continue
        lines = [l.strip() for l in block.split('\n') if l.strip()]
        if not lines:
            continue
        entry = {
            "name": lines[0],
            "description": " ".join(lines[1:3]) if len(lines) > 1 else "",
        }
        # Tech stack
        tech = _extract_skills(block, TECH_SKILLS_DB)
        if tech:
            entry["tech_stack"] = tech[:8]
        # URL
        url = PORTFOLIO_RE.search(block)
        if url:
            entry["url"] = url.group(0)
        entries.append(entry)
    return entries[:8]


def _extract_certifications(text: str) -> List[Dict]:
    entries = []
    for line in text.split('\n'):
        line = line.strip()
        if len(line) < 5:
            continue
        cert: Dict[str, Any] = {"name": line}
        # Issuer keywords
        for issuer in ["aws", "google", "microsoft", "cisco", "oracle", "pmi", "comptia"]:
            if issuer in line.lower():
                cert["issuer"] = issuer.upper()
                break
        # Date
        date_m = re.search(r'(20\d{2}|19\d{2})', line)
        if date_m:
            cert["date"] = date_m.group(1)
        entries.append(cert)
    return entries[:10]


def parse_with_regex(text: str) -> Dict[str, Any]:
    """
    Main regex parser entry point.
    Returns structured JSON from raw resume text.
    """
    sections = _split_sections(text)
    header = sections.get("_header", "")

    # Contact info
    email_m = EMAIL_RE.search(text)
    phone_m = PHONE_RE.search(text)
    linkedin_m = LINKEDIN_RE.search(text)
    github_m = GITHUB_RE.search(text)
    location_m = LOCATION_RE.search(text)

    # Skills – search full text if no dedicated section
    skills_text = sections.get("skills", text)
    tech_skills = _extract_skills(skills_text, TECH_SKILLS_DB)
    soft_skills = _extract_skills(skills_text, SOFT_SKILLS_DB)

    # Languages
    lang_text = sections.get("languages", "")
    languages = [l.strip() for l in re.split(r'[,|•\n]', lang_text) if l.strip() and len(l.strip()) < 30]

    return {
        "parser": "regex",
        "name": _extract_name(header),
        "email": email_m.group(0) if email_m else "",
        "phone": phone_m.group(0).strip() if phone_m else "",
        "location": location_m.group(0) if location_m else "",
        "linkedin": linkedin_m.group(0) if linkedin_m else "",
        "github": github_m.group(0) if github_m else "",
        "portfolio": "",
        "professional_summary": sections.get("summary", ""),
        "technical_skills": tech_skills,
        "soft_skills": soft_skills,
        "education": _extract_education(sections.get("education", "")),
        "work_experience": _extract_experience(sections.get("experience", "")),
        "projects": _extract_projects(sections.get("projects", "")),
        "certifications": _extract_certifications(sections.get("certifications", "")),
        "achievements": [l.strip() for l in sections.get("achievements", "").split('\n') if l.strip()],
        "languages": languages[:8],
        "internships": _extract_experience(sections.get("internships", "")),
        "raw_sections": list(sections.keys()),
    }
