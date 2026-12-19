"""Measure sequential local generation through the production service. No database writes."""
import asyncio
import json
from time import perf_counter
from app.services.llm import MODEL, generate_recipes

QUERY = "яйца, сыр, помидоры, зелень"


async def run():
    for trial in range(1, 4):
        t = perf_counter()
        try:
            recipes = await generate_recipes(QUERY)
            result = {"titles": [dish["name"] for dish in recipes]}
        except ValueError as exc:
            result = {"error": str(exc)}
        elapsed = round(perf_counter() - t, 3)
        print(json.dumps(dict(trial=trial, model=MODEL, query=QUERY, seconds=elapsed,
                              **result), ensure_ascii=False), flush=True)


if __name__ == "__main__":
    asyncio.run(run())
