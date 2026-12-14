from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    email: EmailStr

class SessionResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class ChatMessageRequest(BaseModel):
    session_id: int = Field(gt=0)
    text: str = Field(min_length=1, max_length=1000)

class MessageResponse(BaseModel):
    id: int
    sender: str
    text: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class ChatMessageResponse(BaseModel):
    user_message: MessageResponse
    bot_message: MessageResponse
    reply: str
    created_at: datetime
