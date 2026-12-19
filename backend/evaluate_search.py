"""Reproduce the catalogue experiment. Run in backend: python evaluate_search.py"""
from collections import Counter
import csv
import sys
from app.services.book import BOOK, SEARCH_ONLY, search

catalog = {name: set(weights) for name, _, weights, _ in BOOK + SEARCH_ONLY}
assert len(catalog) == len(BOOK + SEARCH_ONLY)


def evaluate():
    vocabulary = set.union(*catalog.values())
    for name, terms in catalog.items():
        cases = [("full", terms)]
        cases.extend(("partial", terms - {t}) for t in sorted(terms))
        cases.extend(("extra", terms | {t}) for t in sorted(vocabulary - terms))
        for condition, query in cases:
            text = ", ".join(sorted(x.replace("_", " ") for x in query))
            found = [r["name"] for r in search(text)]
            baseline = sorted((k for k, v in catalog.items() if v & query),
                              key=lambda k: -len(catalog[k] & query))[:6]
            for method, result in (("overlap", baseline), ("homechef", found)):
                yield (condition, method, name, text,
                       result[0], result.index(name)+1 if name in result else 0,
                       int(catalog[result[0]] <= query),
                       int(any(s <= query for s in catalog.values())))


if __name__ == "__main__":
    rows = list(evaluate())
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(("condition","method","reference","query","first","rank_in_six_or_zero",
                  "first_fully_covered","any_fully_covered"))
    out.writerows(rows)
    for condition, method in sorted(set(r[:2] for r in rows)):
        group = [r for r in rows if r[:2] == (condition, method)]
        print(condition, method, len(group), len(set(r[3] for r in group)),
              Counter(r[5] for r in group), sum(r[6] for r in group), sum(r[7] for r in group),
              file=sys.stderr)
