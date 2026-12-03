from pydantic import BaseModel, EmailStr, field_validator, ConfigDict
from typing import Optional, List, Any
from datetime import datetime


# ── Auth Schemas ─────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    is_active: bool
    created_at: Optional[datetime] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PasswordChange(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class PasswordReset(BaseModel):
    email: EmailStr


# ── Profile Schemas ───────────────────────────────────────────────────────────

class EducationItem(BaseModel):
    institution: str
    degree: str
    field: Optional[str] = ""
    start_year: Optional[str] = ""
    end_year: Optional[str] = ""
    gpa: Optional[str] = ""
    description: Optional[str] = ""


class WorkExperienceItem(BaseModel):
    company: str
    title: str
    location: Optional[str] = ""
    start_date: Optional[str] = ""
    end_date: Optional[str] = ""
    current: Optional[bool] = False
    description: Optional[str] = ""


class ProjectItem(BaseModel):
    name: str
    description: Optional[str] = ""
    tech_stack: Optional[List[str]] = []
    url: Optional[str] = ""
    github_url: Optional[str] = ""
    start_date: Optional[str] = ""
    end_date: Optional[str] = ""


class CertificationItem(BaseModel):
    name: str
    issuer: Optional[str] = ""
    date: Optional[str] = ""
    expiry: Optional[str] = ""
    credential_id: Optional[str] = ""
    url: Optional[str] = ""


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    professional_summary: Optional[str] = None
    education: Optional[List[EducationItem]] = None
    work_experience: Optional[List[WorkExperienceItem]] = None
    technical_skills: Optional[List[str]] = None
    soft_skills: Optional[List[str]] = None
    projects: Optional[List[ProjectItem]] = None
    certifications: Optional[List[CertificationItem]] = None


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    phone: Optional[str] = None
    location: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    avatar_url: Optional[str] = None
    professional_summary: Optional[str] = None
    education: Optional[List[Any]] = []
    work_experience: Optional[List[Any]] = []
    technical_skills: Optional[List[str]] = []
    soft_skills: Optional[List[str]] = []
    projects: Optional[List[Any]] = []
    certifications: Optional[List[Any]] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class FullProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user: UserOut
    profile: Optional[ProfileOut] = None


# ── Resume Schemas ────────────────────────────────────────────────────────────

class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    file_name: str
    file_size: Optional[int] = None
    file_format: Optional[str] = None
    is_primary: bool
    label: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class ResumeUpdate(BaseModel):
    label: Optional[str] = None
    is_primary: Optional[bool] = None


# ── Parser / ATS Schemas ──────────────────────────────────────────────────────

class ParsedResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    resume_id: Optional[int] = None
    raw_text: Optional[str] = None
    file_name: Optional[str] = None
    parser_type: Optional[str] = None
    extracted_data: Optional[Any] = None
    ats_score: Optional[int] = None
    ats_breakdown: Optional[Any] = None
    ats_recommendations: Optional[Any] = None
    ats_stats: Optional[Any] = None
    is_verified: Optional[bool] = False
    verified_data: Optional[Any] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class ParsedResumeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    file_name: Optional[str] = None
    parser_type: Optional[str] = None
    ats_score: Optional[int] = None
    is_verified: Optional[bool] = False
    created_at: Optional[datetime] = None
