import asyncio
from services.database import initialize_database
from core.database import db_manager
from models.auth import User
from sqlalchemy import select

async def check_users():
    await initialize_database()
    async with db_manager.async_session_maker() as session:
        result = await session.execute(select(User))
        users = result.scalars().all()
        print('Existing users:')
        for u in users:
            print(f'{u.email} - {u.role}')
        if not users:
            print('No users found. You need to register first.')

asyncio.run(check_users())