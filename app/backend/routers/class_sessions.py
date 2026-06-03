import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel, validator
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.class_sessions import ClassSessionsService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/class_sessions", tags=["class_sessions"])


# ---------- Pydantic Schemas ----------
class QuizScheduleItem(BaseModel):
    question: str
    options: List[str]
    correctIndex: int
    timestampSeconds: int
    type: str = 'attention'
    topic: Optional[str] = None


class Class_sessionsData(BaseModel):
    """Entity data schema (for create/update)"""
    title: str
    description: Optional[str] = None
    duration_minutes: int
    check_interval_seconds: Optional[int] = None
    video_url: Optional[str] = None
    scheduled_quizzes: Optional[List[QuizScheduleItem]] = None
    status: str
    created_at: Optional[datetime] = None

    @validator('video_url')
    def validate_video_url(cls, value: Optional[str]) -> Optional[str]:
        # Allow empty string or None and normalize to None
        if value in (None, ""):
            return None
        # Basic scheme check
        if not (value.startswith("http://") or value.startswith("https://")):
            raise ValueError('Video URL must use http or https')
        return value


class Class_sessionsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    title: Optional[str] = None
    description: Optional[str] = None
    duration_minutes: Optional[int] = None
    check_interval_seconds: Optional[int] = None
    video_url: Optional[str] = None
    scheduled_quizzes: Optional[List[QuizScheduleItem]] = None
    status: Optional[str] = None
    created_at: Optional[datetime] = None

    @validator('video_url')
    def validate_video_url(cls, value: Optional[str]) -> Optional[str]:
        if value in (None, ""):
            return None
        if not (value.startswith("http://") or value.startswith("https://")):
            raise ValueError('Video URL must use http or https')
        return value


class Class_sessionsResponse(BaseModel):
    """Entity response schema"""
    id: int
    user_id: str
    title: str
    description: Optional[str] = None
    duration_minutes: int
    check_interval_seconds: Optional[int] = None
    video_url: Optional[str] = None
    scheduled_quizzes: Optional[List[QuizScheduleItem]] = None
    status: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Class_sessionsListResponse(BaseModel):
    """List response schema"""
    items: List[Class_sessionsResponse]
    total: int
    skip: int
    limit: int


class Class_sessionsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Class_sessionsData]


class Class_sessionsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Class_sessionsUpdateData


class Class_sessionsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Class_sessionsBatchUpdateItem]


class Class_sessionsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Class_sessionsListResponse)
async def query_class_sessionss(
    query: str = Query(None, description="Query conditions (JSON string)"),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query class_sessionss with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying class_sessionss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = ClassSessionsService(db)
    try:
        # Parse query JSON if provided
        query_dict = None
        if query:
            try:
                query_dict = json.loads(query)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid query JSON format")
        
        result = await service.get_list(
            skip=skip, 
            limit=limit,
            query_dict=query_dict,
            sort=sort,
            user_id=str(current_user.id),
        )
        logger.debug(f"Found {result['total']} class_sessionss")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error querying class_sessionss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Class_sessionsListResponse)
async def query_class_sessionss_all(
    query: str = Query(None, description="Query conditions (JSON string)"),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query class_sessionss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying class_sessionss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = ClassSessionsService(db)
    try:
        # Parse query JSON if provided
        query_dict = None
        if query:
            try:
                query_dict = json.loads(query)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid query JSON format")

        result = await service.get_list(
            skip=skip,
            limit=limit,
            query_dict=query_dict,
            sort=sort
        )
        logger.debug(f"Found {result['total']} class_sessionss")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error querying class_sessionss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Class_sessionsResponse)
async def get_class_sessions(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single class_sessions by ID (user can only see their own records)"""
    logger.debug(f"Fetching class_sessions with id: {id}, fields={fields}")
    
    service = ClassSessionsService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Class_sessions with id {id} not found")
            raise HTTPException(status_code=404, detail="Class_sessions not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching class_sessions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Class_sessionsResponse, status_code=201)
async def create_class_sessions(
    data: Class_sessionsData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new class_sessions"""
    logger.debug(f"Creating new class_sessions with data: {data}")
    
    service = ClassSessionsService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create class_sessions")
        
        logger.info(f"Class_sessions created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating class_sessions: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating class_sessions: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Class_sessionsResponse], status_code=201)
async def create_class_sessionss_batch(
    request: Class_sessionsBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple class_sessionss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} class_sessionss")
    
    service = ClassSessionsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} class_sessionss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Class_sessionsResponse])
async def update_class_sessionss_batch(
    request: Class_sessionsBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple class_sessionss in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} class_sessionss")
    
    service = ClassSessionsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} class_sessionss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Class_sessionsResponse)
async def update_class_sessions(
    id: int,
    data: Class_sessionsUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing class_sessions (requires ownership)"""
    logger.debug(f"Updating class_sessions {id} with data: {data}")

    service = ClassSessionsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Class_sessions with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Class_sessions not found")
        
        logger.info(f"Class_sessions {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating class_sessions {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating class_sessions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_class_sessionss_batch(
    request: Class_sessionsBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple class_sessionss by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} class_sessionss")
    
    service = ClassSessionsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} class_sessionss successfully")
        return {"message": f"Successfully deleted {deleted_count} class_sessionss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_class_sessions(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single class_sessions by ID (requires ownership)"""
    logger.debug(f"Deleting class_sessions with id: {id}")
    
    service = ClassSessionsService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Class_sessions with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Class_sessions not found")
        
        logger.info(f"Class_sessions {id} deleted successfully")
        return {"message": "Class_sessions deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting class_sessions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")