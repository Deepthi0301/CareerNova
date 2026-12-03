import os
import uuid
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List
import models, schemas, auth
from database import get_db
from config import settings

router = APIRouter(prefix="/api/resumes", tags=["Resumes"])

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", settings.UPLOAD_DIR)
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED_CONTENT_TYPES = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/msword": "doc",
}


@router.get("", response_model=List[schemas.ResumeOut])
def list_resumes(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.Resume).filter(models.Resume.user_id == current_user.id).all()


@router.post("", response_model=schemas.ResumeOut, status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    label: str = Form(default=""),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    # Validate file type
    ext = None
    if file.content_type in ALLOWED_CONTENT_TYPES:
        ext = ALLOWED_CONTENT_TYPES[file.content_type]
    else:
        # fallback: check filename extension
        fname_lower = (file.filename or "").lower()
        if fname_lower.endswith(".pdf"):
            ext = "pdf"
        elif fname_lower.endswith(".docx"):
            ext = "docx"
        else:
            raise HTTPException(status_code=400, detail="Only PDF and DOCX files are allowed")

    # Read and check size
    contents = await file.read()
    size_mb = len(contents) / (1024 * 1024)
    if size_mb > settings.MAX_UPLOAD_SIZE_MB:
        raise HTTPException(status_code=413, detail=f"File too large. Maximum size is {settings.MAX_UPLOAD_SIZE_MB} MB")

    # Save file with UUID name
    stored_name = f"{uuid.uuid4()}.{ext}"
    file_path = os.path.join(UPLOAD_DIR, stored_name)
    async with aiofiles.open(file_path, "wb") as f:
        await f.write(contents)

    # Save to DB
    resume = models.Resume(
        user_id=current_user.id,
        file_name=file.filename,
        stored_name=stored_name,
        file_path=file_path,
        file_size=len(contents),
        file_format=ext,
        label=label or file.filename,
        is_primary=False,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


@router.get("/{resume_id}", response_model=schemas.ResumeOut)
def get_resume(
    resume_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(models.Resume).filter(
        models.Resume.id == resume_id,
        models.Resume.user_id == current_user.id,
    ).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume


@router.get("/{resume_id}/download")
def download_resume(
    resume_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(models.Resume).filter(
        models.Resume.id == resume_id,
        models.Resume.user_id == current_user.id,
    ).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    if not os.path.exists(resume.file_path):
        raise HTTPException(status_code=404, detail="File not found on disk")

    media_types = {"pdf": "application/pdf", "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
    return FileResponse(
        path=resume.file_path,
        filename=resume.file_name,
        media_type=media_types.get(resume.file_format, "application/octet-stream"),
    )


@router.put("/{resume_id}", response_model=schemas.ResumeOut)
def update_resume(
    resume_id: int,
    data: schemas.ResumeUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(models.Resume).filter(
        models.Resume.id == resume_id,
        models.Resume.user_id == current_user.id,
    ).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    if data.label is not None:
        resume.label = data.label
    if data.is_primary is not None:
        # Unset other primaries first
        if data.is_primary:
            db.query(models.Resume).filter(
                models.Resume.user_id == current_user.id,
                models.Resume.id != resume_id,
            ).update({"is_primary": False})
        resume.is_primary = data.is_primary

    db.commit()
    db.refresh(resume)
    return resume


@router.delete("/{resume_id}")
def delete_resume(
    resume_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(models.Resume).filter(
        models.Resume.id == resume_id,
        models.Resume.user_id == current_user.id,
    ).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    # Delete file from disk
    if os.path.exists(resume.file_path):
        os.remove(resume.file_path)

    db.delete(resume)
    db.commit()
    return {"message": "Resume deleted successfully"}
