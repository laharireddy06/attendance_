import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.attendance_logs import Attendance_logsService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/attendance_logs", tags=["attendance_logs"])


# ---------- Pydantic Schemas ----------
class Attendance_logsData(BaseModel):
    """Entity data schema (for create/update)"""
    session_id: int
    session_title: str = None
    face_verified: bool = None
    total_checks: int = None
    present_checks: int = None
    quiz_score: int = None
    final_status: str = None
    attendance_percentage: float = None
    created_at: Optional[datetime] = None


class Attendance_logsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    session_id: Optional[int] = None
    session_title: Optional[str] = None
    face_verified: Optional[bool] = None
    total_checks: Optional[int] = None
    present_checks: Optional[int] = None
    quiz_score: Optional[int] = None
    final_status: Optional[str] = None
    attendance_percentage: Optional[float] = None
    created_at: Optional[datetime] = None


class Attendance_logsResponse(BaseModel):
    """Entity response schema"""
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


class Attendance_logsListResponse(BaseModel):
    """List response schema"""
    items: List[Attendance_logsResponse]
    total: int
    skip: int
    limit: int


class Attendance_logsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Attendance_logsData]


class Attendance_logsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Attendance_logsUpdateData


class Attendance_logsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Attendance_logsBatchUpdateItem]


class Attendance_logsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Attendance_logsListResponse)
async def query_attendance_logss(
    query: str = Query(None, description="Query conditions (JSON string)"),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query attendance_logss with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying attendance_logss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Attendance_logsService(db)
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
        logger.debug(f"Found {result['total']} attendance_logss")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error querying attendance_logss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Attendance_logsListResponse)
async def query_attendance_logss_all(
    query: str = Query(None, description="Query conditions (JSON string)"),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query attendance_logss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying attendance_logss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Attendance_logsService(db)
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
        logger.debug(f"Found {result['total']} attendance_logss")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error querying attendance_logss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Attendance_logsResponse)
async def get_attendance_logs(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single attendance_logs by ID (user can only see their own records)"""
    logger.debug(f"Fetching attendance_logs with id: {id}, fields={fields}")
    
    service = Attendance_logsService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Attendance_logs with id {id} not found")
            raise HTTPException(status_code=404, detail="Attendance_logs not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching attendance_logs {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Attendance_logsResponse, status_code=201)
async def create_attendance_logs(
    data: Attendance_logsData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new attendance_logs"""
    logger.debug(f"Creating new attendance_logs with data: {data}")
    
    service = Attendance_logsService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create attendance_logs")
        
        logger.info(f"Attendance_logs created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating attendance_logs: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating attendance_logs: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Attendance_logsResponse], status_code=201)
async def create_attendance_logss_batch(
    request: Attendance_logsBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple attendance_logss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} attendance_logss")
    
    service = Attendance_logsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} attendance_logss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Attendance_logsResponse])
async def update_attendance_logss_batch(
    request: Attendance_logsBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple attendance_logss in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} attendance_logss")
    
    service = Attendance_logsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} attendance_logss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Attendance_logsResponse)
async def update_attendance_logs(
    id: int,
    data: Attendance_logsUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing attendance_logs (requires ownership)"""
    logger.debug(f"Updating attendance_logs {id} with data: {data}")

    service = Attendance_logsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Attendance_logs with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Attendance_logs not found")
        
        logger.info(f"Attendance_logs {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating attendance_logs {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating attendance_logs {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_attendance_logss_batch(
    request: Attendance_logsBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple attendance_logss by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} attendance_logss")
    
    service = Attendance_logsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} attendance_logss successfully")
        return {"message": f"Successfully deleted {deleted_count} attendance_logss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_attendance_logs(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single attendance_logs by ID (requires ownership)"""
    logger.debug(f"Deleting attendance_logs with id: {id}")
    
    service = Attendance_logsService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Attendance_logs with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Attendance_logs not found")
        
        logger.info(f"Attendance_logs {id} deleted successfully")
        return {"message": "Attendance_logs deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting attendance_logs {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")