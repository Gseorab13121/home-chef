import json
import unittest
from unittest.mock import patch, AsyncMock

import httpx
from app.services import book, llm


class StreamTests(unittest.IsolatedAsyncioTestCase):
    async def test_split_answer(self):
        menu = json.dumps({"recipes": book.search("яйца, сыр, томаты, рис, молоко")})
        def handle(request):
            self.assertTrue(json.loads(request.content)["stream"])
            lines = [json.dumps({"message": {"content": part}, "done": done})
                     for part, done in [(menu[:57], False), (menu[57:], True)]]
            return httpx.Response(200, text="\n".join(lines))
        client = httpx.AsyncClient(transport=httpx.MockTransport(handle))
        with patch.object(llm.httpx, "AsyncClient", return_value=client):
            dishes = await llm.generate_recipes("яйца, сыр, томаты, рис, молоко")
        self.assertEqual(len(dishes), 6)
        self.assertEqual(dishes[0]["source"], "Qwen3 8B")

    async def test_timeout(self):
        def handle(request):
            raise httpx.ReadTimeout("slow")
        client = httpx.AsyncClient(transport=httpx.MockTransport(handle))
        with patch.object(llm.httpx, "AsyncClient", return_value=client):
            with self.assertRaisesRegex(ValueError, "не успела"):
                await llm.generate_recipes("рис")

    async def test_disconnect(self):
        transport = httpx.MockTransport(lambda req: httpx.Response(200, text='{}'))
        async with httpx.AsyncClient(transport=transport) as client:
            with self.assertRaisesRegex(ValueError, "отменён"):
                await llm._stream_menu(client, {}, AsyncMock(return_value=True))
