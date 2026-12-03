"""
hybrid_parser.py – Combines regex precision with LLM completeness.
Approach 3: Run both parsers, then merge using field-level confidence scoring.
Regex is more reliable for structured fields (email, phone, links).
LLM is better for narrative fields (summary, descriptions).
"""
from typing import Dict, Any, List
from parsers.regex_parser import parse_with_regex
from parsers.llm_parser import parse_with_llm


def _merge_field(regex_val: Any, llm_val: Any, prefer: str = "regex") -> Any:
    """Merge two values, returning the best non-empty one."""
    regex_empty = not regex_val or (isinstance(regex_val, list) and len(regex_val) == 0)
    llm_empty = not llm_val or (isinstance(llm_val, list) and len(llm_val) == 0)

    if regex_empty and llm_empty:
        return regex_val
    if regex_empty:
        return llm_val
    if llm_empty:
        return regex_val

    # Both have values — prefer based on strategy
    if prefer == "regex":
        return regex_val
    elif prefer == "llm":
        return llm_val
    elif prefer == "longest_text":
        r_str = str(regex_val)
        l_str = str(llm_val)
        return regex_val if len(r_str) >= len(l_str) else llm_val
    elif prefer == "largest_list":
        r_list = regex_val if isinstance(regex_val, list) else []
        l_list = llm_val if isinstance(llm_val, list) else []
        return r_list if len(r_list) >= len(l_list) else l_list
    return regex_val


def _merge_skills(regex_skills: List, llm_skills: List) -> List:
    """Union of both skill lists, deduped."""
    seen = set()
    result = []
    for skill in (regex_skills or []) + (llm_skills or []):
        key = skill.lower().strip()
        if key not in seen:
            seen.add(key)
            result.append(skill)
    return result


def parse_with_hybrid(text: str) -> Dict[str, Any]:
    """
    Run regex and LLM parsers, then intelligently merge results.
    Strategy:
    - Structured fields (email, phone, links) → trust regex more
    - Narrative fields (summary, descriptions) → trust LLM more
    - Lists (skills, education, experience) → take whichever is larger / union
    """
    regex_result = parse_with_regex(text)
    llm_result = parse_with_llm(text)

    # Structured contact fields — regex wins
    merged = {
        "parser": "hybrid",
        "name": _merge_field(regex_result.get("name"), llm_result.get("name"), "longest_text"),
        "email": _merge_field(regex_result.get("email"), llm_result.get("email"), "regex"),
        "phone": _merge_field(regex_result.get("phone"), llm_result.get("phone"), "regex"),
        "location": _merge_field(regex_result.get("location"), llm_result.get("location"), "longest_text"),
        "linkedin": _merge_field(regex_result.get("linkedin"), llm_result.get("linkedin"), "regex"),
        "github": _merge_field(regex_result.get("github"), llm_result.get("github"), "regex"),
        "portfolio": _merge_field(regex_result.get("portfolio"), llm_result.get("portfolio"), "llm"),

        # Narrative — LLM wins
        "professional_summary": _merge_field(
            regex_result.get("professional_summary"),
            llm_result.get("professional_summary"),
            "longest_text",
        ),

        # Skills — union of both
        "technical_skills": _merge_skills(
            regex_result.get("technical_skills", []),
            llm_result.get("technical_skills", []),
        ),
        "soft_skills": _merge_skills(
            regex_result.get("soft_skills", []),
            llm_result.get("soft_skills", []),
        ),

        # Structured lists — take largest
        "education": _merge_field(
            regex_result.get("education", []),
            llm_result.get("education", []),
            "largest_list",
        ),
        "work_experience": _merge_field(
            regex_result.get("work_experience", []),
            llm_result.get("work_experience", []),
            "largest_list",
        ),
        "projects": _merge_field(
            regex_result.get("projects", []),
            llm_result.get("projects", []),
            "largest_list",
        ),
        "certifications": _merge_field(
            regex_result.get("certifications", []),
            llm_result.get("certifications", []),
            "largest_list",
        ),
        "achievements": _merge_field(
            regex_result.get("achievements", []),
            llm_result.get("achievements", []),
            "largest_list",
        ),
        "languages": _merge_field(
            regex_result.get("languages", []),
            llm_result.get("languages", []),
            "largest_list",
        ),
        "internships": _merge_field(
            regex_result.get("internships", []),
            llm_result.get("internships", []),
            "largest_list",
        ),
        "raw_sections": regex_result.get("raw_sections", []),

        # Metadata
        "_regex_name": regex_result.get("name"),
        "_llm_name": llm_result.get("name"),
        "_llm_parser_used": llm_result.get("parser"),
    }

    return merged
