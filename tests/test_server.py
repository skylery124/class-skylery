import io
import json
import os
import threading
import unittest
import urllib.request
from unittest import mock

import server


class FakeResponse:
    def __init__(self, payload):
        self.payload = payload

    def read(self):
        return json.dumps(self.payload, ensure_ascii=False).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class AiProxyTests(unittest.TestCase):
    def setUp(self):
        server.RATE_BUCKETS.clear()

    def test_validate_payload_accepts_bounded_context(self):
        result = server.validate_ai_payload({
            "question": "为什么需要标准化？",
            "selection": "PC1 解释 70.9% 的方差",
            "experiment": "PCA 主成分",
            "context": "45 个样本，4 个特征。",
        })
        self.assertEqual(result["experiment"], "PCA 主成分")
        self.assertEqual(result["selection"], "PC1 解释 70.9% 的方差")

    def test_validate_payload_rejects_missing_question_and_oversized_fields(self):
        with self.assertRaises(server.ClientError) as missing:
            server.validate_ai_payload({"question": "  "})
        self.assertEqual(missing.exception.status, 400)

        with self.assertRaises(server.ClientError) as oversized:
            server.validate_ai_payload({"question": "问题", "selection": "字" * 1201})
        self.assertEqual(oversized.exception.status, 413)

    def test_prompt_contains_selection_and_question_without_raw_rows(self):
        messages = server.build_messages({
            "question": "这句话怎么理解？",
            "selection": "方差解释率不是预测准确率。",
            "experiment": "PCA 主成分",
            "context": "45 个样本，前两维累计 95.8%。",
        })
        joined = "\n".join(message["content"] for message in messages)
        self.assertIn("方差解释率不是预测准确率", joined)
        self.assertIn("这句话怎么理解", joined)
        self.assertIn("行内公式用 $...$", joined)
        self.assertIn("独立公式用 $$...$$", joined)
        self.assertNotIn("sepal_length", joined)

    def test_request_deepseek_uses_server_key_without_logging_it(self):
        fake = FakeResponse({"choices": [{"message": {"content": "因为量纲不同。"}}]})
        captured = {}

        def fake_urlopen(request, timeout):
            captured["authorization"] = request.headers.get("Authorization")
            captured["timeout"] = timeout
            captured["payload"] = json.loads(request.data.decode("utf-8"))
            return fake

        with mock.patch.dict(os.environ, {
            "DEEPSEEK_API_KEY": "unit-test-secret",
            "DEEPSEEK_MODEL": "deepseek-chat",
        }), mock.patch.object(urllib.request, "urlopen", side_effect=fake_urlopen):
            result = server.request_deepseek({
                "question": "为什么标准化？",
                "selection": "",
                "experiment": "PCA",
                "context": "",
            })

        self.assertEqual(result["answer"], "因为量纲不同。")
        self.assertEqual(captured["authorization"], "Bearer unit-test-secret")
        self.assertEqual(captured["payload"]["model"], "deepseek-chat")
        self.assertEqual(captured["payload"]["stream"], False)

    def test_rate_limit_rejects_requests_after_threshold(self):
        for _ in range(server.RATE_LIMIT):
            server.enforce_rate_limit("127.0.0.1")
        with self.assertRaises(server.ClientError) as limited:
            server.enforce_rate_limit("127.0.0.1")
        self.assertEqual(limited.exception.status, 429)


class StaticServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = server.ThreadedHTTPServer(("127.0.0.1", 0), server.RequestHandler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever)
        cls.thread.daemon = True
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=2)

    def test_home_page_has_security_headers(self):
        with urllib.request.urlopen("http://127.0.0.1:%d/" % self.port) as response:
            body = response.read().decode("utf-8")
            headers = dict(response.headers.items())
        self.assertEqual(response.status, 200)
        self.assertIn("观测台", body)
        policy = headers["Content-Security-Policy"]
        self.assertIn("default-src 'self'", policy)
        self.assertIn("script-src 'self'", policy)
        self.assertIn("style-src 'self' 'unsafe-inline'", policy)
        self.assertEqual(headers["Cache-Control"], "no-cache")
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")

    def test_path_traversal_is_rejected(self):
        with self.assertRaises(urllib.error.HTTPError) as error:
            urllib.request.urlopen("http://127.0.0.1:%d/../server.py" % self.port)
        self.assertEqual(error.exception.code, 404)

    def test_health_never_returns_secret(self):
        with mock.patch.dict(os.environ, {"DEEPSEEK_API_KEY": "secret-value"}):
            with urllib.request.urlopen("http://127.0.0.1:%d/api/health" % self.port) as response:
                raw = response.read().decode("utf-8")
        payload = json.loads(raw)
        self.assertTrue(payload["ok"])
        self.assertTrue(payload["aiConfigured"])
        self.assertNotIn("secret-value", raw)

    def test_vendored_katex_assets_have_safe_mime_types(self):
        base = "http://127.0.0.1:%d/assets/vendor/katex/" % self.port
        with urllib.request.urlopen(base + "katex.min.css") as response:
            self.assertEqual(response.status, 200)
            self.assertTrue(response.headers["Content-Type"].startswith("text/css"))
            self.assertIn("immutable", response.headers["Cache-Control"])
        with urllib.request.urlopen(base + "fonts/KaTeX_Main-Regular.woff2") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Content-Type"], "font/woff2")
            self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        with urllib.request.urlopen(base + "katex.mjs") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Content-Type"], "text/javascript; charset=utf-8")


if __name__ == "__main__":
    unittest.main()
