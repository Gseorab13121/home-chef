import json
import re
from typing import List, Dict, Any

import httpx

from ..schemas import Product
from ..config import settings


SYSTEM_PROMPT = (
    "Ты — опытный повар. Отвечай строго валидным JSON-массивом без markdown и без пояснений. "
    "Каждый элемент — объект с ключами: name (строка), description (строка), "
    "steps (массив строк), items (массив продуктов с полями name, grams — целая масса в граммах, energy — целые ккал на 100 г)."
)

USER_PROMPT_TEMPLATE = (
    "Предложи 3–5 простых блюд, которые можно приготовить из следующих ингредиентов: "
    "{ingredients}. Верни ответ ТОЛЬКО в виде JSON-массива объектов с полями: "
    "name, description, steps, items. Ответ на русском языке."
)


def _extract_json(text: str) -> Any:
    text = (text or "").strip()

    try:
        return json.loads(text)
    except Exception:
        pass

    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL | re.IGNORECASE)
    if m:
        try:
            return json.loads(m.group(1).strip())
        except Exception:
            pass

    start = text.find("[")
    end = text.rfind("]")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except Exception:
            pass

    raise ValueError("Не удалось распарсить JSON из ответа LLM")


def _normalize(parsed: Any) -> List[Dict[str, Any]]:
    if isinstance(parsed, dict):
        if "recipes" in parsed and isinstance(parsed["recipes"], list):
            parsed = parsed["recipes"]
        else:
            raise ValueError("Ожидался JSON-массив рецептов")

    if not isinstance(parsed, list):
        raise ValueError("Ожидался JSON-массив рецептов")

    result: List[Dict[str, Any]] = []
    for item in parsed:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name", "")).strip()
        description = str(item.get("description", "")).strip()
        steps_raw = item.get("steps", [])
        if isinstance(steps_raw, str):
            steps = [s.strip() for s in steps_raw.split("\n") if s.strip()]
        elif isinstance(steps_raw, list):
            steps = [str(s).strip() for s in steps_raw if str(s).strip()]
        else:
            steps = []
        if not name or not steps or not isinstance(item.get("items"), list) or not item["items"]:
            continue
        try:
            products = [Product.model_validate(x).model_dump() for x in item["items"]]
        except ValueError:
            continue
        result.append(
            {"name": name, "description": description, "steps": steps, "items": products}
        )

    if not result:
        raise ValueError("LLM не вернул ни одного валидного рецепта")

    return result


async def generate_recipes(ingredients: str, local: bool = False) -> List[Dict[str, Any]]:
    if local:
        try:
            async with httpx.AsyncClient(timeout=180, trust_env=False) as client:
                response = await client.post(settings.OLLAMA_URL, json={
                    "model": settings.OLLAMA_MODEL, "stream": False, "think": False,
                    "messages": [{"role": "system", "content": SYSTEM_PROMPT},
                                 {"role": "user", "content": USER_PROMPT_TEMPLATE.format(ingredients=ingredients)}]})
                response.raise_for_status()
                result = _normalize(_extract_json(response.json()["message"]["content"]))
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as exc:
            raise ValueError("Проверьте Ollama и модель или выберите каталог.") from exc
        return [dict(r, source="Ollama") for r in result]
    if not settings.OPENROUTER_API_KEY:
        raise ValueError("OPENROUTER_API_KEY не задан в переменных окружения")

    headers = {
        "Authorization": f"Bearer {settings.OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "Home Chef",
    }

    payload = {
        "model": settings.OPENROUTER_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": USER_PROMPT_TEMPLATE.format(ingredients=ingredients)},
        ],
        "temperature": 0.7,
    }

    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            response = await client.post(settings.OPENROUTER_URL, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        raise ValueError(f"Ошибка соединения с OpenRouter: {exc}") from exc

    if response.status_code != 200:
        raise ValueError(f"OpenRouter вернул {response.status_code}")

    try:
        data = response.json()
    except Exception as exc:
        raise ValueError(f"Некорректный JSON-ответ от OpenRouter: {exc}") from exc

    try:
        content = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as exc:
        raise ValueError("Неожиданный формат ответа OpenRouter") from exc

    parsed = _extract_json(content)
    return [dict(r, source="OpenRouter") for r in _normalize(parsed)]
