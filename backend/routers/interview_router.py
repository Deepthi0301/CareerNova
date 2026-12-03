"""
interview_router.py – AI Interview Preparation Agent.
Generates personalised interview questions, preparation plans, and Q&A
based on the authenticated user's real resume and profile data.
No hardcoded fake data.

Enhanced with Gemini-powered endpoints:
  POST /api/interview/ai-prep-chat   – personalized interview coaching chat
  POST /api/interview/ai-questions   – LLM-generated questions from resume + role
  POST /api/interview/ai-doc-qa      – LLM-powered document Q&A
  POST /api/interview/important-topics – Key topics & learning path for a role
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import datetime, json, random, os, time
import models, auth
from database import get_db

router = APIRouter(prefix="/api/interview", tags=["Interview Prep"])


# ── Pydantic schemas ─────────────────────────────────────────────────────────
class RoleRecommendRequest(BaseModel):
    pass   # just uses auth user's profile


class PrepPlanRequest(BaseModel):
    role: str            # e.g. "Frontend Developer"
    days: int = 7        # 7 or 15 day plan
    focus_areas: Optional[List[str]] = []


class QuestionRequest(BaseModel):
    role: str
    question_type: str = "all"   # technical | hr | project | coding | all
    count: int = 10


class AnswerFeedbackRequest(BaseModel):
    question: str
    user_answer: str
    correct_answer: Optional[str] = None
    role: str


class DocQARequest(BaseModel):
    question: str
    document_text: str
    history: Optional[List[Dict[str, str]]] = []


# ── New AI-enhanced Pydantic schemas ──────────────────────────────────────────
class AIPrepChatRequest(BaseModel):
    message: str
    role: str
    history: Optional[List[Dict[str, str]]] = []
    resume_skills: Optional[List[str]] = []
    resume_projects: Optional[List[str]] = []
    resume_experience: Optional[List[str]] = []


class AIQuestionsRequest(BaseModel):
    role: str
    skills: Optional[List[str]] = []
    projects: Optional[List[Any]] = []
    experience: Optional[List[Any]] = []
    question_type: str = "all"   # technical|hr|project|all
    count: int = 10


class ImportantTopicsRequest(BaseModel):
    role: str
    candidate_skills: Optional[List[str]] = []
    missing_skills: Optional[List[str]] = []


# ── Gemini client helpers (same pattern as mentor_router.py) ─────────────────
_GEMINI_MODEL = "gemini-3.5-flash-lite"
_iv_gemini_client = None
_iv_gemini_client_key: str = ""


def _iv_load_api_key() -> str:
    """Read GEMINI_API_KEY from environment or backend/.env file."""
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
    if api_key:
        return api_key
    env_path = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", ".env"))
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


def _iv_get_gemini_client():
    """Return singleton google-genai Client, or None if key unavailable."""
    global _iv_gemini_client, _iv_gemini_client_key
    api_key = _iv_load_api_key()
    if not api_key:
        return None
    if _iv_gemini_client is not None and _iv_gemini_client_key == api_key:
        return _iv_gemini_client
    try:
        from google import genai
        _iv_gemini_client = genai.Client(api_key=api_key)
        _iv_gemini_client_key = api_key
        return _iv_gemini_client
    except Exception:
        _iv_gemini_client = None
        return None


def _iv_call_gemini(client, prompt: str, max_tokens: int = 1200) -> str:
    """Call Gemini with a single prompt. Retries up to 3 times on 503."""
    from google.genai import types
    config = types.GenerateContentConfig(
        temperature=0.7,
        max_output_tokens=max_tokens,
        top_p=0.9,
    )
    _503_waits = [2, 4, 8]
    last_error = None
    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=_GEMINI_MODEL,
                contents=prompt,
                config=config,
            )
            return response.text.strip()
        except Exception as e:
            last_error = e
            err_str = str(e)
            if "503" in err_str or "UNAVAILABLE" in err_str:
                time.sleep(_503_waits[attempt])
                continue
            raise RuntimeError(f"Gemini error: {e}")
    raise RuntimeError(f"Gemini temporarily unavailable. Please try again. ({last_error})")


def _iv_call_gemini_with_history(client, system_prompt: str, history: list, user_msg: str, max_tokens: int = 1024) -> str:
    """Call Gemini with conversation history. Retries on 503."""
    from google.genai import types
    contents = []
    for m in history:
        role = m.get("role", "user")
        content = m.get("content", "")
        genai_role = "user" if role == "user" else "model"
        contents.append(types.Content(role=genai_role, parts=[types.Part(text=content)]))
    contents.append(types.Content(role="user", parts=[types.Part(text=user_msg)]))
    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.7,
        max_output_tokens=max_tokens,
        top_p=0.9,
    )
    _503_waits = [2, 4, 8]
    last_error = None
    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=_GEMINI_MODEL,
                contents=contents,
                config=config,
            )
            return response.text.strip()
        except Exception as e:
            last_error = e
            err_str = str(e)
            if "503" in err_str or "UNAVAILABLE" in err_str:
                time.sleep(_503_waits[attempt])
                continue
            raise RuntimeError(f"Gemini error: {e}")
    raise RuntimeError(f"Gemini temporarily unavailable. Please try again. ({last_error})")


# ── In-memory doc cache (hash → extracted text) ──────────────────────────────
_doc_cache: Dict[str, str] = {}


# ── Helpers ──────────────────────────────────────────────────────────────────
def _get_user_context(user: models.User, db: Session) -> dict:
    """Gather all resume/profile data for a user."""
    profile = db.query(models.UserProfile).filter(
        models.UserProfile.user_id == user.id
    ).first()

    parsed = db.query(models.ParsedResume).filter(
        models.ParsedResume.user_id == user.id
    ).order_by(models.ParsedResume.created_at.desc()).first()

    ctx = {
        "name": user.full_name or "Student",
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "certifications": [],
        "summary": "",
        "has_data": False,
    }

    if profile:
        ctx["skills"] = (profile.technical_skills or []) + (profile.soft_skills or [])
        ctx["education"] = profile.education or []
        ctx["experience"] = profile.work_experience or []
        ctx["projects"] = profile.projects or []
        ctx["certifications"] = profile.certifications or []
        ctx["summary"] = profile.professional_summary or ""
        ctx["has_data"] = bool(ctx["skills"] or ctx["projects"] or ctx["education"])

    if parsed and parsed.extracted_data:
        ext = parsed.extracted_data
        if not ctx["skills"]:
            ctx["skills"] = ext.get("technical_skills", []) + ext.get("soft_skills", [])
        if not ctx["education"]:
            ctx["education"] = ext.get("education", [])
        if not ctx["experience"]:
            ctx["experience"] = ext.get("work_experience", [])
        if not ctx["projects"]:
            ctx["projects"] = ext.get("projects", [])
        ctx["has_data"] = True

    return ctx


# ── Role recommendation logic ────────────────────────────────────────────────
ROLE_SKILL_MAP = {
    "Frontend Developer": ["javascript", "react", "html", "css", "typescript", "vue", "angular", "next.js", "tailwind"],
    "Backend Developer":  ["python", "java", "node.js", "fastapi", "django", "flask", "express", "rest api", "postgresql", "mysql"],
    "Full Stack Developer": ["javascript", "react", "node.js", "python", "sql", "git", "rest api", "html", "css"],
    "Data Scientist":     ["python", "pandas", "numpy", "scikit-learn", "machine learning", "sql", "statistics", "matplotlib", "tensorflow"],
    "ML Engineer":        ["python", "pytorch", "tensorflow", "deep learning", "nlp", "computer vision", "numpy", "mlflow"],
    "DevOps Engineer":    ["docker", "kubernetes", "aws", "linux", "ci/cd", "bash", "terraform", "ansible", "jenkins"],
    "Android Developer":  ["kotlin", "java", "android", "jetpack compose", "room", "retrofit", "xml"],
    "iOS Developer":      ["swift", "ios", "xcode", "swiftui", "uikit", "core data"],
    "Data Analyst":       ["python", "sql", "excel", "power bi", "tableau", "pandas", "statistics"],
    "Cloud Engineer":     ["aws", "azure", "gcp", "cloud", "terraform", "kubernetes", "docker", "networking"],
    "Software Engineer":  ["python", "java", "c++", "data structures", "algorithms", "git", "system design", "sql"],
}

ROLE_QUESTIONS = {
    "Frontend Developer": {
        "technical": [
            {"q": "Explain the Virtual DOM and how React uses it.", "a": "The Virtual DOM is a lightweight in-memory representation of the real DOM. React uses it to batch updates: when state changes, React creates a new VDOM, diffs it against the previous VDOM (reconciliation), and applies only the minimal set of real DOM changes. This avoids expensive full re-renders.", "difficulty": "medium"},
            {"q": "What is the difference between useMemo and useCallback?", "a": "useMemo memoizes a computed value and returns it, recalculating only when dependencies change. useCallback memoizes a function reference itself, preventing unnecessary re-creation of callback functions on re-renders. Use useMemo for expensive computations, useCallback for stable function references passed to child components.", "difficulty": "medium"},
            {"q": "Explain CSS specificity and how it is calculated.", "a": "Specificity determines which CSS rule applies. It is calculated as: inline styles (1,0,0,0) > IDs (0,1,0,0) > classes/attributes/pseudo-classes (0,0,1,0) > elements/pseudo-elements (0,0,0,1). Higher specificity wins; equal specificity uses the last rule.", "difficulty": "easy"},
            {"q": "What is code splitting in React and how do you implement it?", "a": "Code splitting allows breaking the bundle into smaller chunks loaded on demand. In React, use React.lazy() with Suspense: const Component = React.lazy(() => import('./Component')). This reduces initial bundle size and improves load performance.", "difficulty": "medium"},
            {"q": "How does the browser render a webpage? Describe the critical rendering path.", "a": "1) Parse HTML → build DOM tree 2) Parse CSS → build CSSOM 3) Combine DOM + CSSOM → Render tree 4) Layout (calculate positions/sizes) 5) Paint (fill pixels) 6) Composite layers. Blocking JS and CSS delay rendering; use async/defer and critical CSS to optimise.", "difficulty": "hard"},
            {"q": "What are React hooks rules and why do they exist?", "a": "Rules: 1) Only call hooks at the top level (not inside loops, conditions, or nested functions) 2) Only call hooks from React function components or custom hooks. These rules exist because React relies on the order of hook calls to associate state correctly between renders.", "difficulty": "easy"},
        ],
        "hr": [
            {"q": "Tell me about yourself.", "a": "Structure: 1) Current status (education/role) 2) Key skills and what you've built 3) Why you're interested in this position. Keep to 90 seconds and end with what excites you about this role.", "difficulty": "easy"},
            {"q": "Why do you want to work in frontend development?", "a": "Mention: love for visual problem-solving, immediate user feedback loop, passion for performance and accessibility, and specific projects where you built UIs that users appreciated.", "difficulty": "easy"},
            {"q": "Describe a challenging frontend bug you fixed.", "a": "Use STAR: Situation (what was broken), Task (impact on users), Action (how you debugged - devtools, profiling, isolation), Result (what you fixed and what you learned). Be specific about the bug and your debugging methodology.", "difficulty": "medium"},
        ],
        "coding": [
            {"q": "Implement a debounce function in JavaScript.", "a": "function debounce(fn, delay) {\n  let timer;\n  return function(...args) {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn.apply(this, args), delay);\n  };\n}\n// Use: const debouncedSearch = debounce(search, 300);", "difficulty": "medium"},
            {"q": "Build a simple counter component in React with increment, decrement and reset.", "a": "function Counter() {\n  const [count, setCount] = useState(0);\n  return (\n    <div>\n      <button onClick={() => setCount(c => c - 1)}>-</button>\n      <span>{count}</span>\n      <button onClick={() => setCount(c => c + 1)}>+</button>\n      <button onClick={() => setCount(0)}>Reset</button>\n    </div>\n  );\n}", "difficulty": "easy"},
        ],
    },
    "Backend Developer": {
        "technical": [
            {"q": "Explain the difference between SQL and NoSQL databases. When would you choose each?", "a": "SQL: relational, schema-based, ACID transactions, good for structured data with complex queries (e.g. PostgreSQL). NoSQL: schema-less, horizontal scaling, flexible data models (MongoDB for documents, Redis for caching, Cassandra for time-series). Choose SQL for financial/transactional data; NoSQL for high-volume, flexible, or unstructured data.", "difficulty": "medium"},
            {"q": "What is REST API design? Explain key principles.", "a": "REST principles: 1) Stateless — each request contains all needed info 2) Client-server separation 3) Uniform interface — consistent URIs, HTTP methods 4) Cacheable responses 5) Layered system. HTTP verbs: GET (read), POST (create), PUT/PATCH (update), DELETE (remove). Use meaningful URIs: /api/users/{id}/posts.", "difficulty": "easy"},
            {"q": "How do you handle database transactions and ensure ACID properties?", "a": "ACID: Atomicity (all-or-nothing), Consistency (valid state before/after), Isolation (concurrent transactions don't interfere), Durability (committed data persists). In SQLAlchemy: use db.begin_nested() or session.commit()/rollback(). Always wrap multi-step operations in transactions.", "difficulty": "hard"},
            {"q": "Explain authentication vs authorisation and common implementation approaches.", "a": "Authentication: verifying who the user is (JWT, sessions, OAuth). Authorisation: what they can do (RBAC, permissions, scopes). JWT flow: login → server signs token with secret → client stores → sends in Authorization header → server verifies signature. Never store sensitive data in JWT payload.", "difficulty": "medium"},
            {"q": "What is database indexing and when should you use it?", "a": "An index is a data structure (B-tree typically) that speeds up data retrieval at the cost of write performance and storage. Create indexes on: columns used in WHERE/JOIN/ORDER BY clauses, foreign keys, columns with high cardinality. Avoid indexing columns with low cardinality or that are rarely queried.", "difficulty": "medium"},
        ],
        "hr": [
            {"q": "Tell me about a scalability challenge you solved.", "a": "Use STAR. Mention: identifying the bottleneck (DB, network, compute), the solution (caching, horizontal scaling, query optimisation, async processing), and measurable outcome (latency reduced by X%, throughput increased by Y%).", "difficulty": "hard"},
            {"q": "How do you handle breaking changes to an API used by other teams?", "a": "Versioned APIs (/api/v2/), deprecation notices, maintaining backward compatibility for a transition period, communicating changes early with documentation, using API changelogs and semantic versioning.", "difficulty": "medium"},
        ],
        "coding": [
            {"q": "Write a Python function to check if a string is a palindrome.", "a": "def is_palindrome(s: str) -> bool:\n    s = s.lower().replace(' ', '')\n    return s == s[::-1]\n\n# Or without slicing:\ndef is_palindrome(s):\n    s = [c for c in s.lower() if c.isalnum()]\n    return s == s[::-1]", "difficulty": "easy"},
            {"q": "Implement a simple rate limiter using a sliding window in Python.", "a": "from collections import deque\nimport time\n\nclass RateLimiter:\n    def __init__(self, max_calls, period):\n        self.max_calls = max_calls\n        self.period = period\n        self.calls = deque()\n\n    def is_allowed(self):\n        now = time.time()\n        while self.calls and self.calls[0] < now - self.period:\n            self.calls.popleft()\n        if len(self.calls) < self.max_calls:\n            self.calls.append(now)\n            return True\n        return False", "difficulty": "hard"},
        ],
    },
    "Data Scientist": {
        "technical": [
            {"q": "Explain bias-variance tradeoff.", "a": "Bias: error from wrong assumptions → underfitting. Variance: sensitivity to training data fluctuations → overfitting. High bias + low variance: simple model. Low bias + high variance: complex model. Goal: balance via cross-validation, regularisation (L1/L2), ensemble methods.", "difficulty": "medium"},
            {"q": "What is cross-validation and why is it used?", "a": "Cross-validation (CV) evaluates model generalisation by partitioning data into k folds, training on k-1 folds and validating on the remaining fold, rotating k times. Averages performance metrics across folds. Prevents overfitting to a single train/test split and gives more reliable performance estimates.", "difficulty": "easy"},
            {"q": "Explain precision, recall and F1 score. When would you optimise each?", "a": "Precision = TP/(TP+FP): correct positive predictions. Recall = TP/(TP+FN): coverage of actual positives. F1 = 2*P*R/(P+R): harmonic mean. Optimise recall when false negatives are costly (cancer detection). Optimise precision when false positives are costly (spam filter). F1 when you need balance.", "difficulty": "medium"},
            {"q": "What is regularisation and what are L1 vs L2?", "a": "Regularisation adds a penalty term to the loss function to reduce overfitting. L1 (Lasso): penalty = λ|w| — drives some weights to exactly 0, producing sparse models useful for feature selection. L2 (Ridge): penalty = λw² — shrinks all weights toward 0 but rarely to exactly 0, better when all features contribute.", "difficulty": "medium"},
        ],
        "hr": [
            {"q": "Describe a data project where your analysis led to a business decision.", "a": "STAR format. Mention: data sources, cleaning steps, model/analysis chosen, insights found, how you communicated to stakeholders, and business outcome (revenue impact, cost savings, efficiency gain).", "difficulty": "medium"},
        ],
        "coding": [
            {"q": "Find the top-N most frequent elements in a list using Python.", "a": "from collections import Counter\n\ndef top_n(lst, n):\n    return Counter(lst).most_common(n)\n\n# Example: top_n([1,1,2,3,2,1,4], 2) → [(1, 3), (2, 2)]", "difficulty": "easy"},
        ],
    },
    "Software Engineer": {
        "technical": [
            {"q": "Explain time and space complexity. Give examples.", "a": "Time complexity measures how runtime grows with input size. O(1): constant (hash lookup), O(log n): binary search, O(n): linear scan, O(n log n): merge sort, O(n²): bubble sort. Space complexity measures memory usage similarly. Always state both when analysing algorithms.", "difficulty": "easy"},
            {"q": "What is the difference between a process and a thread?", "a": "A process is an independent program with its own memory space. Threads are lightweight units within a process sharing the same memory. Processes are isolated (IPC needed to communicate); threads share heap but have separate stacks. Context switching between threads is cheaper. Use threads for I/O-bound, processes for CPU-bound tasks.", "difficulty": "medium"},
            {"q": "Explain SOLID principles.", "a": "S: Single Responsibility — one reason to change. O: Open/Closed — open for extension, closed for modification. L: Liskov Substitution — subclasses replaceable for base. I: Interface Segregation — specific interfaces over general. D: Dependency Inversion — depend on abstractions, not concretions. These improve maintainability and testability.", "difficulty": "medium"},
            {"q": "What is a deadlock and how do you prevent it?", "a": "Deadlock: two or more threads each waiting for a resource held by the other. Four conditions: mutual exclusion, hold and wait, no preemption, circular wait. Prevention: lock ordering (always acquire in same order), timeout with retry, tryLock(), or avoid nested locks where possible.", "difficulty": "hard"},
        ],
        "hr": [
            {"q": "Tell me about yourself.", "a": "Brief background → key projects → technical strengths → why this company. Keep to 90 seconds.", "difficulty": "easy"},
            {"q": "How do you handle tight deadlines and competing priorities?", "a": "Mention: triaging by impact/effort, communicating proactively with stakeholders, breaking work into deliverable chunks, and knowing when to escalate blockers.", "difficulty": "medium"},
        ],
        "coding": [
            {"q": "Implement binary search.", "a": "def binary_search(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1", "difficulty": "easy"},
            {"q": "Reverse a linked list.", "a": "class Node:\n    def __init__(self, val, next=None):\n        self.val = val\n        self.next = next\n\ndef reverse(head):\n    prev, curr = None, head\n    while curr:\n        nxt = curr.next\n        curr.next = prev\n        prev = curr\n        curr = nxt\n    return prev", "difficulty": "medium"},
        ],
    },
}

# Default fallback questions used when role not in ROLE_QUESTIONS
DEFAULT_QUESTIONS = {
    "technical": [
        {"q": "Explain a core concept from your strongest skill.", "a": "Describe the fundamentals, use cases, and a real example from your project experience.", "difficulty": "medium"},
        {"q": "How do you approach debugging a complex issue?", "a": "1) Reproduce reliably 2) Isolate scope 3) Form hypothesis 4) Test hypothesis 5) Fix and verify 6) Write regression test. Use logs, debuggers, and binary elimination.", "difficulty": "easy"},
    ],
    "hr": [
        {"q": "Tell me about yourself.", "a": "Education → key projects → skills → why this role. 60-90 seconds.", "difficulty": "easy"},
        {"q": "What is your greatest professional strength?", "a": "Pick one genuine strength, give a concrete example, and tie it to how it will benefit the team.", "difficulty": "easy"},
        {"q": "Where do you see yourself in 5 years?", "a": "Show ambition aligned with the company's growth. Mention skills you plan to develop and leadership/impact you aspire to.", "difficulty": "easy"},
        {"q": "How do you handle failure or mistakes?", "a": "STAR: acknowledge the mistake, describe what you learned, explain process changes you made to prevent recurrence.", "difficulty": "medium"},
        {"q": "Why do you want to join our company?", "a": "Research the company: products, culture, tech stack, recent news. Tie their mission to your goals. Be specific — not generic.", "difficulty": "easy"},
    ],
    "coding": [
        {"q": "Find the two numbers in an array that sum to a target.", "a": "def two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        diff = target - n\n        if diff in seen:\n            return [seen[diff], i]\n        seen[n] = i\n    return []  # O(n) time, O(n) space", "difficulty": "easy"},
        {"q": "Check if two strings are anagrams.", "a": "from collections import Counter\ndef is_anagram(s, t):\n    return Counter(s) == Counter(t)  # O(n)", "difficulty": "easy"},
    ],
}


def _get_questions_for_role(role: str) -> dict:
    """Return question bank for a role, falling back to defaults."""
    # Try exact match
    if role in ROLE_QUESTIONS:
        return ROLE_QUESTIONS[role]
    # Try partial match
    role_lower = role.lower()
    for key in ROLE_QUESTIONS:
        if any(w in role_lower for w in key.lower().split()):
            return ROLE_QUESTIONS[key]
    return DEFAULT_QUESTIONS


def _recommend_roles(ctx: dict) -> List[dict]:
    """Recommend roles based on user's skills."""
    if not ctx["skills"]:
        return []

    skill_set = {s.lower().strip() for s in ctx["skills"]}
    recommendations = []

    for role, role_skills in ROLE_SKILL_MAP.items():
        matched = [s for s in role_skills if any(s in sk or sk in s for sk in skill_set)]
        score = int(len(matched) / len(role_skills) * 100)
        if score >= 15:  # At least some match
            recommendations.append({
                "role": role,
                "match_score": score,
                "matched_skills": matched,
                "missing_skills": [s for s in role_skills if s not in matched][:5],
                "why": _explain_role_match(role, matched, ctx),
            })

    recommendations.sort(key=lambda x: x["match_score"], reverse=True)
    return recommendations[:6]


def _explain_role_match(role: str, matched: list, ctx: dict) -> str:
    """Generate a brief explanation for why this role matches."""
    skill_str = ", ".join(matched[:4]) if matched else "general skills"
    proj_count = len(ctx.get("projects", []))
    proj_note = f" Your {proj_count} project(s) demonstrate hands-on experience." if proj_count else ""
    return f"Your skills in {skill_str} align well with {role} requirements.{proj_note}"


def _build_prep_plan(role: str, days: int, ctx: dict) -> dict:
    """Build a personalised preparation plan."""
    questions = _get_questions_for_role(role)
    all_q = []
    for qtype, qlist in questions.items():
        for q in qlist:
            q_copy = dict(q)
            q_copy["type"] = qtype
            all_q.append(q_copy)

    skill_set = {s.lower() for s in ctx["skills"]}
    role_skills = ROLE_SKILL_MAP.get(role, [])
    missing = [s for s in role_skills if not any(s in sk or sk in s for sk in skill_set)]

    if days == 7:
        plan = [
            {"day": 1, "focus": "Resume & Profile", "tasks": [
                "Review your resume for the target role",
                "Update skills section to match job description keywords",
                "Prepare 2-minute 'tell me about yourself' answer",
            ]},
            {"day": 2, "focus": "Technical Foundations", "tasks": [
                f"Review core concepts for {role}",
                "Solve 3 easy DSA problems on LeetCode",
                "Review your strongest project's architecture",
            ]},
            {"day": 3, "focus": "Technical Deep Dive", "tasks": [
                "Solve 2 medium DSA problems",
                f"Study: {', '.join(missing[:3]) if missing else 'advanced topics for your role'}",
                "Build/review a small relevant project",
            ]},
            {"day": 4, "focus": "HR & Behavioural", "tasks": [
                "Prepare STAR stories for top 5 behavioural questions",
                "Research the target company's products and culture",
                "Practice 'why this company' and 'why this role' answers",
            ]},
            {"day": 5, "focus": "Project Walkthroughs", "tasks": [
                f"Deep-dive walkthrough of your top {min(2, len(ctx['projects']))} projects" if ctx['projects'] else "Build a mini project to showcase",
                "Prepare for architecture and design questions",
                "Practice explaining tech choices and trade-offs",
            ]},
            {"day": 6, "focus": "Mock Interview", "tasks": [
                "Timed coding practice (45 min session)",
                "Full mock interview with a friend or CareerNova AI",
                "Review and note weak areas",
            ]},
            {"day": 7, "focus": "Final Review", "tasks": [
                "Review all notes and weak areas",
                "Prepare questions to ask the interviewer",
                "Light practice — don't burn out the day before",
            ]},
        ]
    else:  # 15 days
        plan = [
            {"day": 1, "focus": "Foundation Setup", "tasks": ["Resume review", "Prep 'tell me about yourself'", "List target companies"]},
            {"day": 2, "focus": "DSA Basics", "tasks": ["Arrays & strings problems (5 easy)", "Review time/space complexity"]},
            {"day": 3, "focus": "Core Technical Concepts", "tasks": [f"Key concepts for {role}", "Review official docs/tutorials"]},
            {"day": 4, "focus": "DSA Intermediate", "tasks": ["Linked lists & stacks (3 problems)", "Pattern recognition"]},
            {"day": 5, "focus": "System Design Basics", "tasks": ["Design a URL shortener", "Understand scalability concepts"]},
            {"day": 6, "focus": "Missing Skills", "tasks": [f"Study: {', '.join(missing[:2]) if missing else 'advanced frameworks'}", "Complete a mini tutorial"]},
            {"day": 7, "focus": "Project Deep Dive", "tasks": ["Walkthrough all projects", "Prepare architecture diagrams"]},
            {"day": 8, "focus": "HR Preparation", "tasks": ["Prepare 7 STAR stories", "Company research"]},
            {"day": 9, "focus": "DSA Advanced", "tasks": ["Trees & graphs (3 problems)", "Dynamic programming intro"]},
            {"day": 10, "focus": "Role-Specific Deep Dive", "tasks": [f"Advanced {role} concepts", "Common patterns in interviews"]},
            {"day": 11, "focus": "Mock Interview #1", "tasks": ["Technical mock (45 min)", "Get feedback, review weak areas"]},
            {"day": 12, "focus": "Coding Practice", "tasks": ["5 mixed difficulty problems", "Review and optimise solutions"]},
            {"day": 13, "focus": "Behavioural Practice", "tasks": ["Record yourself answering HR questions", "Refine answers"]},
            {"day": 14, "focus": "Mock Interview #2", "tasks": ["Full interview simulation", "System design practice"]},
            {"day": 15, "focus": "Final Review", "tasks": ["Light review", "Prepare questions for interviewer", "Rest and confidence building"]},
        ]

    return {
        "role": role,
        "days": days,
        "plan": plan,
        "total_questions": len(all_q),
        "missing_skills_to_cover": missing[:5],
        "resources": [
            {"name": "LeetCode", "url": "https://leetcode.com", "purpose": "DSA & coding practice"},
            {"name": "NeetCode", "url": "https://neetcode.io", "purpose": "Structured DSA roadmap"},
            {"name": "System Design Primer", "url": "https://github.com/donnemartin/system-design-primer", "purpose": "System design"},
            {"name": "GeeksforGeeks", "url": "https://geeksforgeeks.org", "purpose": "Theory & interview questions"},
            {"name": "Glassdoor", "url": "https://glassdoor.com", "purpose": "Company-specific interview experiences"},
        ],
    }


def _generate_feedback(question: str, user_answer: str, correct_answer: str, role: str) -> dict:
    """Generate AI feedback on a user's answer."""
    q_lower = question.lower()
    ans_lower = user_answer.lower()

    # Score based on keyword overlap with correct answer
    correct_words = set(correct_answer.lower().split()) if correct_answer else set()
    answer_words = set(ans_lower.split())
    overlap = len(correct_words & answer_words)
    total_key = max(len(correct_words), 1)
    raw_score = min(int(overlap / total_key * 10), 10)

    # Adjust for length (too short answers score lower)
    if len(user_answer.strip()) < 20:
        raw_score = min(raw_score, 3)
    elif len(user_answer.strip()) < 60:
        raw_score = min(raw_score, 6)

    score = max(raw_score, 1)

    if score >= 8:
        label = "Excellent"
        encouragement = "Great answer! You covered the key points clearly."
    elif score >= 6:
        label = "Good"
        encouragement = "Solid answer. A few more details would make it even stronger."
    elif score >= 4:
        label = "Needs Improvement"
        encouragement = "You have the right idea, but need to expand with more specifics."
    else:
        label = "Needs More Study"
        encouragement = "Review this topic more thoroughly. The correct answer is provided below."

    missing_points = []
    if correct_answer:
        correct_key_phrases = [phrase.strip() for phrase in correct_answer.split('.') if phrase.strip()]
        for phrase in correct_key_phrases[:3]:
            if not any(w in ans_lower for w in phrase.lower().split()[:3]):
                missing_points.append(phrase)

    return {
        "score": score,
        "max_score": 10,
        "label": label,
        "encouragement": encouragement,
        "correct_answer": correct_answer or "No model answer available for this question.",
        "missing_points": missing_points[:2],
        "improvement_tips": [
            "Structure your answer using STAR (Situation, Task, Action, Result) for HR questions",
            "For technical answers, start with the definition, then give an example",
            "Use specific numbers and outcomes when discussing your projects",
        ][:2 if score >= 6 else 3],
    }


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/recommend-roles")
def recommend_roles(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Recommend job roles based on the user's real skills and experience."""
    ctx = _get_user_context(current_user, db)
    recommendations = _recommend_roles(ctx)

    return {
        "name": ctx["name"],
        "has_data": ctx["has_data"],
        "skills": ctx["skills"],
        "skill_count": len(ctx["skills"]),
        "project_count": len(ctx["projects"]),
        "experience_count": len(ctx["experience"]),
        "recommendations": recommendations,
        "top_skills": ctx["skills"][:10],
        "message": (
            "Based on your resume, here are the best-matching roles."
            if ctx["has_data"]
            else "Upload your resume first to get personalised role recommendations."
        ),
    }


@router.post("/prep-plan")
def get_prep_plan(
    req: PrepPlanRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a personalised N-day interview preparation plan."""
    ctx = _get_user_context(current_user, db)
    plan = _build_prep_plan(req.role, req.days, ctx)
    plan["candidate_name"] = ctx["name"]
    plan["candidate_skills"] = ctx["skills"]
    return plan


@router.post("/questions")
def get_questions(
    req: QuestionRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Get interview questions for a role, optionally filtered by type."""
    ctx = _get_user_context(current_user, db)
    bank = _get_questions_for_role(req.role)

    result = []
    if req.question_type == "all":
        for qtype, qlist in bank.items():
            for q in qlist:
                result.append({**q, "type": qtype})
    else:
        qtype = req.question_type
        result = [{**q, "type": qtype} for q in bank.get(qtype, DEFAULT_QUESTIONS.get(qtype, []))]

    # Add project-based questions from user's real projects
    if req.question_type in ("all", "project") and ctx["projects"]:
        for proj in ctx["projects"][:3]:
            if isinstance(proj, dict):
                name = proj.get("name", "your project")
                tech = ", ".join(proj.get("tech_stack", [])[:3]) if proj.get("tech_stack") else "the technologies used"
                desc = proj.get("description", "")
                result.append({
                    "q": f"Walk me through your project '{name}'. What problem did it solve and what was your contribution?",
                    "a": f"Describe: 1) Problem statement 2) Your role 3) Technologies used ({tech}) 4) Key challenges 5) Outcome and learnings.",
                    "difficulty": "medium",
                    "type": "project",
                    "project_specific": True,
                })
                if desc:
                    result.append({
                        "q": f"What were the biggest technical challenges in building '{name}' and how did you overcome them?",
                        "a": f"Reference specific aspects of the project: architecture decisions, debugging complex issues, performance optimisation, or team coordination.",
                        "difficulty": "hard",
                        "type": "project",
                        "project_specific": True,
                    })

    # Shuffle for variety — different questions each session
    random.shuffle(result)

    return {
        "role": req.role,
        "questions": result[:req.count],
        "total_available": len(result),
        "has_project_questions": bool(ctx["projects"]),
        "candidate_skills": ctx["skills"][:8],
    }


@router.post("/feedback")
def get_answer_feedback(
    req: AnswerFeedbackRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Evaluate a user's answer and provide AI feedback."""
    feedback = _generate_feedback(req.question, req.user_answer, req.correct_answer or "", req.role)
    return feedback


@router.post("/doc-qa")
async def document_qa(
    file: Optional[UploadFile] = File(None),
    question: str = Form(...),
    history: str = Form(default="[]"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a document and ask questions about it. Returns AI-generated answers."""
    from parsers.text_extractor import extract_text

    doc_text = ""
    file_name = ""

    if file and file.filename:
        fname = file.filename
        if not (fname.lower().endswith(".pdf") or fname.lower().endswith(".docx")):
            raise HTTPException(400, "Only PDF and DOCX files are supported")
        contents = await file.read()
        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(413, "File too large (max 10MB)")
        try:
            doc_text = extract_text(contents, fname)
        except Exception as e:
            raise HTTPException(422, f"Text extraction failed: {e}")
        file_name = fname

    if not doc_text:
        raise HTTPException(400, "No document content available. Please upload a PDF or DOCX file.")

    # Build a contextual answer from the document text using sentence-level scoring
    import re as _re
    q_lower = question.lower()

    # Split into sentences (robust sentence splitter)
    sentences = _re.split(r'(?<=[.!?])\s+', doc_text.replace('\n', ' '))
    sentences = [s.strip() for s in sentences if len(s.strip()) > 25]

    # Score sentences using 4+ char word overlap against the question
    q_words = set(_re.findall(r'\b\w{4,}\b', q_lower))

    # Also try keyword match from individual words in the question (at least 3 chars)
    q_words_short = set(_re.findall(r'\b\w{3,}\b', q_lower))

    scored = []
    for sent in sentences[:300]:
        sent_lower = sent.lower()
        sent_words = set(_re.findall(r'\b\w{4,}\b', sent_lower))
        # Primary score: long word overlap
        score = len(q_words & sent_words)
        # Bonus: shorter word match
        if score == 0:
            score_short = len(q_words_short & set(_re.findall(r'\b\w{3,}\b', sent_lower)))
            if score_short >= 2:
                score = 1  # still relevant
        if score >= 1:
            scored.append((score, sent))

    scored.sort(key=lambda x: x[0], reverse=True)
    context_sentences = [s[1] for s in scored[:5]]

    if context_sentences:
        answer = f"Based on the document **'{file_name}'**:\n\n"
        answer += "\n\n".join(context_sentences[:3])
        if len(context_sentences) > 3:
            answer += f"\n\n*{len(context_sentences) - 3} more relevant passage(s) found.*"
    else:
        word_count = len(doc_text.split())
        answer = (
            f"The document **'{file_name}'** ({word_count} words) doesn't directly address '{question}'. "
            f"Try asking about specific terms, names, or sections that appear in the document."
        )

    # Generate interview questions from document
    interview_questions = []
    paragraphs = [p.strip() for p in doc_text.split('\n\n') if len(p.strip()) > 50]
    if "generat" in q_lower or "question" in q_lower or "interview" in q_lower:
        for i, para in enumerate(paragraphs[:5]):
            if len(para) > 100:
                interview_questions.append({
                    "q": f"Based on this content: '{para[:80]}...', explain the concept in your own words.",
                    "a": f"Reference the specific section: {para[:150]}",
                    "type": "document",
                })

    return {
        "answer": answer,
        "file_name": file_name,
        "document_length": len(doc_text),
        "relevant_sections": len(context_sentences),
        "interview_questions": interview_questions[:3],
    }


@router.get("/context")
def get_interview_context(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Get user context summary for interview prep page."""
    ctx = _get_user_context(current_user, db)
    recommendations = _recommend_roles(ctx)
    return {
        "name": ctx["name"],
        "has_data": ctx["has_data"],
        "skill_count": len(ctx["skills"]),
        "top_skills": ctx["skills"][:8],
        "project_count": len(ctx["projects"]),
        "experience_count": len(ctx["experience"]),
        "top_recommended_role": recommendations[0]["role"] if recommendations else "Software Engineer",
        "recommendations": recommendations[:3],
    }


@router.post("/recommend-from-resume")
async def recommend_from_resume(
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a resume file and get role recommendations based on its skills."""
    from parsers.text_extractor import extract_text
    from parsers.hybrid_parser import parse_with_hybrid

    fname = file.filename or ""
    if not (fname.lower().endswith(".pdf") or fname.lower().endswith(".docx")):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 10MB)")

    try:
        raw_text = extract_text(contents, fname)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Text extraction failed: {e}")

    if len(raw_text.strip()) < 50:
        raise HTTPException(status_code=422, detail="Could not extract sufficient text from resume")

    extracted = parse_with_hybrid(raw_text)
    candidate_skills = (
        extracted.get("technical_skills", []) +
        extracted.get("soft_skills", [])
    )

    # Build a temporary context from extracted data
    ctx = {
        "name": extracted.get("name") or current_user.full_name or "Student",
        "skills": candidate_skills,
        "education": extracted.get("education", []),
        "experience": extracted.get("work_experience", []),
        "projects": extracted.get("projects", []),
        "has_data": bool(candidate_skills),
    }

    recommendations = _recommend_roles(ctx)
    return {
        "name": ctx["name"],
        "has_data": ctx["has_data"],
        "skills": candidate_skills,
        "skill_count": len(candidate_skills),
        "project_count": len(ctx["projects"]),
        "recommendations": recommendations,
        "top_recommended_role": recommendations[0]["role"] if recommendations else "Software Engineer",
        "file_name": fname,
        "source": "uploaded_resume",
        "projects": ctx["projects"],
        "experience": ctx["experience"],
        "education": ctx["education"],
    }


# ── NEW: AI-Powered Endpoints ─────────────────────────────────────────────────

@router.post("/ai-prep-chat")
def ai_prep_chat(
    req: AIPrepChatRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    Gemini-powered personalized interview coaching chat.
    Uses candidate's resume data + selected role to give tailored advice.
    """
    client = _iv_get_gemini_client()

    skills_str = ", ".join(req.resume_skills[:30]) if req.resume_skills else "Not provided"
    proj_items = []
    for p in (req.resume_projects or [])[:5]:
        if isinstance(p, dict):
            proj_items.append(f"- {p.get('name','Project')} ({p.get('tech','')}): {p.get('description','')[:60]}")
        elif isinstance(p, str):
            proj_items.append(f"- {p}")
    proj_str = "\n".join(proj_items) if proj_items else "Not provided"

    exp_items = []
    for e in (req.resume_experience or [])[:3]:
        if isinstance(e, dict):
            exp_items.append(f"- {e.get('title','')} at {e.get('company','')} ({e.get('start','')}–{e.get('end','Present')})")
        elif isinstance(e, str):
            exp_items.append(f"- {e}")
    exp_str = "\n".join(exp_items) if exp_items else "Not provided"

    deflect_msg = "I'm your CareerNova Interview Coach! I can help with technical questions, HR preparation, mock interviews, study plans and skill gaps for your target role. Please ask me something related to interview preparation."

    system_prompt = f"""You are CareerNova Interview Preparation Coach — an expert at helping candidates prepare for technical and HR interviews.

CANDIDATE PROFILE:
Target Role: {req.role}
Skills: {skills_str}
Projects:
{proj_str}
Experience:
{exp_str}

YOUR DOMAIN — answer ONLY questions about:
1. Technical interview questions and answers for {req.role}
2. HR/behavioral interview questions (STAR method, tell me about yourself, etc.)
3. Preparation strategy, roadmaps, and study plans for {req.role}
4. Important topics to study for {req.role} interviews
5. Skill gap identification and what to learn
6. Mock interview practice and feedback
7. The candidate's own resume/skills/projects (use the data above)
8. Resume improvement tips for {req.role}
9. Common mistakes in interviews and how to avoid them

FORMATTING RULES (critical — always follow):
- Use proper Markdown in every response: ## for section headings, **bold** for key terms, bullet lists with -, numbered lists with 1.
- Never start a response with "Great!", "Sure!", "Of course!" or similar filler phrases
- Never repeat the user's question back to them
- Do NOT use excessive emojis — at most 1 per response, only when genuinely helpful
- Keep responses concise, well-structured, and directly actionable

DATA RULES:
- Use the candidate's REAL data above when answering — never invent experience or projects
- Give specific, actionable advice tailored to {req.role}

DEFLECT RULE:
- For ANY off-topic question (sports, cooking, movies, math, general programming unrelated to job search), respond EXACTLY:
  "{deflect_msg}"

You are encouraging, specific and deeply knowledgeable about technical interviews."""

    if not client:
        # Keyword fallback
        msg_lower = req.message.lower()
        if any(w in msg_lower for w in ["technical", "question", "topic", "prepare", "study", "interview", "skill", "project", "experience", "roadmap", "plan", "hr", "behavioral", "mock", "practice", "resume", "cv", "weakness", "strength", "tell me about", "salary", "gap"]):
            return {
                "answer": f"I'm your interview coach for **{req.role}**! 🎤\n\nTo get AI-powered personalized coaching, please add your `GEMINI_API_KEY` to `backend/.env`.\n\nIn the meantime, here are key areas to focus on:\n• Technical concepts specific to {req.role}\n• Practice LeetCode problems daily\n• Prepare STAR-method stories for behavioral questions\n• Review your projects and be ready to explain them in detail",
                "suggestions": ["What technical topics should I study?", "Give me 5 hard questions for my role", "What are my weak areas?", "Create a 1-week study plan"]
            }
        return {"answer": deflect_msg, "suggestions": []}

    try:
        # Build history without the current message (last item)
        history_to_pass = req.history[:-1] if req.history else []
        answer = _iv_call_gemini_with_history(client, system_prompt, history_to_pass, req.message)
        suggestions = []
        if len(req.history) < 2:
            suggestions = [
                f"What technical topics should I study for {req.role}?",
                "Give me 5 hard interview questions for my role",
                "What are my weak areas based on my resume?",
                "Create a 1-week study plan for me",
            ]
        return {"answer": answer, "suggestions": suggestions}
    except Exception as e:
        return {
            "answer": f"⚠️ AI coach temporarily unavailable: {str(e)[:100]}\n\nPlease try again in a moment.",
            "suggestions": []
        }


@router.post("/ai-questions")
def ai_questions(
    req: AIQuestionsRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    LLM-generated personalized interview questions based on resume + role.
    Falls back to static question bank if Gemini unavailable.
    """
    client = _iv_get_gemini_client()

    skills_str = ", ".join(req.skills[:20]) if req.skills else "general skills"
    proj_names = []
    for p in (req.projects or [])[:5]:
        if isinstance(p, dict):
            proj_names.append(p.get("name", ""))
        elif isinstance(p, str):
            proj_names.append(p)
    proj_str = ", ".join([n for n in proj_names if n]) or "no specific projects"

    exp_titles = []
    for e in (req.experience or [])[:3]:
        if isinstance(e, dict):
            title = e.get("title", "")
            company = e.get("company", "")
            if title:
                exp_titles.append(f"{title} at {company}" if company else title)
        elif isinstance(e, str):
            exp_titles.append(e)
    exp_str = ", ".join(exp_titles) or "no prior experience"

    q_type_label = req.question_type if req.question_type != "all" else "technical, HR, and project-based"

    if not client:
        # Fallback to static bank
        return _get_static_fallback(req.role, req.question_type, req.count)

    prompt = f"""Generate {req.count} {q_type_label} interview questions for a candidate applying for the role of **{req.role}**.

Candidate profile:
- Skills: {skills_str}
- Projects: {proj_str}
- Experience: {exp_str}

Requirements:
1. Make questions SPECIFIC to the candidate's actual skills and projects listed above
2. Include a mix of difficulties: easy, medium, hard
3. For project-based questions, reference the candidate's actual projects
4. Each question must have: question text, a detailed model answer, difficulty (easy/medium/hard), type (technical/hr/project/coding)
5. Return ONLY a valid JSON array — no markdown, no explanation

Format (strict JSON array):
[
  {{
    "q": "question text here",
    "a": "detailed model answer here",
    "difficulty": "medium",
    "type": "technical"
  }}
]

Generate exactly {req.count} questions now:"""

    try:
        raw = _iv_call_gemini(client, prompt, max_tokens=2000)
        # Strip markdown code fences if present
        import re as _re
        raw_clean = _re.sub(r'^```(?:json)?\s*', '', raw.strip())
        raw_clean = _re.sub(r'\s*```$', '', raw_clean.strip())
        ai_qs = json.loads(raw_clean)
        if not isinstance(ai_qs, list):
            raise ValueError("Not a list")
        # Normalize and tag
        result = []
        for item in ai_qs[:req.count]:
            if isinstance(item, dict) and item.get("q"):
                result.append({
                    "q": item.get("q", ""),
                    "a": item.get("a", ""),
                    "difficulty": item.get("difficulty", "medium"),
                    "type": item.get("type", "technical"),
                    "ai_generated": True,
                    "project_specific": False,
                })
        if result:
            return {"questions": result, "source": "ai_generated", "role": req.role}
        raise ValueError("Empty result list")
    except Exception as e:
        # Fallback to static
        static = _get_static_fallback(req.role, req.question_type, req.count)
        static["ai_error"] = str(e)[:80]
        return static


def _get_static_fallback(role: str, question_type: str, count: int) -> dict:
    """Return static questions as fallback when AI is unavailable."""
    # Reuse existing question bank
    role_qs = ROLE_QUESTIONS.get(role, ROLE_QUESTIONS.get("Software Engineer", {}))
    result = []
    if question_type in ("all", "technical"):
        for q in role_qs.get("technical", []):
            result.append({**q, "type": "technical", "ai_generated": False, "project_specific": False})
    if question_type in ("all", "hr"):
        for q in role_qs.get("hr", []):
            result.append({**q, "type": "hr", "ai_generated": False, "project_specific": False})
    if question_type in ("all", "coding"):
        for q in role_qs.get("coding", []):
            result.append({**q, "type": "coding", "ai_generated": False, "project_specific": False})
    random.shuffle(result)
    return {"questions": result[:count], "source": "static_bank", "role": role}


@router.post("/ai-doc-qa")
async def ai_document_qa(
    file: Optional[UploadFile] = File(None),
    question: str = Form(...),
    history_json: str = Form(default="[]"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    LLM-powered document Q&A with multi-turn context.
    Answers questions strictly from the uploaded document content.
    """
    from parsers.text_extractor import extract_text
    import hashlib

    doc_text = ""
    file_name = ""
    cache_key = ""

    if file and file.filename:
        fname = file.filename
        if not (fname.lower().endswith(".pdf") or fname.lower().endswith(".docx")):
            raise HTTPException(400, "Only PDF and DOCX files are supported")
        contents = await file.read()
        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(413, "File too large (max 10MB)")
        try:
            doc_text = extract_text(contents, fname)
        except Exception as e:
            raise HTTPException(422, f"Text extraction failed: {e}")
        file_name = fname
        # Cache by content hash
        cache_key = hashlib.md5(contents).hexdigest()
        _doc_cache[cache_key] = doc_text
    elif _doc_cache:
        # Use most recently cached document
        cache_key = list(_doc_cache.keys())[-1]
        doc_text = _doc_cache[cache_key]
        file_name = "cached document"

    if not doc_text:
        raise HTTPException(400, "No document content available. Please upload a PDF or DOCX file.")

    try:
        history = json.loads(history_json)
    except Exception:
        history = []

    client = _iv_get_gemini_client()
    q_lower = question.lower()
    generate_mode = any(w in q_lower for w in ["generate", "question", "quiz", "list question", "make question"])

    if not client:
        # Fall back to keyword/sentence scoring (existing logic)
        import re as _re
        sentences = _re.split(r'(?<=[.!?])\s+', doc_text.replace('\n', ' '))
        sentences = [s.strip() for s in sentences if len(s.strip()) > 25]
        q_words = set(_re.findall(r'\b\w{4,}\b', q_lower))
        q_words_short = set(_re.findall(r'\b\w{3,}\b', q_lower))
        scored = []
        for sent in sentences[:300]:
            sent_lower = sent.lower()
            sent_words = set(_re.findall(r'\b\w{4,}\b', sent_lower))
            score = len(q_words & sent_words)
            if score == 0:
                score_short = len(q_words_short & set(_re.findall(r'\b\w{3,}\b', sent_lower)))
                if score_short >= 2:
                    score = 1
            if score >= 1:
                scored.append((score, sent))
        scored.sort(key=lambda x: x[0], reverse=True)
        context_sentences = [s[1] for s in scored[:5]]
        if context_sentences:
            answer = f"Based on the document **'{file_name}'**:\n\n" + "\n\n".join(context_sentences[:3])
        else:
            answer = f"The document **'{file_name}'** doesn't directly address '{question}'. Try asking about specific terms that appear in the document."
        interview_questions = []
        paragraphs = [p.strip() for p in doc_text.split('\n\n') if len(p.strip()) > 50]
        if generate_mode:
            for para in paragraphs[:5]:
                if len(para) > 100:
                    interview_questions.append({
                        "q": f"Based on this content: '{para[:80]}...', explain the concept in your own words.",
                        "a": f"Reference: {para[:150]}",
                        "type": "document",
                    })
        return {
            "answer": answer,
            "file_name": file_name,
            "document_length": len(doc_text),
            "relevant_sections": len(context_sentences),
            "interview_questions": interview_questions[:3],
        }

    # Build multi-turn history context (last 3 exchanges)
    history_context = ""
    recent = history[-6:] if len(history) > 6 else history
    if recent:
        history_lines = []
        for m in recent:
            role_label = "User" if m.get("role") == "user" else "Assistant"
            history_lines.append(f"{role_label}: {m.get('content','')[:200]}")
        history_context = "\n".join(history_lines)

    # Truncate document for prompt (keep first 3500 chars)
    doc_excerpt = doc_text[:3500]

    if generate_mode:
        prompt = f"""You are a document analysis assistant. Based on the document content below, generate 5 interview questions WITH detailed answers. The questions should be based strictly on the document content.

Document content:
---
{doc_excerpt}
---

Generate exactly 5 question-answer pairs from this document. Return ONLY a valid JSON array:
[
  {{"q": "question here", "a": "detailed answer from document here", "type": "document"}}
]"""
        try:
            raw = _iv_call_gemini(client, prompt, max_tokens=1500)
            import re as _re
            raw_clean = _re.sub(r'^```(?:json)?\s*', '', raw.strip())
            raw_clean = _re.sub(r'\s*```$', '', raw_clean.strip())
            qa_pairs = json.loads(raw_clean)
            if not isinstance(qa_pairs, list):
                raise ValueError("Not a list")
            interview_questions = [q for q in qa_pairs[:5] if isinstance(q, dict) and q.get("q")]
            answer_text = f"Here are 5 interview questions generated from **'{file_name}'**:\n\n" + "\n".join(
                f"**Q{i+1}: {q['q']}**\n📝 {q.get('a','')[:200]}" for i, q in enumerate(interview_questions)
            )
            return {
                "answer": answer_text,
                "file_name": file_name,
                "document_length": len(doc_text),
                "relevant_sections": len(interview_questions),
                "interview_questions": interview_questions,
            }
        except Exception as e:
            pass  # Fall through to regular Q&A

    # Regular Q&A with Gemini
    history_section = f"\nConversation so far:\n{history_context}\n" if history_context else ""
    prompt = f"""You are a document Q&A assistant. Answer the user's question based ONLY on the document content provided below. If the answer is not in the document, say "This document doesn't contain information about that."

Document: {file_name}
Document content:
---
{doc_excerpt}
---
{history_section}
User question: {question}

Answer concisely and accurately, citing specific parts of the document when possible:"""

    try:
        answer = _iv_call_gemini(client, prompt, max_tokens=800)
        return {
            "answer": answer,
            "file_name": file_name,
            "document_length": len(doc_text),
            "relevant_sections": 1,
            "interview_questions": [],
        }
    except Exception as e:
        return {
            "answer": f"⚠️ AI document analysis temporarily unavailable: {str(e)[:80]}\n\nPlease try again in a moment.",
            "file_name": file_name,
            "document_length": len(doc_text),
            "relevant_sections": 0,
            "interview_questions": [],
        }


@router.post("/important-topics")
def important_topics(
    req: ImportantTopicsRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """
    Return key topics to study for a role, with learning resources.
    Uses Gemini when available; falls back to static ROLE_TOPICS dict.
    """
    # Static fallback topics per role
    ROLE_TOPICS = {
        "Frontend Developer": [
            {"topic": "JavaScript Fundamentals", "why": "Core language for all web development", "resource": "https://javascript.info", "hours": "10–15"},
            {"topic": "React & Hooks", "why": "Most in-demand frontend framework", "resource": "https://react.dev", "hours": "8–12"},
            {"topic": "CSS & Responsive Design", "why": "Essential for UI development", "resource": "https://css-tricks.com", "hours": "5–8"},
            {"topic": "Browser Performance", "why": "Often tested in senior interviews", "resource": "https://web.dev/performance/", "hours": "4–6"},
            {"topic": "Data Structures & Algorithms", "why": "Required for coding rounds", "resource": "https://leetcode.com", "hours": "15–20"},
        ],
        "Backend Developer": [
            {"topic": "RESTful API Design", "why": "Core backend skill", "resource": "https://restfulapi.net", "hours": "5–8"},
            {"topic": "Database & SQL", "why": "Required in most backend roles", "resource": "https://www.postgresql.org/docs/", "hours": "8–12"},
            {"topic": "System Design", "why": "Critical for mid-senior interviews", "resource": "https://github.com/donnemartin/system-design-primer", "hours": "10–15"},
            {"topic": "Data Structures & Algorithms", "why": "Required for coding rounds", "resource": "https://leetcode.com", "hours": "15–20"},
            {"topic": "Concurrency & Async", "why": "Common interview topic", "resource": "https://realpython.com/python-concurrency/", "hours": "4–6"},
        ],
        "Data Scientist": [
            {"topic": "Python for Data Science", "why": "Primary language in the field", "resource": "https://pandas.pydata.org/docs/", "hours": "8–10"},
            {"topic": "Machine Learning Algorithms", "why": "Core of data science interviews", "resource": "https://scikit-learn.org", "hours": "12–18"},
            {"topic": "Statistics & Probability", "why": "Foundation for ML models", "resource": "https://www.khanacademy.org/math/statistics-probability", "hours": "8–12"},
            {"topic": "SQL for Analytics", "why": "Data manipulation skill", "resource": "https://mode.com/sql-tutorial/", "hours": "5–8"},
            {"topic": "Data Visualization", "why": "Communication skill", "resource": "https://matplotlib.org/stable/tutorials/", "hours": "4–6"},
        ],
    }

    # Map role to static topics
    static_topics = None
    for role_key, topics in ROLE_TOPICS.items():
        if role_key.lower() in req.role.lower() or req.role.lower() in role_key.lower():
            static_topics = topics
            break
    if not static_topics:
        # Generic topics
        static_topics = [
            {"topic": "Data Structures & Algorithms", "why": "Required for coding rounds at most companies", "resource": "https://leetcode.com", "hours": "15–20"},
            {"topic": "System Design Basics", "why": "Tested at mid-senior levels", "resource": "https://github.com/donnemartin/system-design-primer", "hours": "8–12"},
            {"topic": "Role-Specific Technical Skills", "why": f"Core skills for {req.role}", "resource": "https://roadmap.sh", "hours": "10–20"},
            {"topic": "Behavioral Interviews (STAR method)", "why": "HR round is universal", "resource": "https://www.themuse.com/advice/star-interview-method", "hours": "3–5"},
        ]

    client = _iv_get_gemini_client()
    if not client:
        return {
            "role": req.role,
            "topics": static_topics,
            "hr_themes": ["Tell me about yourself", "Strengths & weaknesses", "Team conflict resolution", "Why this company?"],
            "source": "static",
        }

    candidate_skills_str = ", ".join(req.candidate_skills[:15]) if req.candidate_skills else "none provided"
    missing_str = ", ".join(req.missing_skills[:10]) if req.missing_skills else "unknown"

    prompt = f"""You are a career advisor. Generate a focused study guide for someone preparing for {req.role} interviews.

Candidate's current skills: {candidate_skills_str}
Skills they're missing: {missing_str}

Return a JSON object with this exact structure:
{{
  "topics": [
    {{
      "topic": "Topic name",
      "why": "Why this is important for {req.role} interviews",
      "resource": "https://free-learning-resource-url.com",
      "hours": "estimated hours to study"
    }}
  ],
  "hr_themes": ["HR theme 1", "HR theme 2", "HR theme 3", "HR theme 4"],
  "study_tip": "One key study tip for {req.role} interviews"
}}

Include 5-7 technical topics focused on what they're missing, plus 1 DSA topic. Return ONLY valid JSON, no markdown:"""

    try:
        raw = _iv_call_gemini(client, prompt, max_tokens=1200)
        import re as _re
        raw_clean = _re.sub(r'^```(?:json)?\s*', '', raw.strip())
        raw_clean = _re.sub(r'\s*```$', '', raw_clean.strip())
        result = json.loads(raw_clean)
        result["role"] = req.role
        result["source"] = "ai_generated"
        return result
    except Exception as e:
        return {
            "role": req.role,
            "topics": static_topics,
            "hr_themes": ["Tell me about yourself", "Strengths & weaknesses", "Team conflict resolution", "Why this company?"],
            "source": "static",
            "ai_error": str(e)[:60],
        }
