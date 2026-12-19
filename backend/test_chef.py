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
        recipes = book.search("яйца, сыр, томаты, рис, молоко")
        self.assertEqual(len(recipes), 6)
        for count in (5, 6):
            self.assertEqual(len(llm._normalize({"recipes": recipes[:count]})), count)
        with self.assertRaises(ValueError):
            llm._normalize({"recipes": recipes[:4]})
        recipes[5]["name"] = "  " + recipes[0]["name"].upper()
        self.assertEqual(len(llm._normalize({"recipes": recipes})), 5)
        recipes[0]["items"][0]["grams"] = -1
        with self.assertRaises(ValueError):
            llm._normalize({"recipes": recipes})

    def test_local_only(self):
        from app.schemas import RecipeRequest
        self.assertEqual(RecipeRequest(ingredients="рис").mode, "ollama")
        with self.assertRaises(ValueError):
            RecipeRequest(ingredients="рис", mode="cloud")
        self.assertEqual(llm.MODEL, "qwen3:8b")
        self.assertIn(llm.URL, ("http://127.0.0.1:11434/api/chat",
                                "http://host.docker.internal:11434/api/chat"))

    def test_ready_meals(self):
        names = set()
        menus = book.menus()
        self.assertEqual(list(menus), ["Завтрак", "Обед", "Ужин"])
        for dishes in menus.values():
            self.assertEqual(len(dishes), 6)
            for data in dishes:
                dish = RecipeItem(**data)
                self.assertTrue(dish.steps and dish.items)
                self.assertGreater(sum(p.energy * p.grams for p in dish.items), 0)
                names.add(dish.name)
        self.assertEqual(len(names), 18)
        self.assertEqual(names, {entry[0] for entry in book.BOOK})

    def test_menu_variety(self):
        mains = [next(iter(weights)) for _, _, weights, _ in book.BOOK]
        self.assertEqual(len(set(mains)), 18)
        self.assertTrue(book.search("картошка"))
        self.assertTrue(book.search("яблоки"))
        self.assertEqual(book.search("кокосовое молоко")[0]["name"], "Кокосовое карри с тофу")
        self.assertEqual(len(book.BOOK + book.SEARCH_ONLY), 32)
