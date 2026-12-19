"""Exploratory comparison of short menu titles outside the recipe generation pipeline."""
import asyncio
import json
import httpx
from app.services.llm import URL, MODEL
from evaluate_variety import QUERY, EXTENDED

INSTRUCTION = ("Назови шесть разных блюд только из перечисленных продуктов. "
               "Можно использовать часть списка. Ответь по-русски, только названия, "
               "до шести слов в каждом, по одному на строке.")


async def main():
    async with httpx.AsyncClient(timeout=360, trust_env=False) as client:
        for query in (QUERY, EXTENDED):
            request = dict(model=MODEL, stream=False, think=False,
                           options=dict(temperature=0.55, seed=42, num_ctx=8192, num_predict=200),
                           messages=[dict(role="system", content=INSTRUCTION),
                                     dict(role="user", content=query)])
            response = await client.post(URL, json=request)
            response.raise_for_status()
            print(json.dumps(dict(request=request, titles=response.json()["message"]["content"]),
                             ensure_ascii=False), flush=True)


if __name__ == "__main__":
    asyncio.run(main())
