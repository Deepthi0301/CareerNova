from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import models, schemas, auth
from database import get_db

router = APIRouter(prefix="/api/profile", tags=["Profile"])


def _get_or_create_profile(user: models.User, db: Session) -> models.UserProfile:
    if not user.profile:
        profile = models.UserProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
        return profile
    return user.profile


@router.get("", response_model=schemas.FullProfileOut)
def get_profile(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(current_user, db)
    return schemas.FullProfileOut(
        user=schemas.UserOut.model_validate(current_user),
        profile=schemas.ProfileOut.model_validate(profile),
    )


@router.put("", response_model=schemas.FullProfileOut)
def update_profile(
    data: schemas.ProfileUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(current_user, db)

    # Update user full_name if provided
    if data.full_name is not None:
        current_user.full_name = data.full_name

    # Update profile fields
    update_fields = data.model_dump(exclude_none=True, exclude={"full_name"})
    for field, value in update_fields.items():
        if isinstance(value, list):
            # serialize pydantic models to dicts
            serialized = [v.model_dump() if hasattr(v, "model_dump") else v for v in value]
            setattr(profile, field, serialized)
        else:
            setattr(profile, field, value)

    db.commit()
    db.refresh(current_user)
    db.refresh(profile)

    return schemas.FullProfileOut(
        user=schemas.UserOut.model_validate(current_user),
        profile=schemas.ProfileOut.model_validate(profile),
    )


@router.delete("")
def delete_profile(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    """Reset profile data (keeps user account)."""
    profile = _get_or_create_profile(current_user, db)
    profile.phone = None
    profile.location = None
    profile.linkedin_url = None
    profile.github_url = None
    profile.portfolio_url = None
    profile.professional_summary = None
    profile.education = []
    profile.work_experience = []
    profile.technical_skills = []
    profile.soft_skills = []
    profile.projects = []
    profile.certifications = []
    db.commit()
    return {"message": "Profile data cleared"}
