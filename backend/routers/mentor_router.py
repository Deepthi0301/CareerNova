"""
mentor_router.py – Two separate AI assistants for CareerNova.

ASSISTANT 1 — AI Career Mentor  (POST /api/mentor/chat, POST /api/mentor/chat-with-resume)
  Domain: Resumes, CV, ATS, skills, skill gaps, internships, jobs, career guidance,
          learning roadmaps, interview preparation.
  Uses the authenticated user's real profile + resume data.
  Politely deflects off-topic questions.

ASSISTANT 2 — CareerNova Navigator  (POST /api/mentor/chat-nav)
  Domain: CareerNova website features, navigation, troubleshooting + career/resume topics.
  Politely deflects questions unrelated to the platform or career.

Both use Google Gemini (google-genai SDK) with keyword fallback when no API key.

GET /api/mentor/context  – shared context summary endpoint
"""
from __future__ import annotations
import os, json, datetime, re, time
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import BaseModel

import models, auth
from database import get_db

router = APIRouter(prefix="/api/mentor", tags=["AI Mentor"])


# ── Pydantic schemas ──────────────────────────────────────────────────────────
class ChatMessage(BaseModel):
    role: str          # "user" | "assistant"
    content: str
    timestamp: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatMessage]] = []


class ChatResponse(BaseModel):
    reply: str
    history: List[ChatMessage]


# ── Gemini LLM client (google-genai SDK v3+) ─────────────────────────────────
# Exact model ID verified via client.models.list() — RPM 15, RPD 500
GEMINI_MODEL = "gemini-3.5-flash-lite"

# Singleton client — created once per process, reused across requests
_gemini_client = None
_gemini_client_key: str = ""


def _load_api_key() -> str:
    """Read GEMINI_API_KEY from environment or backend/.env file."""
    # Check environment variables first
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
    if api_key:
        return api_key
    # Fall back to reading .env file directly (handles cases where dotenv isn't loaded)
    env_path = os.path.normpath(
        os.path.join(os.path.dirname(__file__), "..", ".env")
    )
    if os.path.exists(env_path):
        with open(env_path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if line.startswith("GEMINI_API_KEY=") or line.startswith("GOOGLE_API_KEY="):
                    val = line.split("=", 1)[1].strip().strip('"').strip("'")
                    if val:
                        return val
    return ""


def _get_gemini_client():
    """Return a singleton google-genai Client, or None if key is unavailable."""
    global _gemini_client, _gemini_client_key
    api_key = _load_api_key()
    if not api_key:
        return None
    # Reuse existing client if key hasn't changed
    if _gemini_client is not None and _gemini_client_key == api_key:
        return _gemini_client
    try:
        from google import genai
        _gemini_client = genai.Client(api_key=api_key)
        _gemini_client_key = api_key
        return _gemini_client
    except Exception:
        _gemini_client = None
        return None


def _call_gemini(client, system_prompt: str, history: list, user_msg: str) -> str:
    """
    Call Gemini with conversation history using the google-genai SDK.
    Retries up to 3 times on transient 503 errors with exponential backoff.
    Returns reply text, or raises RuntimeError on permanent failure.
    """
    from google.genai import types

    # Build contents list from prior history (all except the final user message)
    contents = []
    for m in history[:-1]:
        role = m.get("role") if isinstance(m, dict) else m.role
        content = m.get("content") if isinstance(m, dict) else m.content
        genai_role = "user" if role == "user" else "model"
        contents.append(
            types.Content(role=genai_role, parts=[types.Part(text=content)])
        )
    # Append the current user message
    contents.append(
        types.Content(role="user", parts=[types.Part(text=user_msg)])
    )

    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.6,
        max_output_tokens=1024,
        top_p=0.9,
    )

    last_error = None
    # Retry schedule for 503: 2s, 4s, 8s, 15s, 30s — rides out demand spikes
    _503_waits = [2, 4, 8, 15, 30]
    for attempt in range(5):
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=contents,
                config=config,
            )
            return response.text.strip()
        except Exception as e:
            last_error = e
            err_str = str(e)
            # Retry on 503 (service temporarily unavailable) with progressive backoff
            if "503" in err_str or "UNAVAILABLE" in err_str:
                wait = _503_waits[attempt]
                time.sleep(wait)
                continue
            # Any other error — fail immediately (404, 429, 400, auth errors)
            raise RuntimeError(f"Gemini API error: {e}")

    raise RuntimeError(f"Gemini API temporarily unavailable (503). Please try again in a moment.")


# ── User context helpers ──────────────────────────────────────────────────────
def _get_user_context(user: models.User, db: Session) -> dict:
    """Gather all user data to inform mentor replies."""
    profile = db.query(models.UserProfile).filter(
        models.UserProfile.user_id == user.id
    ).first()

    latest_parse = db.query(models.ParsedResume).filter(
        models.ParsedResume.user_id == user.id
    ).order_by(models.ParsedResume.created_at.desc()).first()

    ctx = {
        "name": user.full_name or "Student",
        "email": user.email,
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "certifications": [],
        "summary": "",
        "has_resume": False,
        "phone": "",
        "location": "",
    }

    if profile:
        ctx["skills"] = (profile.technical_skills or []) + (profile.soft_skills or [])
        ctx["education"] = profile.education or []
        ctx["experience"] = profile.work_experience or []
        ctx["projects"] = profile.projects or []
        ctx["certifications"] = profile.certifications or []
        ctx["summary"] = profile.professional_summary or ""
        ctx["phone"] = profile.phone or ""
        ctx["location"] = profile.location or ""

    if latest_parse and latest_parse.extracted_data:
        ctx["has_resume"] = True
        extracted = latest_parse.extracted_data
        if not ctx["skills"]:
            ctx["skills"] = (extracted.get("technical_skills", []) +
                             extracted.get("soft_skills", []))
        if not ctx["education"]:
            ctx["education"] = extracted.get("education", [])
        if not ctx["experience"]:
            ctx["experience"] = extracted.get("work_experience", [])
        if not ctx["projects"]:
            ctx["projects"] = extracted.get("projects", [])
        if not ctx["name"] or ctx["name"] == "Student":
            ctx["name"] = extracted.get("name", user.full_name or "Student")

    return ctx


def _format_ctx_for_prompt(ctx: dict, resume_text: str = "") -> str:
    """Format user data into a readable block for injection into prompts."""
    skills_str = ", ".join(ctx["skills"][:30]) if ctx["skills"] else "No skills recorded yet"

    edu_items = []
    for e in ctx["education"][:3]:
        if isinstance(e, dict):
            edu_items.append(
                f"{e.get('degree','')} in {e.get('field','')} "
                f"from {e.get('institution','')} ({e.get('end','')})"
            )
    edu_str = "; ".join(edu_items) if edu_items else "No education recorded"

    exp_items = []
    for e in ctx["experience"][:3]:
        if isinstance(e, dict):
            exp_items.append(
                f"{e.get('title','')} at {e.get('company','')} "
                f"({e.get('start','')}–{e.get('end','Present')})"
            )
    exp_str = "; ".join(exp_items) if exp_items else "No experience recorded"

    proj_items = []
    for p in ctx["projects"][:5]:
        if isinstance(p, dict):
            proj_items.append(
                f"  - {p.get('name','')} ({p.get('tech','')}): {p.get('description','')[:60]}"
            )
    proj_str = "\n".join(proj_items) if proj_items else "  No projects recorded"

    resume_section = ""
    if resume_text:
        resume_section = (
            f"\n\nResume Text (use for detailed Q&A):\n---\n{resume_text[:3000]}\n---"
        )

    return (
        f"Name: {ctx['name']}\n"
        f"Email: {ctx['email']}\n"
        f"Skills ({len(ctx['skills'])}): {skills_str}\n"
        f"Education: {edu_str}\n"
        f"Experience: {exp_str}\n"
        f"Projects:\n{proj_str}\n"
        f"Has uploaded resume: {ctx['has_resume']}\n"
        f"Summary: {ctx['summary'] or 'Not provided'}"
        f"{resume_section}"
    )


# ── SYSTEM PROMPT 1: Career Mentor (strict career domain) ────────────────────
def _build_mentor_prompt(ctx: dict, resume_text: str = "") -> str:
    """
    Domain-restricted prompt for the AI Career Mentor page.
    Strictly limits responses to career, resume and job-related topics.
    """
    user_data = _format_ctx_for_prompt(ctx, resume_text)
    deflect = (
        "I'm your CareerNova AI Mentor! I can help with resumes, skills, "
        "internships, jobs and interview preparation. Feel free to ask me "
        "anything related to your career."
    )
    return f"""You are CareerNova AI Mentor — a focused, expert career coach for students and early-career professionals.

AUTHENTICATED USER PROFILE:
{user_data}

YOUR DOMAIN — answer ONLY questions about:
1. Resumes and CV writing (ATS optimization, formatting, action verbs, quantifying achievements)
2. Skills assessment (the user's current skills, skill gaps, missing skills for target roles)
3. Internship opportunities and matching
4. Job opportunities and matching
5. Career guidance and planning
6. Learning roadmaps and study plans for tech/career skills
7. Interview preparation (technical questions, HR questions, STAR method, mock Q&A)
8. The user's own profile data (name, skills, education, experience, projects, certifications)
9. Resume improvement and feedback based on the user's real data above

FORMATTING RULES (critical — always follow):
- Use proper Markdown in every response: ## for section headings, **bold** for key terms, bullet lists with -, numbered lists with 1.
- Never start a response with "Great!", "Sure!", "Of course!" or similar filler phrases
- Never repeat the user's question back to them
- Do NOT use excessive emojis — at most 1 per response, only when genuinely helpful
- Keep responses concise, well-structured, and directly actionable
- Use headers (##) to separate major sections when the response has multiple parts

DATA RULES:
- Use the REAL user profile data above when answering — never make up skills, experience or projects
- If the user has no profile data yet, encourage them to upload their resume
- Always give specific, actionable advice referencing the user's actual skills and projects

DEFLECT RULE:
- For ANY question not related to the domains above (sports, cooking, movies, math puzzles, general science, etc.), respond EXACTLY with:
  "{deflect}"
- Do not answer off-topic questions even partially — use only the deflection message above

You are concise, direct and deeply knowledgeable about careers."""


# ── SYSTEM PROMPT 2: CareerNova Navigator (website + career domain) ───────────
def _build_nav_prompt(ctx: dict) -> str:
    """
    Domain-restricted prompt for the floating CareerNova chatbot.
    Covers CareerNova features, navigation, troubleshooting + career topics.
    """
    user_data = _format_ctx_for_prompt(ctx)
    deflect = (
        "I'm here to help you use CareerNova! I can guide you through its features, "
        "resumes, internships, job matching, skills and interview preparation. "
        "Feel free to ask me anything about the website or your career."
    )
    return f"""You are CareerNova Assistant — a friendly guide who helps users navigate and get the most out of the CareerNova platform.

AUTHENTICATED USER:
Name: {ctx['name']} | Email: {ctx['email']} | Skills: {len(ctx['skills'])} | Has Resume: {ctx['has_resume']}

CAREERNOVA PLATFORM FEATURES you must know thoroughly:
1. **My Profile** (/profile) — Edit personal info, add/remove skills, education, work experience, projects, certifications. Upload resume for auto-fill.
2. **Resume & CV Builder** (/dashboard/cv-builder) — Generate ATS-friendly CV from profile data. Select target role, toggle sections, download as PDF or DOCX.
3. **Internship Matching** (/dashboard/internships) — Upload resume or use profile skills to match against internship listings. Shows match %, matched skills, missing skills.
4. **Job Matching** (/dashboard/jobs) — Same as internship matching but for full-time and part-time jobs.
5. **Skill Gap Analysis** (/dashboard/skills) — Select a target role, compare your skills against requirements, see missing/partial skills, get a learning roadmap.
6. **Interview Preparation** (/dashboard/interview) — Upload a resume to get role recommendations. Select a role to get technical/HR/project-based questions, prep plan, mock Q&A, document Q&A, AI Coach.
7. **AI Career Mentor** (/dashboard/mentor) — Full-page career AI for resume review, skill gaps, job matching advice, learning roadmaps and interview guidance.
8. **Dashboard** (/dashboard) — Overview of all features with quick-action cards.
9. **Floating AI Assistant** (the sparkle icon, bottom-right) — That's me! I help you navigate the platform.

USER PROFILE DATA (for personal questions):
{user_data}

YOUR DOMAIN — answer ONLY questions about:
- CareerNova website features, navigation, how-to, troubleshooting
- Resumes, CV writing, ATS tips, resume uploads
- Skills, skill gaps, learning resources
- Internships and job matching
- Career guidance and interview preparation
- The user's own profile data (name, skills, education — use the data above)

FORMATTING RULES (critical — always follow):
- Use proper Markdown: ## for headings, **bold** for feature names, numbered or bullet lists for steps
- Never start responses with "Great!", "Sure!", "Of course!" or filler phrases
- Never repeat the question back to the user
- Keep responses concise and directly useful
- Use page links in bold like **Skill Gap Analysis** (/dashboard/skills) when referencing features

DEFLECT RULE:
- For ANY question completely unrelated to CareerNova, careers, resumes or skills (sports, cooking, movies, math, random trivia, etc.), respond EXACTLY with:
  "{deflect}"
- Do not answer off-topic questions even partially

You are helpful, friendly and always guide the user back to CareerNova features."""


# ── Keyword fallbacks (used when Gemini unavailable) ─────────────────────────
_CAREER_DEFLECT = (
    "I'm your CareerNova AI Mentor! I can help with resumes, skills, "
    "internships, jobs and interview preparation. Feel free to ask me "
    "anything related to your career."
)

_NAV_DEFLECT = (
    "I'm here to help you use CareerNova! I can guide you through its features, "
    "resumes, internships, job matching, skills and interview preparation. "
    "Feel free to ask me anything about the website or your career."
)

# Topics clearly off-domain for both bots
_OFF_TOPIC_SIGNALS = [
    "who is ms dhoni", "who is virat", "cricket", "football", "soccer", "basketball",
    "recipe", "cooking", "movie", "film", "song", "music", "weather", "stock price",
    "bitcoin", "crypto", "lottery", "astrology", "horoscope", "joke", "riddle",
    "translate", "spell check", "capital of", "population of", "distance between",
    "who won", "world cup", "game score",
]


def _is_career_topic(msg: str) -> bool:
    """Return True if the message is likely career/resume/skills related."""
    career_signals = [
        "resume", "cv", "skill", "job", "internship", "career", "interview",
        "linkedin", "ats", "cover letter", "experience", "education", "project",
        "certification", "roadmap", "gap", "salary", "hire", "apply", "offer",
        "portfolio", "github", "leetcode", "technical", "hr", "behavioral",
        "my name", "my email", "who am i", "my profile", "my strength",
        "python", "javascript", "react", "sql", "data science", "machine learning",
        "frontend", "backend", "developer", "engineer", "analyst", "manager",
    ]
    return any(w in msg for w in career_signals)


def _is_nav_topic(msg: str) -> bool:
    """Return True if the message is about CareerNova navigation/features."""
    nav_signals = [
        "careernova", "profile", "dashboard", "upload", "download", "builder",
        "matching", "internship", "job match", "skill gap", "interview prep",
        "how to", "where", "navigate", "find", "open", "go to", "page",
        "button", "feature", "login", "register", "sign", "account", "setting",
        "mentor", "chatbot", "floating", "sidebar", "menu", "pdf", "docx",
    ]
    return any(w in msg for w in nav_signals)


def _keyword_fallback_career(user_msg: str, ctx: dict) -> str:
    """Career mentor keyword fallback when Gemini is unavailable."""
    msg = user_msg.lower().strip()
    name = ctx["name"].split()[0] if ctx["name"] else "there"
    skills = ctx["skills"]
    projects = ctx["projects"]
    experience = ctx["experience"]
    education = ctx["education"]

    # Check if off-topic
    if any(sig in msg for sig in _OFF_TOPIC_SIGNALS):
        return _CAREER_DEFLECT

    # Personal questions
    if any(w in msg for w in ["my name", "who am i", "what is my name"]):
        return f"Your name is **{ctx['name']}**. 😊"
    if any(w in msg for w in ["my email", "my account"]):
        return f"Your registered email is **{ctx['email']}**."
    if any(w in msg for w in ["my skill", "skills i have", "what skill"]):
        if not skills:
            return "You haven't added any skills yet. Upload your resume on the **Profile page** to auto-extract them!"
        return "**Your skills:**\n\n" + "\n".join(f"• {s}" for s in skills[:20])
    if any(w in msg for w in ["my project", "what project"]):
        if not projects:
            return "No projects found in your profile yet. Add them on the **Profile page**!"
        lines = [f"• **{p.get('name','Project')}** — {p.get('description','')[:80]}"
                 for p in projects[:5] if isinstance(p, dict)]
        return "**Your Projects:**\n\n" + "\n".join(lines)
    if any(w in msg for w in ["my experience", "where have i worked"]):
        if not experience:
            return "No work experience found in your profile yet."
        lines = [f"• **{e.get('title','')}** at {e.get('company','')} ({e.get('start','')}–{e.get('end','Present')})"
                 for e in experience[:5] if isinstance(e, dict)]
        return "**Your Work Experience:**\n\n" + "\n".join(lines)
    if any(w in msg for w in ["my education", "my degree", "where did i study"]):
        if not education:
            return "No education records found in your profile yet."
        lines = [f"• **{e.get('degree','')}** in {e.get('field','')} from {e.get('institution','')} ({e.get('end','')})"
                 for e in education[:3] if isinstance(e, dict)]
        return "**Your Education:**\n\n" + "\n".join(lines)

    # Career-specific topics
    if any(w in msg for w in ["resume", "cv", "ats"]):
        tips = ["• Use strong action verbs: built, designed, optimised, led", "• Quantify achievements: 'Reduced load time by 40%'", "• Keep to 1 page for <3 years experience", "• Add GitHub/LinkedIn URLs", "• Mirror keywords from the job description (ATS)"]
        if not skills:
            tips.insert(0, "• Add a dedicated **Technical Skills** section")
        return f"📄 **Resume Tips for {name}:**\n\n" + "\n".join(tips[:5]) + "\n\nVisit the **Resume & CV Builder** page to generate a formatted CV!"

    if any(w in msg for w in ["skill", "learn", "gap", "roadmap", "missing"]):
        if not skills:
            return ("📚 **Skill Gap Analysis**\n\nUpload your resume on the **Profile page** to get a personalised skill gap analysis!\n\n"
                    "**Common paths:**\n• Web Dev: HTML → CSS → JavaScript → React\n• Backend: Python → FastAPI → PostgreSQL → Docker\n• Data: Python → pandas → scikit-learn → TensorFlow")
        return (f"📚 **Your Skills ({len(skills)}):** {', '.join(skills[:8])}\n\n"
                "Visit **Skill Gap Analysis** (/dashboard/skills) for a detailed comparison against your target role!")

    if any(w in msg for w in ["interview", "prepare", "question", "mock"]):
        return (f"🎤 **Interview Prep for {name}**\n\n"
                "• Practice DSA on LeetCode (2–3 problems daily)\n• Use STAR method for behavioral questions\n"
                "• Prepare 5–7 stories covering leadership, failure, achievement\n"
                "• Visit **Interview Preparation** (/dashboard/interview) for personalized questions from your resume!")

    if any(w in msg for w in ["internship", "job", "apply", "opportunity", "hiring"]):
        return (f"💼 **Job & Internship Tips for {name}**\n\n"
                "• Visit **Internship Matching** and **Job Matching** pages for real match scores\n"
                "• Upload your resume for instant matches based on actual skills\n"
                "• Focus on roles where you match **60%+** of required skills\n"
                "• Platforms: LinkedIn, Naukri, Internshala, AngelList")

    if any(w in msg for w in ["hi", "hello", "hey"]):
        return (f"Hi {name}! 👋 I'm your CareerNova AI Mentor.\n\n"
                f"You have **{len(skills)} skills** in your profile. "
                "Ask me about your resume, skill gaps, interview prep, jobs or internships!\n\n"
                "⚠️ Add `GEMINI_API_KEY` to `backend/.env` for full AI responses.")

    # Fallback for career topics without Gemini
    if _is_career_topic(msg):
        return (f"I'd love to help with that, {name}! 🚀\n\n"
                "⚠️ **Full AI mode not active.** Add your Gemini API key to `backend/.env` for detailed answers.\n\n"
                f"You have **{len(skills)} skills** in your profile. Try the quick prompts for resume tips, skill gap analysis or interview prep!")

    # Off-topic
    return _CAREER_DEFLECT


def _keyword_fallback_nav(user_msg: str, ctx: dict) -> str:
    """CareerNova navigator keyword fallback when Gemini is unavailable."""
    msg = user_msg.lower().strip()
    name = ctx["name"].split()[0] if ctx["name"] else "there"
    skills = ctx["skills"]

    # Check if off-topic
    if any(sig in msg for sig in _OFF_TOPIC_SIGNALS) and not _is_nav_topic(msg) and not _is_career_topic(msg):
        return _NAV_DEFLECT

    # Personal questions
    if any(w in msg for w in ["my name", "who am i", "what is my name"]):
        return f"Your name is **{ctx['name']}**. 😊"
    if any(w in msg for w in ["my skill", "skills i have"]):
        if not skills:
            return "You haven't added any skills yet. Go to **My Profile** → upload your resume to auto-extract them!"
        return "**Your skills:**\n\n" + "\n".join(f"• {s}" for s in skills[:15])

    # Feature navigation
    if any(w in msg for w in ["profile", "edit profile", "update profile"]):
        return ("**My Profile** (/profile)\n\n• Edit your personal info, skills, education, work experience and projects\n• Upload a resume (PDF/DOCX) to auto-fill all fields\n• Changes save immediately and update all matching modules")

    if any(w in msg for w in ["resume builder", "cv builder", "build cv", "build resume", "download cv", "download resume"]):
        return ("**Resume & CV Builder** (/dashboard/cv-builder)\n\n1. Go to **Resume & CV Builder** in the sidebar\n2. Select a **Target Role** (e.g. Software Engineer)\n3. Toggle which sections to include\n4. Click **Preview CV Text** to see the formatted output\n5. Click **Download PDF** or **Download DOCX**\n\n*Tip: Complete your profile first for the best results!*")

    if any(w in msg for w in ["internship", "internship match"]):
        return ("**Internship Matching** (/dashboard/internships)\n\n• Upload your resume OR use your saved profile skills\n• See matching internships with **match %**, matched skills and missing skills\n• Higher match % = better fit for the role\n• Go to **My Profile** to add more skills and improve your scores")

    if any(w in msg for w in ["job match", "job matching", "find job"]):
        return ("**Job Matching** (/dashboard/jobs)\n\n• Works the same as Internship Matching but for full-time/part-time jobs\n• Upload a resume or use profile skills\n• See match %, matched skills and missing skills for each job listing")

    if any(w in msg for w in ["skill gap", "skill analysis", "missing skill"]):
        return ("**Skill Gap Analysis** (/dashboard/skills)\n\n1. Go to **Skill Gap Analysis** in the sidebar\n2. Select a **target role** (e.g. Data Scientist)\n3. See your matched skills ✅ and missing skills ❌\n4. Get a personalized **learning roadmap** for the missing skills\n\n*Upload your resume on the Profile page first for best results!*")

    if any(w in msg for w in ["interview", "interview prep", "mock interview"]):
        return ("**Interview Preparation** (/dashboard/interview)\n\n• Upload a resume → get **role recommendations** based on your skills\n• Select a role → get **technical + HR + project-based questions**\n• Click **Prep Plan** for a 7- or 15-day study plan\n• Try **Mock Q&A** to practice answering and get AI feedback\n• Use **Doc Q&A** to upload any document and ask questions about it")

    if any(w in msg for w in ["upload resume", "how to upload", "upload my resume"]):
        return ("**How to upload your resume:**\n\n1. Go to **My Profile** (/profile)\n2. Scroll to the **Resume Upload** section\n3. Click **Upload Resume** and select a PDF or DOCX file (max 10MB)\n4. The AI parser will auto-extract your name, skills, education and experience\n5. Review and edit the extracted data, then save\n\n*Your resume data is then used by all matching and analysis modules!*")

    if any(w in msg for w in ["how does", "how to use", "explain", "what is careernova", "what can", "features"]):
        return (f"Hi {name}! 👋 **CareerNova** is an AI-powered career platform.\n\n"
                "**Here's what you can do:**\n\n"
                "• 👤 **My Profile** — Add skills, education, experience, upload resume\n"
                "• 📄 **Resume & CV Builder** — Generate ATS-friendly CV, download PDF/DOCX\n"
                "• 🎓 **Internship Matching** — Find internships that match your skills\n"
                "• 💼 **Job Matching** — Find jobs that match your profile\n"
                "• 📊 **Skill Gap Analysis** — See missing skills + learning roadmap\n"
                "• 🎤 **Interview Prep** — Practice with AI-generated questions\n"
                "• 🤖 **AI Career Mentor** — Full-page career AI advisor\n\n"
                "Ask me about any of these features or how to get started!")

    if any(w in msg for w in ["hi", "hello", "hey"]):
        return (f"Hi {name}! 👋 I'm your CareerNova guide.\n\n"
                "Ask me how to use any feature — Profile, Resume Builder, Internship Matching, Job Matching, Skill Gap Analysis or Interview Prep!\n\n"
                "⚠️ Add `GEMINI_API_KEY` to `backend/.env` for full AI responses.")

    # Career topic in nav bot
    if _is_career_topic(msg) or _is_nav_topic(msg):
        return (f"I can help with that, {name}! 🚀\n\n"
                "⚠️ **Full AI mode not active.** Add your Gemini API key to `backend/.env`.\n\n"
                "In the meantime, try asking about a specific CareerNova feature like **Resume Builder**, **Internship Matching** or **Skill Gap Analysis**!")

    return _NAV_DEFLECT


# ── Core reply generators ─────────────────────────────────────────────────────
def _generate_mentor_reply(user_msg: str, history: list, ctx: dict, resume_text: str = "") -> str:
    """Generate a career-domain-restricted reply for the AI Mentor."""
    client = _get_gemini_client()
    if client:
        try:
            system_prompt = _build_mentor_prompt(ctx, resume_text)
            return _call_gemini(client, system_prompt, history, user_msg)
        except Exception as e:
            # Fall back to keyword mode with error note
            return _keyword_fallback_career(user_msg, ctx) + f"\n\n*(AI engine issue: {str(e)[:80]})*"
    return _keyword_fallback_career(user_msg, ctx)


def _generate_nav_reply(user_msg: str, history: list, ctx: dict) -> str:
    """Generate a CareerNova-navigation-domain-restricted reply for the floating chatbot."""
    client = _get_gemini_client()
    if client:
        try:
            system_prompt = _build_nav_prompt(ctx)
            return _call_gemini(client, system_prompt, history, user_msg)
        except Exception as e:
            return _keyword_fallback_nav(user_msg, ctx) + f"\n\n*(AI engine issue: {str(e)[:80]})*"
    return _keyword_fallback_nav(user_msg, ctx)


# ── Endpoints ─────────────────────────────────────────────────────────────────
@router.post("/chat", response_model=ChatResponse)
def chat(
    req: ChatRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    AI Career Mentor endpoint (AI Mentor page).
    Domain: resumes, skills, internships, jobs, career, interview prep.
    Deflects off-topic questions.
    """
    ctx = _get_user_context(current_user, db)
    now = datetime.datetime.utcnow().isoformat() + "Z"

    history = list(req.history or [])
    history.append(ChatMessage(role="user", content=req.message, timestamp=now))

    reply = _generate_mentor_reply(req.message, history, ctx)

    history.append(ChatMessage(role="assistant", content=reply, timestamp=now))
    return ChatResponse(reply=reply, history=history)


@router.post("/chat-nav", response_model=ChatResponse)
def chat_nav(
    req: ChatRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    CareerNova Navigator endpoint (floating chatbot).
    Domain: CareerNova features, navigation, troubleshooting + career/resume topics.
    Deflects questions unrelated to the platform or career.
    """
    ctx = _get_user_context(current_user, db)
    now = datetime.datetime.utcnow().isoformat() + "Z"

    history = list(req.history or [])
    history.append(ChatMessage(role="user", content=req.message, timestamp=now))

    reply = _generate_nav_reply(req.message, history, ctx)

    history.append(ChatMessage(role="assistant", content=reply, timestamp=now))
    return ChatResponse(reply=reply, history=history)


@router.post("/chat-with-resume")
async def chat_with_resume(
    message: str = Form(...),
    history_json: str = Form(default="[]"),
    file: Optional[UploadFile] = File(default=None),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    AI Mentor endpoint with resume file upload.
    Parses the resume, enriches the user context, and generates a career-domain reply.
    """
    from parsers.text_extractor import extract_text
    from parsers.hybrid_parser import parse_with_hybrid

    ctx = _get_user_context(current_user, db)
    resume_text = ""
    parsed_data = {}

    if file and file.filename:
        fname = file.filename
        if not (fname.lower().endswith(".pdf") or fname.lower().endswith(".docx")):
            raise HTTPException(400, "Only PDF and DOCX files are supported")
        contents = await file.read()
        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(413, "File too large (max 10MB)")
        try:
            resume_text = extract_text(contents, fname)
            parsed_data = parse_with_hybrid(resume_text)
            extracted_skills = (parsed_data.get("technical_skills", []) +
                                parsed_data.get("soft_skills", []))
            if extracted_skills:
                ctx["skills"] = extracted_skills
            if parsed_data.get("education"):
                ctx["education"] = parsed_data["education"]
            if parsed_data.get("work_experience"):
                ctx["experience"] = parsed_data["work_experience"]
            if parsed_data.get("projects"):
                ctx["projects"] = parsed_data["projects"]
            if parsed_data.get("name"):
                ctx["name"] = parsed_data["name"]
            ctx["has_resume"] = True
        except Exception as e:
            raise HTTPException(422, f"Failed to parse resume: {e}")

    try:
        raw_history = json.loads(history_json)
        history = [ChatMessage(**m) for m in raw_history]
    except Exception:
        history = []

    now = datetime.datetime.utcnow().isoformat() + "Z"
    history.append(ChatMessage(role="user", content=message, timestamp=now))

    reply = _generate_mentor_reply(message, history, ctx, resume_text=resume_text)

    history.append(ChatMessage(role="assistant", content=reply, timestamp=now))
    return {
        "reply": reply,
        "history": [m.dict() for m in history],
        "parsed_profile": {
            "name": ctx.get("name"),
            "skills": ctx.get("skills", [])[:20],
            "skill_count": len(ctx.get("skills", [])),
            "education_count": len(ctx.get("education", [])),
            "experience_count": len(ctx.get("experience", [])),
            "project_count": len(ctx.get("projects", [])),
        } if parsed_data else None,
        "file_name": file.filename if file and file.filename else None,
    }


@router.get("/context")
def get_mentor_context(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Return the user context summary (used by both assistants)."""
    ctx = _get_user_context(current_user, db)
    has_gemini = _get_gemini_client() is not None
    return {
        "name": ctx["name"],
        "skill_count": len(ctx["skills"]),
        "has_resume": ctx["has_resume"],
        "has_experience": bool(ctx["experience"]),
        "has_projects": bool(ctx["projects"]),
        "education_count": len(ctx["education"]),
        "ai_enabled": has_gemini,
        "top_skills": ctx["skills"][:8],
    }
