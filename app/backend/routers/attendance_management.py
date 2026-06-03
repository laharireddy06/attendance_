import logging
from typing import List, Optional
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.attendance_management import AttendanceManagerService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/attendance", tags=["attendance_manager"])


class JoinSessionRequest(BaseModel):
    session_id: int


class CalculateRequest(BaseModel):
    session_id: int


class AttendanceLogResponse(BaseModel):
    id: int
    user_id: str
    session_id: int
    session_title: Optional[str] = None
    face_verified: Optional[bool] = None
    total_checks: Optional[int] = None
    present_checks: Optional[int] = None
    quiz_score: Optional[int] = None
    final_status: Optional[str] = None
    attendance_percentage: Optional[float] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SessionStatItem(BaseModel):
    id: int
    user_id: str
    session_title: Optional[str] = None
    face_verified: bool = False
    total_checks: int = 0
    present_checks: int = 0
    quiz_score: int = 0
    final_status: str = "in_progress"
    attendance_percentage: float = 0.0
    created_at: Optional[str] = None


@router.post("/join-session", response_model=AttendanceLogResponse)
async def join_session(
    data: JoinSessionRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Student joins a class session"""
    service = AttendanceManagerService(db)
    try:
        result = await service.join_session(data.session_id, str(current_user.id))
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error joining session: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/calculate", response_model=AttendanceLogResponse)
async def calculate_attendance(
    data: CalculateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Calculate final attendance for current user in a session"""
    service = AttendanceManagerService(db)
    try:
        result = await service.calculate_attendance(data.session_id, str(current_user.id))
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error calculating attendance: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/session-stats/{session_id}", response_model=List[SessionStatItem])
async def get_session_stats(
    session_id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get attendance stats for all students in a session (teacher view)"""
    service = AttendanceManagerService(db)
    try:
        result = await service.get_session_stats(session_id)
        return result
    except Exception as e:
        logger.error(f"Error getting session stats: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))