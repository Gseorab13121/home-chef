"""One extended request using the same service as evaluate_model.py."""
import asyncio
import json
from time import perf_counter
from app.services.llm import MODEL, generate_recipes
from evaluate_model import QUERY

EXTENDED = QUERY + ", курица, рис, картофель, шампиньоны, лосось, кабачок"


async def run():
    assert len(set(EXTENDED.split(", "))) == 10
    start = perf_counter()
    recipes = await generate_recipes(EXTENDED)
    print(json.dumps({"model": MODEL, "query": EXTENDED,
                      "seconds": round(perf_counter() - start, 3),
                      "recipes": recipes}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(run())
