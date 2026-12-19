"""Reproduce the two catalogue searches without accessing Ollama or the user database."""
from evaluate_variety import QUERY, EXTENDED
from app.services.book import search
import json


def compare(query):
    supplied = set(query.split(", "))
    recommendations = []
    for dish in search(query):
        required = {item["name"] for item in dish["items"]}
        recommendations.append({"name": dish["name"], "missing": sorted(required - supplied)})
    return {"query": query, "ready": sum(not d["missing"] for d in recommendations),
            "recommendations": recommendations}


if __name__ == "__main__":
    print(json.dumps([compare(q) for q in (QUERY, EXTENDED)], indent=2, ensure_ascii=False))
