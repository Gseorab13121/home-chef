import asyncio
import json
import os
from typing import List

import httpx
from pydantic import BaseModel, Field

from ..schemas import Product


class Dish(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=240)
    items: List[Product] = Field(min_length=1, max_length=15)
    steps: List[str] = Field(min_length=2, max_length=10)


class Menu(BaseModel):
    recipes: List[Dish] = Field(min_length=5, max_length=6)


# Docker Desktop on macOS can reach the same Mac through its host alias.
HOST = "host.docker.internal" if os.path.isfile("/.dockerenv") else "127.0.0.1"
URL = f"http://{HOST}:11434/api/chat"
MODEL = "qwen3:8b"
PROMPT = """Ты повар. Предложи 6 разных простых блюд из продуктов пользователя. Каждое блюдо должно отличаться способом приготовления или составом, не повторяй одно блюдо с другим названием. Можно использовать часть списка.
Пиши только по-русски. Яйца, мясо и рыбу обязательно готовь до полной готовности. Даже из одного продукта предложи разные способы приготовления. Не предлагай бутерброды без хлеба. Сначала предлагай блюда только из указанных продуктов, воды и соли. Если вариантов мало, можно добавить один доступный продукт на блюдо. В этом случае начни description со слов «Нужно добавить — » и назови его. Не нарушай ограничения пользователя.
В description укажи только время, например «25 мин», и недостающий продукт, если он есть. В items укажи каждый ингредиент
один раз, grams — массу в граммах на всё блюдо до приготовления, energy —
ккал на 100 граммов продукта. В steps дай конкретные шаги со временем и способом
приготовления. Количество продуктов указывай только в items. В шагах не повторяй массу или число штук. Используй все продукты из items. Не нумеруй шаги. Выбирай простые рецепты из 2–4 продуктов. Пиши по 2 коротких шага на блюдо, без вводных фраз. Не добавляй отступы в JSON. Верни JSON с полем recipes."""


def _name_key(name):
    return " ".join(name.casefold().replace("ё", "е").split())


def _normalize(parsed, previous=()):
    unique = {_name_key(r["name"]): r for r in previous}
    for dish in Menu.model_validate(parsed).recipes:
        key = _name_key(dish.name)
        if key:
            unique.setdefault(key, dict(dish.model_dump(), source="Qwen3 8B"))
    return list(unique.values())


async def _stream_menu(client, payload, disconnected=None):
    parts = []
    async with client.stream("POST", URL, json=payload) as response:
        response.raise_for_status()
        async for line in response.aiter_lines():
            if disconnected and await disconnected():
                raise ValueError("Запрос отменён.")
            if not line:
                continue
            event = json.loads(line)
            if "error" in event:
                raise ValueError(event["error"])
            parts.append(event.get("message", {}).get("content", ""))
            if event.get("done"):
                return Menu.model_validate_json("".join(parts))
    raise ValueError("Ответ прерван")


async def generate_recipes(ingredients: str, disconnected=None) -> list[dict]:
    payload = {
        "model": MODEL, "stream": True, "think": False, "keep_alive": "30m",
        "format": Menu.model_json_schema(),
        "options": {"temperature": 0.55, "num_ctx": 8192, "num_predict": 5800},
        "messages": [
            {"role": "system", "content": PROMPT},
            {"role": "user", "content": "Продукты: " + ingredients},
        ],
    }
    try:
        async with asyncio.timeout(480), httpx.AsyncClient(
            timeout=httpx.Timeout(90, connect=5), trust_env=False
        ) as client:
            recipes = []
            for _ in range(2):
                menu = await _stream_menu(client, payload, disconnected)
                recipes = _normalize(menu, recipes)
                if len(recipes) >= 5:
                    return recipes[:6]
                payload["messages"].append({
                    "role": "user",
                    "content": "Предложи ещё 6 блюд. Исключи: " + ", ".join(r["name"] for r in recipes),
                })
            raise ValueError("Недостаточно разных блюд")
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise ValueError("Установите модель командой ollama pull qwen3:8b или выберите каталог.") from exc
        raise ValueError("Ошибка локальной модели. Попробуйте ещё раз или выберите каталог.") from exc
    except (TimeoutError, httpx.TimeoutException) as exc:
        raise ValueError("Qwen не успела завершить подбор. Повторите запрос или выберите каталог.") from exc
    except httpx.HTTPError as exc:
        raise ValueError("Нет ответа от Ollama. Запустите её на Mac или выберите каталог.") from exc
    except (ValueError, KeyError, TypeError) as exc:
        raise ValueError("Не удалось проверить состав блюд. Уточните продукты или выберите каталог.") from exc
