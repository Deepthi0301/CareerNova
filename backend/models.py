from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    resumes = relationship("Resume", back_populates="user", cascade="all, delete-orphan")
    parsed_resumes = relationship("ParsedResume", back_populates="user", cascade="all, delete-orphan")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)

    # Personal info
    phone = Column(String(50))
    location = Column(String(255))
    linkedin_url = Column(String(500))
    github_url = Column(String(500))
    portfolio_url = Column(String(500))
    avatar_url = Column(String(500))
    professional_summary = Column(Text)

    # Structured JSON fields
    education = Column(JSON, default=list)       # [{institution, degree, field, start, end, gpa, description}]
    work_experience = Column(JSON, default=list) # [{company, title, location, start, end, current, description}]
    technical_skills = Column(JSON, default=list) # ["Python", "React", ...]
    soft_skills = Column(JSON, default=list)      # ["Leadership", ...]
    projects = Column(JSON, default=list)         # [{name, description, tech_stack, url, github_url, start, end}]
    certifications = Column(JSON, default=list)   # [{name, issuer, date, expiry, credential_id, url}]

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationship
    user = relationship("User", back_populates="profile")


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    file_name = Column(String(500), nullable=False)   # original filename
    stored_name = Column(String(500), nullable=False)  # uuid filename on disk
    file_path = Column(String(1000), nullable=False)
    file_size = Column(Integer)                        # bytes
    file_format = Column(String(10))                   # pdf / docx
    is_primary = Column(Boolean, default=False)
    label = Column(String(255))                        # e.g. "Software Engineer Resume"

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationship
    user = relationship("User", back_populates="resumes")


class ParsedResume(Base):
    __tablename__ = "parsed_resumes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    resume_id = Column(Integer, ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)

    # Raw extracted text
    raw_text = Column(Text)
    file_name = Column(String(500))

    # Parser type used: regex / llm / hybrid
    parser_type = Column(String(20), default="hybrid")

    # Structured extraction result (full JSON)
    extracted_data = Column(JSON)

    # ATS scoring
    ats_score = Column(Integer, default=0)
    ats_breakdown = Column(JSON)
    ats_recommendations = Column(JSON)
    ats_stats = Column(JSON)

    # User-verified/edited data
    is_verified = Column(Boolean, default=False)
    verified_data = Column(JSON)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="parsed_resumes")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    listing_id = Column(Integer, nullable=False)
    listing_type = Column(String(20), nullable=False)  # "internship" or "job"
    title = Column(String(500), nullable=False)
    company = Column(String(500), nullable=False)
    location = Column(String(255))
    stipend = Column(String(100))
    applied_at = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(String(50), default="Applied")  # Applied / Interview / Rejected / Offered

    user = relationship("User", backref="applications")
