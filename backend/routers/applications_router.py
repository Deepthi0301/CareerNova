"""
applications_router.py – Track internship and job applications.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import models, auth
from database import get_db

router = APIRouter(prefix="/api/applications", tags=["Applications"])


class ApplyRequest(BaseModel):
    listing_id: int
    listing_type: str   # "internship" or "job"
    title: str
    company: str
    location: Optional[str] = ""
    stipend: Optional[str] = ""


class StatusUpdate(BaseModel):
    status: str


@router.post("", status_code=201)
def apply(
    req: ApplyRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Apply to an internship or job. Prevents duplicate applications."""
    existing = db.query(models.Application).filter(
        models.Application.user_id == current_user.id,
        models.Application.listing_id == req.listing_id,
        models.Application.listing_type == req.listing_type,
    ).first()
    if existing:
        raise HTTPException(409, "You have already applied to this listing.")

    app = models.Application(
        user_id=current_user.id,
        listing_id=req.listing_id,
        listing_type=req.listing_type,
        title=req.title,
        company=req.company,
        location=req.location or "",
        stipend=req.stipend or "",
        status="Applied",
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    return {
        "id": app.id,
        "listing_id": app.listing_id,
        "listing_type": app.listing_type,
        "title": app.title,
        "company": app.company,
        "location": app.location,
        "stipend": app.stipend,
        "applied_at": app.applied_at.isoformat() if app.applied_at else None,
        "status": app.status,
    }


@router.get("")
def list_applications(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """List all applications for the current user."""
    apps = db.query(models.Application).filter(
        models.Application.user_id == current_user.id
    ).order_by(models.Application.applied_at.desc()).all()
    return [
        {
            "id": a.id,
            "listing_id": a.listing_id,
            "listing_type": a.listing_type,
            "title": a.title,
            "company": a.company,
            "location": a.location,
            "stipend": a.stipend,
            "applied_at": a.applied_at.isoformat() if a.applied_at else None,
            "status": a.status,
        }
        for a in apps
    ]


@router.get("/applied-ids")
def get_applied_ids(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Return set of already-applied listing IDs for quick frontend checks."""
    apps = db.query(models.Application).filter(
        models.Application.user_id == current_user.id
    ).all()
    return {
        "internship": [a.listing_id for a in apps if a.listing_type == "internship"],
        "job": [a.listing_id for a in apps if a.listing_type == "job"],
    }


@router.put("/{app_id}/status")
def update_status(
    app_id: int,
    req: StatusUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Update application status."""
    valid = {"Applied", "Interview", "Rejected", "Offered", "Withdrawn"}
    if req.status not in valid:
        raise HTTPException(400, f"Invalid status. Must be one of: {', '.join(valid)}")
    app = db.query(models.Application).filter(
        models.Application.id == app_id,
        models.Application.user_id == current_user.id,
    ).first()
    if not app:
        raise HTTPException(404, "Application not found.")
    app.status = req.status
    db.commit()
    return {"id": app.id, "status": app.status}


@router.delete("/{app_id}")
def withdraw(
    app_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Withdraw (delete) an application."""
    app = db.query(models.Application).filter(
        models.Application.id == app_id,
        models.Application.user_id == current_user.id,
    ).first()
    if not app:
        raise HTTPException(404, "Application not found.")
    db.delete(app)
    db.commit()
    return {"message": "Application withdrawn."}
