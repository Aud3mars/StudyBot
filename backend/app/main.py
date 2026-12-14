import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from sqlalchemy import select
from .database import engine, Base, AsyncSessionLocal
from .models import User, ChatSession
from .security import hash_password
from .routers import auth, chat

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    handlers=[logging.StreamHandler(), logging.FileHandler("studybot.log", encoding="utf-8")]
)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("StudyBot API starting")
    # On a fresh local installation create a ready-to-use demonstration account.
    async with AsyncSessionLocal() as db:
        existing_user = await db.scalar(select(User).where(User.email == "student@example.com"))
        if existing_user is None:
            any_user = await db.scalar(select(User.id).limit(1))
            if any_user is None:
                demo_user = User(
                    email="student@example.com",
                    password_hash=hash_password("strongpass123")
                )
                db.add(demo_user)
                await db.flush()
                db.add(ChatSession(user_id=demo_user.id))
                await db.commit()
                logger.info("Created local demo account student@example.com")
    yield
    await engine.dispose()
    logger.info("StudyBot API stopped")

app = FastAPI(
    title="Документация API",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500", "http://127.0.0.1:8000", "http://localhost:8000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(chat.router)

@app.get("/health", tags=["Общее"])
async def health():
    return {"status": "ok"}

# Serve the frontend from the same local server as the API. This avoids
# a second development server/port and prevents the 5500 connection issue.
FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"
app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
