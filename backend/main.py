from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from database import Base, engine
from config import settings
from routers import auth_router, profile_router, resume_router, parser_router, jobs_router, skills_router, mentor_router, interview_router, cv_builder_router, applications_router

# Ensure upload dir exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

app = FastAPI(
    title=settings.APP_NAME,
    description="AI-Powered Career Platform — REST API",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS — allow Vite dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth_router.router)
app.include_router(profile_router.router)
app.include_router(resume_router.router)
app.include_router(parser_router.router)
app.include_router(jobs_router.router)
app.include_router(skills_router.router)
app.include_router(mentor_router.router)
app.include_router(interview_router.router)
app.include_router(cv_builder_router.router)
app.include_router(applications_router.router)


@app.on_event("startup")
def on_startup():
    """Create tables on startup — not at import time, so tests can override engine first."""
    from database import Base, engine as db_engine
    Base.metadata.create_all(bind=db_engine)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.APP_NAME}
