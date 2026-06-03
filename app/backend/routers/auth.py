from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from core.database import get_db
from dependencies.auth import get_current_user
from models.auth import User
from schemas.auth import UserResponse
from services.auth_jwt import hash_password, verify_password, create_token
import uuid

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str = ""
    role: str = "student"


class LoginRequest(BaseModel):
    email: str
    password: str


@router.post("/register")
async def register(user: RegisterRequest, db: AsyncSession = Depends(get_db)):
    # Check if user already exists
    result = await db.execute(select(User).where(User.email == user.email))
    existing_user = result.scalar_one_or_none()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User already exists"
        )

    # Create new user
    new_user = User(
        id=str(uuid.uuid4()),
        email=user.email,
        name=user.full_name,
        role=user.role,
        hashed_password=hash_password(user.password)
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    return {"message": "User created successfully", "id": new_user.id}


@router.post("/login")
async def login(user: LoginRequest, db: AsyncSession = Depends(get_db)):
    # Find user in database
    result = await db.execute(select(User).where(User.email == user.email))
    db_user = result.scalar_one_or_none()

    if not db_user:
        raise HTTPException(status_code=400, detail="Invalid user")

    if not verify_password(user.password, db_user.hashed_password):
        raise HTTPException(status_code=400, detail="Wrong password")

    token = create_token({"sub": db_user.email})

    return {
        "access_token": token,
        "token_type": "bearer"
    }


@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(current_user: UserResponse = Depends(get_current_user)):
    return current_user


@router.post("/refresh")
async def refresh_access_token(current_user: UserResponse = Depends(get_current_user)):
    new_token = create_token({"sub": current_user.email})
    return {
        "access_token": new_token,
        "token_type": "bearer"
    }