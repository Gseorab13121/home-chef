import unittest
from app.services import book, llm
from app.schemas import RecipeItem


class Check(unittest.TestCase):
    def test_book(self):
        recipes = book.search("томат, яйца, сыр")
        self.assertEqual(recipes[0]["name"], "Омлет с томатами")
        self.assertIn("огурцы", recipes[1]["description"])
        self.assertEqual(sum(p["grams"] * p["energy"] for p in recipes[0]["items"]), 31000)
        self.assertEqual(book.search("ириска"), [])
        for name in book.ENERGY:
            for r in book.search(name):
                RecipeItem(**r)

    def test_legacy(self):
        self.assertFalse(RecipeItem(name="Суп", description="", steps=["Шаг"]).items)

    def test_model(self):
        recipe = book.search("яйца")[0]
        self.assertEqual(llm._normalize({"recipes":[recipe]})[0]["items"], recipe["items"])
        recipe["items"][0]["grams"] = -1
        with self.assertRaises(ValueError):
            llm._normalize([recipe])
