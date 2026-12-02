from datetime import datetime
from typing import List

from pydantic import BaseModel, EmailStr, Field, ConfigDict


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class RecipeRequest(BaseModel):
    ingredients: str = Field(min_length=1, max_length=2000)


class RecipeItem(BaseModel):
    name: str
    description: str
    steps: List[str]


class RecipeResponse(BaseModel):
    id: int
    ingredients: str
    recipes: List[RecipeItem]
    created_at: datetime


class AdminRecipeResponse(RecipeResponse):
    user_id: int
    user_email: EmailStr


class ToggleResponse(BaseModel):
    id: int
    is_active: bool
