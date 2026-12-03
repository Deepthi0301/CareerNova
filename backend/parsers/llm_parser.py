"""
llm_parser.py – LLM-based structured extraction using Google Gemini.
Approach 2: Send resume text to Gemini Flash, get structured JSON.
Falls back to regex if no API key is set.
"""
import json
import os
import re
from typing import Dict, Any

from parsers.regex_parser import parse_with_regex  # used as fallback


GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

EXTRACTION_PROMPT = """You are an expert resume parser. Extract all information from the resume text below and return ONLY valid JSON with this exact structure. Do not include markdown, code fences, or any text outside the JSON.

{
  "parser": "llm",
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "+1-555-000-0000",
  "location": "City, State/Country",
  "linkedin": "linkedin.com/in/username",
  "github": "github.com/username",
  "portfolio": "https://portfolio.com",
  "professional_summary": "...",
  "technical_skills": ["Skill1", "Skill2"],
  "soft_skills": ["Leadership", "Communication"],
  "education": [
    {
      "institution": "University Name",
      "degree": "Bachelor of Science",
      "field": "Computer Science",
      "start_year": "2018",
      "end_year": "2022",
      "gpa": "3.8"
    }
  ],
  "work_experience": [
    {
      "company": "Company Name",
      "title": "Job Title",
      "location": "City, State",
      "start_date": "Jan 2022",
      "end_date": "Present",
      "current": true,
      "description": "Key responsibilities and achievements..."
    }
  ],
  "projects": [
    {
      "name": "Project Name",
      "description": "Brief description",
      "tech_stack": ["React", "Python"],
      "url": "https://project.com",
      "github_url": "https://github.com/user/repo"
    }
  ],
  "certifications": [
    {
      "name": "Certification Name",
      "issuer": "Issuing Organization",
      "date": "2023-06"
    }
  ],
  "achievements": ["Achievement 1", "Achievement 2"],
  "languages": ["English", "Spanish"],
  "internships": [],
  "raw_sections": []
}

Resume text:
---
{resume_text}
---

Return ONLY the JSON object. No explanation, no markdown."""


def _clean_llm_json(raw: str) -> str:
    """Strip markdown code fences and extract JSON."""
    raw = raw.strip()
    # Remove ```json ... ``` or ``` ... ```
    raw = re.sub(r'^```(?:json)?\s*', '', raw, flags=re.M)
    raw = re.sub(r'\s*```$', '', raw, flags=re.M)
    # Find first { ... last }
    start = raw.find('{')
    end = raw.rfind('}')
    if start != -1 and end != -1:
        return raw[start:end+1]
    return raw


def parse_with_llm(text: str) -> Dict[str, Any]:
    """
    Use Google Gemini Flash to extract structured resume data.
    Falls back to regex parser if GEMINI_API_KEY is not set.
    """
    if not GEMINI_API_KEY:
        result = parse_with_regex(text)
        result["parser"] = "llm_fallback_regex"
        result["llm_note"] = "GEMINI_API_KEY not set — used regex fallback"
        return result

    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-1.5-flash")

        prompt = EXTRACTION_PROMPT.replace("{resume_text}", text[:8000])  # token limit
        response = model.generate_content(prompt)
        raw_json = _clean_llm_json(response.text)
        data = json.loads(raw_json)
        data["parser"] = "llm"
        return data

    except json.JSONDecodeError as e:
        # LLM returned malformed JSON — fall back to regex
        result = parse_with_regex(text)
        result["parser"] = "llm_json_error"
        result["llm_note"] = f"JSON parse error: {e}"
        return result

    except Exception as e:
        result = parse_with_regex(text)
        result["parser"] = "llm_error"
        result["llm_note"] = f"LLM call failed: {e}"
        return result
