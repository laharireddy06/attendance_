import logging
from typing import Dict, Any, List, Optional
from datetime import datetime

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from models.attendance_logs import Attendance_logs
from models.presence_events import Presence_events
from models.class_sessions import Class_sessions

logger = logging.getLogger(__name__)


class AttendanceManagerService:
    """Custom service for attendance calculation and session management"""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def join_session(self, session_id: int, user_id: str) -> Optional[Attendance_logs]:
        """Student joins a class session, creates attendance_log entry"""
        try:
            # Check if session exists
            session_query = select(Class_sessions).where(Class_sessions.id == session_id)
            session_result = await self.db.execute(session_query)
            session = session_result.scalar_one_or_none()
            if not session:
                raise ValueError("Session not found")

            # Check if already joined
            existing = await self.db.execute(
                select(Attendance_logs).where(
                    Attendance_logs.session_id == session_id,
                    Attendance_logs.user_id == user_id
                )
            )
            existing_log = existing.scalar_one_or_none()
            if existing_log:
                return existing_log

            # Create new attendance log
            log = Attendance_logs(
                user_id=user_id,
                session_id=session_id,
                session_title=session.title,
                face_verified=False,
                total_checks=0,
                present_checks=0,
                quiz_score=0,
                final_status="in_progress",
                attendance_percentage=0.0,
                created_at=datetime.now()
            )
            self.db.add(log)
            await self.db.commit()
            await self.db.refresh(log)
            return log
        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error joining session: {str(e)}")
            raise

    async def calculate_attendance(self, session_id: int, user_id: str) -> Optional[Attendance_logs]:
        """Calculate final attendance for a student in a session"""
        try:
            # Get the attendance log
            log_query = select(Attendance_logs).where(
                Attendance_logs.session_id == session_id,
                Attendance_logs.user_id == user_id
            )
            log_result = await self.db.execute(log_query)
            log = log_result.scalar_one_or_none()
            if not log:
                raise ValueError("Attendance log not found")

            # Count presence events
            events_query = select(Presence_events).where(
                Presence_events.session_id == session_id,
                Presence_events.user_id == user_id
            )
            events_result = await self.db.execute(events_query)
            events = events_result.scalars().all()

            total_checks = 0
            present_checks = 0
            quiz_answered = 0
            face_verified = False

            for event in events:
                if event.event_type in ("face_detected", "face_lost"):
                    total_checks += 1
                    if event.event_type == "face_detected":
                        present_checks += 1
                        face_verified = True
                elif event.event_type in ("quiz_correct", "quiz_wrong", "quiz_answered"):
                    total_checks += 1
                    quiz_answered += 1
                    if event.event_type == "quiz_correct":
                        present_checks += 1
                elif event.event_type == "action_completed":
                    # keep this event for manual auditing if needed
                    pass

            attendance_pct = (present_checks / total_checks * 100) if total_checks > 0 else 0.0

            # Determine final status
            if attendance_pct >= 75 and quiz_answered > 0:
                final_status = "present"
            elif attendance_pct >= 50 or quiz_answered > 0:
                final_status = "partial"
            else:
                final_status = "absent"

            # Update log
            log.face_verified = face_verified
            log.total_checks = total_checks
            log.present_checks = present_checks
            log.quiz_score = quiz_answered
            log.final_status = final_status
            log.attendance_percentage = round(attendance_pct, 1)

            await self.db.commit()
            await self.db.refresh(log)
            return log
        except Exception as e:
            await self.db.rollback()
            logger.error(f"Error calculating attendance: {str(e)}")
            raise

    async def get_session_stats(self, session_id: int) -> List[Dict[str, Any]]:
        """Get aggregated attendance stats for all students in a session"""
        try:
            logs_query = select(Attendance_logs).where(
                Attendance_logs.session_id == session_id
            )
            logs_result = await self.db.execute(logs_query)
            logs = logs_result.scalars().all()

            stats = []
            for log in logs:
                stats.append({
                    "id": log.id,
                    "user_id": log.user_id,
                    "session_title": log.session_title,
                    "face_verified": log.face_verified or False,
                    "total_checks": log.total_checks or 0,
                    "present_checks": log.present_checks or 0,
                    "quiz_score": log.quiz_score or 0,
                    "final_status": log.final_status or "in_progress",
                    "attendance_percentage": log.attendance_percentage or 0.0,
                    "created_at": log.created_at.isoformat() if log.created_at else None,
                })
            return stats
        except Exception as e:
            logger.error(f"Error getting session stats: {str(e)}")
            raise