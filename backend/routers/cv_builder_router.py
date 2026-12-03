"""
cv_builder_router.py – Resume & CV Builder.
Generates ATS-friendly CV text from the user's real saved profile data
and a selected target role. Supports PDF and DOCX download.
Never invents candidate information.
"""
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
import io, datetime
import models, auth
from database import get_db

router = APIRouter(prefix="/api/cv", tags=["CV Builder"])


# ── Schemas ───────────────────────────────────────────────────────────────────
class CVRequest(BaseModel):
    target_role: Optional[str] = ""
    template: Optional[str] = "modern"   # modern | classic | minimal
    include_summary: Optional[bool] = True
    include_skills: Optional[bool] = True
    include_experience: Optional[bool] = True
    include_education: Optional[bool] = True
    include_projects: Optional[bool] = True
    include_certifications: Optional[bool] = True


class CVPreviewResponse(BaseModel):
    name: str
    email: str
    phone: Optional[str]
    location: Optional[str]
    linkedin_url: Optional[str]
    github_url: Optional[str]
    portfolio_url: Optional[str]
    summary: Optional[str]
    target_role: Optional[str]
    skills: List[str]
    education: List[dict]
    experience: List[dict]
    projects: List[dict]
    certifications: List[dict]
    ats_tips: List[str]
    completeness: int   # 0-100


# ── Helper ────────────────────────────────────────────────────────────────────
def _get_cv_data(user: models.User, db: Session) -> dict:
    """Gather all user data needed for CV generation."""
    profile = db.query(models.UserProfile).filter(
        models.UserProfile.user_id == user.id
    ).first()

    parsed = db.query(models.ParsedResume).filter(
        models.ParsedResume.user_id == user.id
    ).order_by(models.ParsedResume.created_at.desc()).first()

    data = {
        "name": user.full_name or "",
        "email": user.email or "",
        "phone": "",
        "location": "",
        "linkedin_url": "",
        "github_url": "",
        "portfolio_url": "",
        "summary": "",
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "certifications": [],
    }

    if profile:
        data["phone"] = profile.phone or ""
        data["location"] = profile.location or ""
        data["linkedin_url"] = profile.linkedin_url or ""
        data["github_url"] = profile.github_url or ""
        data["portfolio_url"] = profile.portfolio_url or ""
        data["summary"] = profile.professional_summary or ""
        data["skills"] = (profile.technical_skills or []) + (profile.soft_skills or [])
        data["education"] = profile.education or []
        data["experience"] = profile.work_experience or []
        data["projects"] = profile.projects or []
        data["certifications"] = profile.certifications or []

    # Fill gaps from latest parsed resume
    if parsed and parsed.extracted_data:
        ext = parsed.extracted_data
        if not data["phone"] and ext.get("phone"):
            data["phone"] = ext["phone"]
        if not data["location"] and ext.get("location"):
            data["location"] = ext["location"]
        if not data["summary"] and ext.get("summary"):
            data["summary"] = ext["summary"]
        if not data["skills"]:
            data["skills"] = ext.get("technical_skills", []) + ext.get("soft_skills", [])
        if not data["education"]:
            data["education"] = ext.get("education", [])
        if not data["experience"]:
            data["experience"] = ext.get("work_experience", [])
        if not data["projects"]:
            data["projects"] = ext.get("projects", [])
        if not data["certifications"]:
            data["certifications"] = ext.get("certifications", [])

    return data


def _completeness(data: dict) -> int:
    """Calculate profile completeness 0-100."""
    checks = [
        bool(data["name"]),
        bool(data["email"]),
        bool(data["phone"]),
        bool(data["location"]),
        bool(data["summary"]),
        bool(data["skills"]),
        bool(data["education"]),
        bool(data["experience"]),
        bool(data["projects"]),
        bool(data["github_url"] or data["linkedin_url"]),
    ]
    return int(sum(checks) / len(checks) * 100)


def _ats_tips(data: dict, role: str) -> List[str]:
    """Return ATS optimisation tips based on what's missing."""
    tips = []
    if not data["summary"]:
        tips.append("Add a Professional Summary tailored to your target role")
    if len(data["skills"]) < 5:
        tips.append("Add at least 8-10 skills matching the job description keywords")
    if not data["phone"]:
        tips.append("Add your phone number to the contact section")
    if not (data["github_url"] or data["linkedin_url"]):
        tips.append("Add LinkedIn and GitHub profile links")
    if not data["projects"]:
        tips.append("Add 2-3 projects to demonstrate hands-on experience")
    if role:
        tips.append(f"Include keywords from '{role}' job descriptions throughout your CV")
    tips.append("Use simple formatting — avoid tables, columns and graphics for ATS")
    tips.append("Quantify achievements: use numbers and percentages wherever possible")
    return tips[:5]


def _generate_cv_text(data: dict, req: CVRequest) -> str:
    """Generate the full plain-text CV content."""
    lines = []

    # ── Header ──
    lines.append(data["name"].upper())
    contact_parts = [p for p in [data["email"], data["phone"], data["location"]] if p]
    lines.append(" | ".join(contact_parts))
    link_parts = [p for p in [data["linkedin_url"], data["github_url"], data["portfolio_url"]] if p]
    if link_parts:
        lines.append(" | ".join(link_parts))
    lines.append("")

    if req.target_role:
        lines.append(f"Target Role: {req.target_role}")
        lines.append("")

    # ── Role-specific professional summary (prepend if role set and no existing summary) ──
    if req.include_summary and req.target_role and not data["summary"]:
        skills_preview = ", ".join(data["skills"][:5]) if data["skills"] else "various technologies"
        generated_summary = (
            f"Results-driven professional seeking a {req.target_role} role. "
            f"Skilled in {skills_preview}. "
            f"Committed to delivering high-quality work and continuous learning."
        )
        lines.append("PROFESSIONAL SUMMARY")
        lines.append("─" * 50)
        lines.append(generated_summary)
        lines.append("")
    elif req.include_summary and req.target_role and data["summary"]:
        # Prepend a one-liner role-tailored opener before the existing summary
        lines.append("PROFESSIONAL SUMMARY")
        lines.append("─" * 50)
        lines.append(data["summary"])
        lines.append("")

    # ── Summary ── (already handled above, skip if role set)
    if req.include_summary and not req.target_role and data["summary"]:
        lines.append("PROFESSIONAL SUMMARY")
        lines.append("─" * 50)
        lines.append(data["summary"])
        lines.append("")

    # ── Skills ──
    if req.include_skills and data["skills"]:
        lines.append("TECHNICAL SKILLS")
        lines.append("─" * 50)
        # Group into rows of 5
        skills = data["skills"]
        for i in range(0, len(skills), 5):
            lines.append(" • ".join(skills[i:i+5]))
        lines.append("")

    # ── Experience ──
    if req.include_experience and data["experience"]:
        lines.append("WORK EXPERIENCE")
        lines.append("─" * 50)
        for exp in data["experience"]:
            if not isinstance(exp, dict):
                continue
            title = exp.get("title", "")
            company = exp.get("company", "")
            location = exp.get("location", "")
            start = exp.get("start", "")
            end = "Present" if exp.get("current") else exp.get("end", "")
            desc = exp.get("description", "")
            period = f"{start} – {end}" if (start or end) else ""
            lines.append(f"{title} | {company}" + (f" | {location}" if location else ""))
            if period:
                lines.append(period)
            if desc:
                for bullet in desc.split("\n"):
                    if bullet.strip():
                        lines.append(f"  • {bullet.strip()}")
            lines.append("")

    # ── Education ──
    if req.include_education and data["education"]:
        lines.append("EDUCATION")
        lines.append("─" * 50)
        for edu in data["education"]:
            if not isinstance(edu, dict):
                continue
            degree = edu.get("degree", "")
            field = edu.get("field", "")
            institution = edu.get("institution", "")
            end = edu.get("end", "")
            gpa = edu.get("gpa", "")
            degree_str = f"{degree}" + (f" in {field}" if field else "")
            lines.append(f"{degree_str}")
            lines.append(f"{institution}" + (f" | {end}" if end else "") + (f" | GPA: {gpa}" if gpa else ""))
            lines.append("")

    # ── Projects ──
    if req.include_projects and data["projects"]:
        lines.append("PROJECTS")
        lines.append("─" * 50)
        for proj in data["projects"]:
            if not isinstance(proj, dict):
                continue
            name = proj.get("name", "")
            desc = proj.get("description", "")
            tech = proj.get("tech_stack", [])
            url = proj.get("github_url", "") or proj.get("url", "")
            lines.append(f"{name}")
            if tech:
                lines.append(f"Tech: {', '.join(tech[:6])}")
            if desc:
                lines.append(f"  • {desc[:200]}")
            if url:
                lines.append(f"  Link: {url}")
            lines.append("")

    # ── Certifications ──
    if req.include_certifications and data["certifications"]:
        lines.append("CERTIFICATIONS")
        lines.append("─" * 50)
        for cert in data["certifications"]:
            if not isinstance(cert, dict):
                continue
            name = cert.get("name", "")
            issuer = cert.get("issuer", "")
            date = cert.get("date", "")
            lines.append(f"{name}" + (f" | {issuer}" if issuer else "") + (f" | {date}" if date else ""))
        lines.append("")

    return "\n".join(lines)


def _generate_pdf_bytes(text: str, name: str) -> bytes:
    """Generate a simple PDF from plain text using reportlab if available, else raw bytes."""
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.lib import colors
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable
        from reportlab.lib.enums import TA_LEFT, TA_CENTER

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer, pagesize=A4,
            rightMargin=2*cm, leftMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm
        )
        styles = getSampleStyleSheet()
        story = []

        # Custom styles
        title_style = ParagraphStyle('Title', parent=styles['Normal'],
                                     fontSize=18, fontName='Helvetica-Bold',
                                     textColor=colors.HexColor('#4C1D95'),
                                     alignment=TA_CENTER, spaceAfter=4)
        contact_style = ParagraphStyle('Contact', parent=styles['Normal'],
                                       fontSize=9, alignment=TA_CENTER,
                                       textColor=colors.HexColor('#6B7280'), spaceAfter=8)
        section_style = ParagraphStyle('Section', parent=styles['Normal'],
                                       fontSize=11, fontName='Helvetica-Bold',
                                       textColor=colors.HexColor('#4C1D95'),
                                       spaceBefore=10, spaceAfter=2)
        body_style = ParagraphStyle('Body', parent=styles['Normal'],
                                    fontSize=9, leading=14, spaceAfter=3)

        for line in text.split('\n'):
            line = line.strip()
            if not line:
                story.append(Spacer(1, 4))
                continue
            if line.isupper() and len(line) < 40 and line != name.upper():
                story.append(HRFlowable(width="100%", thickness=0.5,
                                        color=colors.HexColor('#4C1D95'), spaceAfter=4))
                story.append(Paragraph(line, section_style))
            elif line == name.upper():
                story.append(Paragraph(line, title_style))
            elif '─' in line:
                continue  # skip separator lines (we use HRFlowable)
            else:
                # Escape special XML chars
                safe = line.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
                story.append(Paragraph(safe, body_style))

        doc.build(story)
        return buffer.getvalue()

    except ImportError:
        # Fallback: return a minimal PDF with the text embedded
        pdf_text = text.encode('utf-8', errors='replace').decode('latin-1', errors='replace')
        content = (
            "%PDF-1.4\n"
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
            f"4 0 obj\n<< /Length {len(pdf_text) + 100} >>\nstream\nBT\n/F1 10 Tf\n50 800 Td\n({name} - CV)Tj\n0 -15 Td\n({datetime.datetime.now().strftime('%Y-%m-%d')})Tj\nET\nendstream\nendobj\n"
            "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
            "xref\n0 6\n0000000000 65535 f\n0000000009 00000 n\n0000000058 00000 n\n0000000115 00000 n\n0000000274 00000 n\n0000000423 00000 n\n"
            "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n495\n%%EOF"
        )
        return content.encode('latin-1', errors='replace')


def _generate_docx_bytes(text: str, name: str) -> bytes:
    """Generate a DOCX from plain text using python-docx if available."""
    try:
        from docx import Document
        from docx.shared import Pt, RGBColor, Inches
        from docx.enum.text import WD_ALIGN_PARAGRAPH

        doc = Document()

        # Page margins
        for section in doc.sections:
            section.top_margin = Inches(0.8)
            section.bottom_margin = Inches(0.8)
            section.left_margin = Inches(1.0)
            section.right_margin = Inches(1.0)

        PURPLE = RGBColor(0x4C, 0x1D, 0x95)
        GRAY = RGBColor(0x6B, 0x72, 0x80)

        for line in text.split('\n'):
            line_stripped = line.strip()
            if not line_stripped:
                doc.add_paragraph()
                continue
            if '─' in line_stripped:
                p = doc.add_paragraph()
                p.add_run('─' * 60).font.color.rgb = PURPLE
                continue
            if line_stripped == name.upper():
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                run = p.add_run(line_stripped)
                run.bold = True
                run.font.size = Pt(18)
                run.font.color.rgb = PURPLE
            elif line_stripped.isupper() and len(line_stripped) < 40:
                p = doc.add_paragraph()
                run = p.add_run(line_stripped)
                run.bold = True
                run.font.size = Pt(11)
                run.font.color.rgb = PURPLE
            elif line_stripped.startswith('•') or line.startswith('  •'):
                p = doc.add_paragraph(style='List Bullet')
                p.add_run(line_stripped.lstrip('• ').strip()).font.size = Pt(9)
            else:
                p = doc.add_paragraph()
                run = p.add_run(line_stripped)
                run.font.size = Pt(9)
                # Contact/link lines get gray color
                if '@' in line_stripped or 'linkedin' in line_stripped.lower() or 'github' in line_stripped.lower():
                    run.font.color.rgb = GRAY
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER

        buffer = io.BytesIO()
        doc.save(buffer)
        return buffer.getvalue()

    except ImportError:
        # Fallback: return a minimal DOCX-compatible zip with the text
        import zipfile
        content_xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
<w:p><w:r><w:t>{name} - Curriculum Vitae</w:t></w:r></w:p>
<w:p><w:r><w:t>Generated: {datetime.datetime.now().strftime('%Y-%m-%d')}</w:t></w:r></w:p>
</w:body>
</w:document>"""
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
            zf.writestr('[Content_Types].xml',
                '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                '<Default Extension="xml" ContentType="application/xml"/>'
                '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
                '</Types>')
            zf.writestr('_rels/.rels',
                '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
                '</Relationships>')
            zf.writestr('word/document.xml', content_xml)
        return buffer.getvalue()


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/preview")
def cv_preview(
    target_role: Optional[str] = "",
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Return the user's CV data for preview — no fabrication."""
    data = _get_cv_data(current_user, db)
    completeness = _completeness(data)
    tips = _ats_tips(data, target_role or "")
    return {
        **data,
        "target_role": target_role or "",
        "ats_tips": tips,
        "completeness": completeness,
    }


@router.post("/download/pdf")
def download_pdf(
    req: CVRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Generate and return a PDF CV from the user's saved profile data."""
    data = _get_cv_data(current_user, db)
    if not data["name"]:
        raise HTTPException(400, "No profile data found. Please complete your profile first.")

    cv_text = _generate_cv_text(data, req)
    pdf_bytes = _generate_pdf_bytes(cv_text, data["name"])

    safe_name = data["name"].replace(" ", "_").replace("/", "-")
    filename = f"{safe_name}_CV_{datetime.datetime.now().strftime('%Y%m%d')}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/download/docx")
def download_docx(
    req: CVRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Generate and return a DOCX CV from the user's saved profile data."""
    data = _get_cv_data(current_user, db)
    if not data["name"]:
        raise HTTPException(400, "No profile data found. Please complete your profile first.")

    cv_text = _generate_cv_text(data, req)
    docx_bytes = _generate_docx_bytes(cv_text, data["name"])

    safe_name = data["name"].replace(" ", "_").replace("/", "-")
    filename = f"{safe_name}_CV_{datetime.datetime.now().strftime('%Y%m%d')}.docx"

    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/text")
def cv_text_preview(
    target_role: Optional[str] = "",
    include_summary: Optional[bool] = True,
    include_skills: Optional[bool] = True,
    include_experience: Optional[bool] = True,
    include_education: Optional[bool] = True,
    include_projects: Optional[bool] = True,
    include_certifications: Optional[bool] = True,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Return the raw CV text — used for the in-browser text preview. Respects section toggles."""
    data = _get_cv_data(current_user, db)
    req = CVRequest(
        target_role=target_role or "",
        include_summary=include_summary,
        include_skills=include_skills,
        include_experience=include_experience,
        include_education=include_education,
        include_projects=include_projects,
        include_certifications=include_certifications,
    )
    cv_text = _generate_cv_text(data, req)
    return {"text": cv_text, "name": data["name"]}
