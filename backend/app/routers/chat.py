import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from ..database import get_db
from ..dependencies import get_current_user
from ..models import User, ChatSession, Message
from ..schemas import SessionResponse, ChatMessageRequest, ChatMessageResponse, MessageResponse
from ..bot import get_bot_response

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["Чат"])

async def owned_session(session_id: int, user: User, db: AsyncSession) -> ChatSession:
    session = await db.scalar(
        select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == user.id)
    )
    if session is None:
        raise HTTPException(status_code=404, detail="Диалог не найден")
    return session

@router.post("/session", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
async def create_session(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    # StudyBot has one ongoing conversation per account. Reuse it on login/refresh
    # instead of creating a new dialog every time the page is opened.
    session = await db.scalar(
        select(ChatSession)
        .where(ChatSession.user_id == user.id)
        .order_by(ChatSession.id.desc())
    )
    if session is not None:
        return session

    session = ChatSession(user_id=user.id)
    db.add(session)
    await db.commit()
    await db.refresh(session)
    logger.info("Created the user's conversation id=%s user_id=%s", session.id, user.id)
    return session

@router.get("/history/{session_id}", response_model=list[MessageResponse])
async def get_history(session_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await owned_session(session_id, user, db)
    result = await db.scalars(
        select(Message).where(Message.session_id == session_id).order_by(Message.created_at, Message.id)
    )
    return list(result.all())

@router.post("/message", response_model=ChatMessageResponse)
async def send_message(payload: ChatMessageRequest, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    session = await owned_session(payload.session_id, user, db)
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Сообщение не должно быть пустым")

    user_message = Message(session_id=session.id, sender="user", text=text)
    reply = get_bot_response(text)
    bot_message = Message(session_id=session.id, sender="bot", text=reply)
    db.add_all([user_message, bot_message])
    if session.title == "Новый диалог":
        session.title = text[:80]
    await db.commit()
    await db.refresh(user_message)
    await db.refresh(bot_message)
    logger.info("Saved message pair in session id=%s", session.id)
    return ChatMessageResponse(
        user_message=user_message,
        bot_message=bot_message,
        reply=reply,
        created_at=bot_message.created_at
    )

@router.post("/session/{session_id}/clear", status_code=status.HTTP_204_NO_CONTENT)
async def clear_session(session_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    session = await owned_session(session_id, user, db)
    # Delete messages with a SQL statement. Accessing session.messages here
    # would trigger implicit lazy loading, which is not supported by AsyncSession.
    await db.execute(delete(Message).where(Message.session_id == session.id))
    session.title = "Новый диалог"
    await db.commit()
    logger.info("Cleared messages in session id=%s user_id=%s", session.id, user.id)
    return None
