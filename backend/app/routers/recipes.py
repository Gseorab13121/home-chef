import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .. import crud, schemas
from ..auth import get_current_user
from ..database import get_db
from ..models import User, Recipe
from ..services import llm, book

router = APIRouter()


def _to_response(row) -> dict:
    try:
        recipes = json.loads(row.result_json)
    except Exception:
        recipes = []
    return {
        "id": row.id,
        "ingredients": row.ingredients,
        "recipes": recipes,
        "created_at": row.created_at,
    }


@router.post("/generate", response_model=schemas.RecipeResponse)
async def generate(
    payload: schemas.RecipeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ingredients = payload.ingredients.strip()
    if not ingredients:
        raise HTTPException(status_code=400, detail="Список ингредиентов не может быть пустым")

    if payload.mode == "book":
        recipes = book.search(ingredients)
        if not recipes:
            raise HTTPException(400, "Нет совпадений. Попробуйте яйца, сыр, помидоры или выберите ИИ.")
        row = crud.save_recipe(db, current_user.id, ingredients, recipes)
        return _to_response(row)
    try:
        recipes = await llm.generate_recipes(ingredients, request.is_disconnected)
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Ошибка генерации")

    row = crud.save_recipe(db, current_user.id, ingredients, recipes)
    return _to_response(row)


@router.get("/", response_model=List[schemas.RecipeResponse])
def my_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = crud.get_recipes_by_user(db, current_user.id)
    return [_to_response(r) for r in rows]


@router.delete("/{recipe_id}", status_code=204)
def delete_history_item(
    recipe_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(Recipe)
        .filter_by(id=recipe_id, user_id=current_user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    db.delete(row)
    db.commit()
    return None


@router.get("/menus", response_model=dict[str, List[schemas.RecipeItem]])
def ready_menus(current_user: User = Depends(get_current_user)):
    return book.menus()
