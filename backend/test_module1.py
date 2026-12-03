"""
Module 1 Tests — CareerNova
Tests: registration, login, profile CRUD, resume upload/download/delete
Run: python -m pytest test_module1.py -v
"""
import pytest
import os
import io
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# ── Override DATABASE_URL BEFORE importing anything that uses it ──────────
os.chdir(os.path.dirname(os.path.abspath(__file__)))

TEST_DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "test_temp.db")
TEST_DB_URL = f"sqlite:///{TEST_DB_PATH}"

# Always start with a fresh database so tests are idempotent
if os.path.exists(TEST_DB_PATH):
    os.remove(TEST_DB_PATH)

os.environ["DATABASE_URL"] = TEST_DB_URL   # read by config.py before engine creation

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Patch database module to use SQLite
import database
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
database.engine = test_engine
TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
database.SessionLocal = TestSessionLocal

# Now safe to import app (engine already patched)
from database import Base, get_db
from main import app

Base.metadata.create_all(bind=test_engine)


def override_get_db():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)

TEST_EMAIL = "test@careernova.ai"
TEST_PASSWORD = "SecurePass123"
TEST_NAME = "Test User"
_token = None


# ── Helpers ───────────────────────────────────────────────────────────────
def auth_headers():
    return {"Authorization": f"Bearer {_token}"}


# ── 1. Registration ───────────────────────────────────────────────────────
class TestRegistration:
    def test_register_success(self):
        global _token
        resp = client.post("/api/auth/register", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "full_name": TEST_NAME,
        })
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert "access_token" in data
        assert data["user"]["email"] == TEST_EMAIL
        _token = data["access_token"]

    def test_register_duplicate_email(self):
        resp = client.post("/api/auth/register", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "full_name": TEST_NAME,
        })
        assert resp.status_code == 400
        assert "already registered" in resp.json()["detail"]

    def test_register_weak_password(self):
        resp = client.post("/api/auth/register", json={
            "email": "new@test.com",
            "password": "123",
            "full_name": "Weak Pass",
        })
        assert resp.status_code == 422

    def test_register_invalid_email(self):
        resp = client.post("/api/auth/register", json={
            "email": "not-an-email",
            "password": TEST_PASSWORD,
            "full_name": "Bad Email",
        })
        assert resp.status_code == 422


# ── 2. Login ──────────────────────────────────────────────────────────────
class TestLogin:
    def test_login_json_success(self):
        global _token
        resp = client.post("/api/auth/login/json", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
        })
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert "access_token" in data
        _token = data["access_token"]

    def test_login_wrong_password(self):
        resp = client.post("/api/auth/login/json", json={
            "email": TEST_EMAIL,
            "password": "WrongPassword!",
        })
        assert resp.status_code == 401

    def test_login_nonexistent_user(self):
        resp = client.post("/api/auth/login/json", json={
            "email": "ghost@test.com",
            "password": TEST_PASSWORD,
        })
        assert resp.status_code == 401

    def test_get_me(self):
        resp = client.get("/api/auth/me", headers=auth_headers())
        assert resp.status_code == 200
        assert resp.json()["email"] == TEST_EMAIL

    def test_get_me_no_token(self):
        resp = client.get("/api/auth/me")
        assert resp.status_code == 401


# ── 3. Profile ────────────────────────────────────────────────────────────
class TestProfile:
    def test_get_profile_empty(self):
        resp = client.get("/api/profile", headers=auth_headers())
        assert resp.status_code == 200
        data = resp.json()
        assert data["user"]["email"] == TEST_EMAIL
        assert data["profile"] is not None

    def test_update_personal_info(self):
        resp = client.put("/api/profile", headers=auth_headers(), json={
            "full_name": "Updated Name",
            "phone": "+1-555-0100",
            "location": "San Francisco, CA",
            "linkedin_url": "https://linkedin.com/in/testuser",
            "github_url": "https://github.com/testuser",
            "professional_summary": "Passionate software engineer with 3 years of experience.",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["user"]["full_name"] == "Updated Name"
        assert data["profile"]["phone"] == "+1-555-0100"
        assert data["profile"]["location"] == "San Francisco, CA"

    def test_update_skills(self):
        resp = client.put("/api/profile", headers=auth_headers(), json={
            "technical_skills": ["Python", "React", "FastAPI", "PostgreSQL"],
            "soft_skills": ["Leadership", "Communication", "Problem Solving"],
        })
        assert resp.status_code == 200
        data = resp.json()
        assert "Python" in data["profile"]["technical_skills"]
        assert "Leadership" in data["profile"]["soft_skills"]

    def test_update_education(self):
        resp = client.put("/api/profile", headers=auth_headers(), json={
            "education": [{
                "institution": "MIT",
                "degree": "Bachelor of Science",
                "field": "Computer Science",
                "start_year": "2018",
                "end_year": "2022",
                "gpa": "3.9",
            }]
        })
        assert resp.status_code == 200
        edu = resp.json()["profile"]["education"]
        assert len(edu) == 1
        assert edu[0]["institution"] == "MIT"

    def test_update_work_experience(self):
        resp = client.put("/api/profile", headers=auth_headers(), json={
            "work_experience": [{
                "company": "Google",
                "title": "Software Engineer",
                "location": "Mountain View, CA",
                "start_date": "2022-07",
                "end_date": "",
                "current": True,
                "description": "Working on Search infrastructure.",
            }]
        })
        assert resp.status_code == 200
        exp = resp.json()["profile"]["work_experience"]
        assert exp[0]["company"] == "Google"

    def test_update_projects(self):
        resp = client.put("/api/profile", headers=auth_headers(), json={
            "projects": [{
                "name": "CareerNova",
                "description": "AI career platform",
                "tech_stack": ["React", "FastAPI", "PostgreSQL"],
                "github_url": "https://github.com/testuser/careernova",
            }]
        })
        assert resp.status_code == 200
        proj = resp.json()["profile"]["projects"]
        assert proj[0]["name"] == "CareerNova"

    def test_update_certifications(self):
        resp = client.put("/api/profile", headers=auth_headers(), json={
            "certifications": [{
                "name": "AWS Solutions Architect",
                "issuer": "Amazon Web Services",
                "date": "2024-01",
                "credential_id": "AWS-123456",
            }]
        })
        assert resp.status_code == 200
        certs = resp.json()["profile"]["certifications"]
        assert certs[0]["name"] == "AWS Solutions Architect"

    def test_profile_unauthorized(self):
        resp = client.get("/api/profile")
        assert resp.status_code == 401

    def test_change_password(self):
        resp = client.put("/api/auth/change-password", headers=auth_headers(), json={
            "current_password": TEST_PASSWORD,
            "new_password": "NewSecurePass456",
        })
        assert resp.status_code == 200
        # Change back
        client.put("/api/auth/change-password", headers=auth_headers(), json={
            "current_password": "NewSecurePass456",
            "new_password": TEST_PASSWORD,
        })

    def test_change_password_wrong_current(self):
        resp = client.put("/api/auth/change-password", headers=auth_headers(), json={
            "current_password": "WrongCurrent!",
            "new_password": "NewPass123!",
        })
        assert resp.status_code == 400


# ── 4. Resume Upload / Download / Delete ─────────────────────────────────
class TestResume:
    _resume_id = None

    def _make_pdf(self):
        return io.BytesIO(b"%PDF-1.4 fake pdf content for testing purposes")

    def test_upload_resume_pdf(self):
        pdf = self._make_pdf()
        resp = client.post(
            "/api/resumes",
            headers=auth_headers(),
            files={"file": ("my_resume.pdf", pdf, "application/pdf")},
            data={"label": "Software Engineer CV"},
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert data["file_name"] == "my_resume.pdf"
        assert data["file_format"] == "pdf"
        assert data["label"] == "Software Engineer CV"
        TestResume._resume_id = data["id"]

    def test_upload_resume_invalid_type(self):
        resp = client.post(
            "/api/resumes",
            headers=auth_headers(),
            files={"file": ("resume.txt", io.BytesIO(b"plain text"), "text/plain")},
        )
        assert resp.status_code == 400

    def test_list_resumes(self):
        resp = client.get("/api/resumes", headers=auth_headers())
        assert resp.status_code == 200
        resumes = resp.json()
        assert len(resumes) >= 1
        assert any(r["id"] == TestResume._resume_id for r in resumes)

    def test_get_resume(self):
        resp = client.get(f"/api/resumes/{TestResume._resume_id}", headers=auth_headers())
        assert resp.status_code == 200
        assert resp.json()["id"] == TestResume._resume_id

    def test_update_resume_label(self):
        resp = client.put(
            f"/api/resumes/{TestResume._resume_id}",
            headers=auth_headers(),
            json={"label": "Updated Label", "is_primary": True},
        )
        assert resp.status_code == 200
        assert resp.json()["label"] == "Updated Label"
        assert resp.json()["is_primary"] is True

    def test_download_resume(self):
        resp = client.get(f"/api/resumes/{TestResume._resume_id}/download", headers=auth_headers())
        assert resp.status_code == 200
        assert resp.headers["content-type"].startswith("application/pdf")

    def test_cannot_access_other_user_resume(self):
        # Register second user
        client.post("/api/auth/register", json={
            "email": "other@test.com",
            "password": "OtherPass123",
            "full_name": "Other User",
        })
        resp2 = client.post("/api/auth/login/json", json={"email": "other@test.com", "password": "OtherPass123"})
        other_token = resp2.json()["access_token"]
        # Try to access first user's resume
        resp = client.get(
            f"/api/resumes/{TestResume._resume_id}",
            headers={"Authorization": f"Bearer {other_token}"},
        )
        assert resp.status_code == 404

    def test_delete_resume(self):
        resp = client.delete(f"/api/resumes/{TestResume._resume_id}", headers=auth_headers())
        assert resp.status_code == 200
        # Confirm deleted
        resp2 = client.get(f"/api/resumes/{TestResume._resume_id}", headers=auth_headers())
        assert resp2.status_code == 404


# ── Cleanup ───────────────────────────────────────────────────────────────
def teardown_module(module):
    test_db = "./test_temp.db"
    if os.path.exists(test_db):
        try:
            os.remove(test_db)
        except PermissionError:
            pass  # Windows file lock — will be cleaned next run
