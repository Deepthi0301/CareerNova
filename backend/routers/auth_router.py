from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from datetime import timedelta
import models, schemas, auth
from database import get_db
from config import settings

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=schemas.TokenResponse, status_code=201)
def register(user_data: schemas.UserRegister, db: Session = Depends(get_db)):
    try:
        # Check duplicate email
        if db.query(models.User).filter(models.User.email == user_data.email).first():
            raise HTTPException(status_code=400, detail="Email already registered")

        user = models.User(
            email=user_data.email,
            hashed_password=auth.hash_password(user_data.password),
            full_name=user_data.full_name,
            is_active=True,
        )
        db.add(user)
        db.flush()  # get user.id

        # Auto-create empty profile (only if one doesn't already exist)
        existing_profile = db.query(models.UserProfile).filter(
            models.UserProfile.user_id == user.id
        ).first()
        if not existing_profile:
            profile = models.UserProfile(user_id=user.id)
            db.add(profile)
        db.commit()
        db.refresh(user)

        token = auth.create_access_token({"sub": str(user.id)})
        return schemas.TokenResponse(
            access_token=token,
            user=schemas.UserOut.model_validate(user),
        )
    except HTTPException:
        raise
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Registration failed: {str(e)}")


@router.post("/login", response_model=schemas.TokenResponse)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    token = auth.create_access_token({"sub": str(user.id)})
    return schemas.TokenResponse(
        access_token=token,
        user=schemas.UserOut.model_validate(user),
    )


@router.post("/login/json", response_model=schemas.TokenResponse)
def login_json(credentials: schemas.UserLogin, db: Session = Depends(get_db)):
    """JSON body login (for frontend fetch calls)."""
    user = db.query(models.User).filter(models.User.email == credentials.email).first()
    if not user or not auth.verify_password(credentials.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    token = auth.create_access_token({"sub": str(user.id)})
    return schemas.TokenResponse(
        access_token=token,
        user=schemas.UserOut.model_validate(user),
    )


@router.get("/me", response_model=schemas.UserOut)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


@router.put("/change-password")
def change_password(
    data: schemas.PasswordChange,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    if not auth.verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    current_user.hashed_password = auth.hash_password(data.new_password)
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/reset-password")
def reset_password(data: schemas.PasswordReset, db: Session = Depends(get_db)):
    """In a real app this would send a reset email. Here we return a mock token."""
    user = db.query(models.User).filter(models.User.email == data.email).first()
    # Always return success to avoid email enumeration
    return {"message": "If that email is registered, a reset link has been sent."}

