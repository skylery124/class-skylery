import io
import http.client
import json
import os
import struct
import threading
import unittest
import urllib.error
import urllib.request
from unittest import mock

import server


def make_wav(seconds=0.1, sample_rate=16000, channels=1):
    frame_count = int(seconds * sample_rate)
    pcm = b"\x00\x00" * frame_count * channels
    block_align = channels * 2
    fmt = struct.pack(
        "<4sIHHIIHH",
        b"fmt ",
        16,
        1,
        channels,
        sample_rate,
        sample_rate * block_align,
        block_align,
        16,
    )
    data = struct.pack("<4sI", b"data", len(pcm)) + pcm
    return struct.pack("<4sI4s", b"RIFF", 4 + len(fmt) + len(data), b"WAVE") + fmt + data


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
        server.ASR_RATE_BUCKETS.clear()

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

    def test_validate_wav_accepts_supported_mono_and_stereo_audio(self):
        mono = server.validate_wav_audio(make_wav(seconds=0.25))
        stereo = server.validate_wav_audio(make_wav(seconds=0.25, channels=2))
        self.assertEqual(mono, {"sampleRate": 16000, "channels": 1, "durationMs": 250})
        self.assertEqual(stereo["channels"], 2)
        self.assertEqual(stereo["durationMs"], 250)

    def test_validate_wav_rejects_invalid_headers_and_limits(self):
        valid = bytearray(make_wav(seconds=0.1))
        broken_pcm = bytes(valid[:34] + b"\x08\x00" + valid[36:])
        with self.assertRaises(server.ClientError) as bits:
            server.validate_wav_audio(broken_pcm)
        self.assertEqual(bits.exception.status, 400)

        too_long = make_wav(seconds=121, sample_rate=8000)
        with self.assertRaises(server.ClientError) as duration:
            server.validate_wav_audio(too_long)
        self.assertEqual(duration.exception.status, 413)

        with self.assertRaises(server.ClientError) as oversized:
            server.validate_wav_audio(b"RIFF" + b"\x00" * server.MAX_AUDIO_BYTES)
        self.assertEqual(oversized.exception.status, 413)

    def test_request_deepseek_asr_sends_wav_multipart_without_exposing_key(self):
        wav = make_wav(seconds=0.2)
        fake = FakeResponse({"text": "请解释主成分分析", "duration_ms": 200, "request_id": "req-1"})
        captured = {}

        def fake_urlopen(request, timeout):
            captured["url"] = request.full_url
            captured["authorization"] = request.headers.get("Authorization")
            captured["content_type"] = request.headers.get("Content-type")
            captured["body"] = request.data
            captured["timeout"] = timeout
            return fake

        with mock.patch.dict(os.environ, {"DEEPSEEK_API_KEY": "unit-test-secret"}), \
                mock.patch.object(urllib.request, "urlopen", side_effect=fake_urlopen):
            result = server.request_deepseek_asr(wav)

        self.assertEqual(captured["url"], server.DEEPSEEK_ASR_URL)
        self.assertEqual(captured["authorization"], "Bearer unit-test-secret")
        self.assertTrue(captured["content_type"].startswith("multipart/form-data; boundary="))
        self.assertIn(b'name="file"; filename="speech.wav"', captured["body"])
        self.assertIn(b"Content-Type: audio/wav", captured["body"])
        self.assertIn(wav, captured["body"])
        self.assertEqual(captured["timeout"], 75)
        self.assertEqual(result, {"text": "请解释主成分分析", "durationMs": 200})
        self.assertNotIn("unit-test-secret", json.dumps(result))

    def test_request_deepseek_asr_maps_busy_and_auth_errors(self):
        busy = urllib.error.HTTPError(server.DEEPSEEK_ASR_URL, 429, "busy", {}, None)
        with mock.patch.dict(os.environ, {"DEEPSEEK_API_KEY": "unit-test-secret"}), \
                mock.patch.object(urllib.request, "urlopen", side_effect=busy):
            with self.assertRaises(server.ClientError) as error:
                server.request_deepseek_asr(make_wav())
        self.assertEqual(error.exception.status, 429)

    def test_rate_limit_rejects_requests_after_threshold(self):
        for _ in range(server.RATE_LIMIT):
            server.enforce_rate_limit("127.0.0.1")
        with self.assertRaises(server.ClientError) as limited:
            server.enforce_rate_limit("127.0.0.1")
        self.assertEqual(limited.exception.status, 429)

    def test_asr_rate_limit_is_independent(self):
        for _ in range(server.ASR_RATE_LIMIT):
            server.enforce_asr_rate_limit("127.0.0.1")
        with self.assertRaises(server.ClientError) as limited:
            server.enforce_asr_rate_limit("127.0.0.1")
        self.assertEqual(limited.exception.status, 429)
        server.enforce_rate_limit("127.0.0.1")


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

    def setUp(self):
        server.RATE_BUCKETS.clear()
        server.ASR_RATE_BUCKETS.clear()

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
        self.assertIn("microphone=(self)", headers["Permissions-Policy"])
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
        self.assertTrue(payload["asrConfigured"])
        self.assertEqual(payload["asrMaxSeconds"], 120)
        self.assertNotIn("secret-value", raw)

    def test_transcribe_route_forwards_valid_wav_in_memory(self):
        wav = make_wav(seconds=0.1)
        request = urllib.request.Request(
            "http://127.0.0.1:%d/api/ai/transcribe" % self.port,
            data=wav,
            headers={"Content-Type": "audio/wav", "Accept": "application/json"},
            method="POST",
        )
        with mock.patch.object(
            server,
            "request_deepseek_asr",
            return_value={"text": "什么是 Gower 距离？", "durationMs": 100},
        ) as proxy:
            with urllib.request.urlopen(request) as response:
                payload = json.loads(response.read().decode("utf-8"))
                headers = dict(response.headers.items())

        self.assertEqual(payload["text"], "什么是 Gower 距离？")
        self.assertEqual(payload["durationMs"], 100)
        self.assertEqual(headers["Cache-Control"], "no-store")
        proxy.assert_called_once_with(wav)

    def test_transcribe_rejects_wrong_type_without_reading_body(self):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        connection.putrequest("POST", "/api/ai/transcribe")
        connection.putheader("Content-Type", "application/json")
        connection.putheader("Content-Length", "100000")
        connection.endheaders()
        response = connection.getresponse()
        payload = json.loads(response.read().decode("utf-8"))
        connection.close()

        self.assertEqual(response.status, 415)
        self.assertEqual(payload["error"], "语音请求必须使用 audio/wav 格式")
        self.assertEqual(response.getheader("Connection"), "close")

    def test_transcribe_rejects_oversized_body_before_upload(self):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        connection.putrequest("POST", "/api/ai/transcribe")
        connection.putheader("Content-Type", "audio/wav")
        connection.putheader("Content-Length", str(server.MAX_AUDIO_BYTES + 1))
        connection.endheaders()
        response = connection.getresponse()
        payload = json.loads(response.read().decode("utf-8"))
        connection.close()

        self.assertEqual(response.status, 413)
        self.assertEqual(payload["error"], "请求内容过大")
        self.assertEqual(response.getheader("Connection"), "close")

    def test_transcribe_rate_limit_runs_before_reading_body(self):
        for _ in range(server.ASR_RATE_LIMIT):
            server.enforce_asr_rate_limit("198.51.100.42")
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        connection.putrequest("POST", "/api/ai/transcribe")
        connection.putheader("Content-Type", "audio/wav")
        connection.putheader("Content-Length", "100000")
        connection.putheader("X-Real-IP", "198.51.100.42")
        connection.endheaders()
        response = connection.getresponse()
        payload = json.loads(response.read().decode("utf-8"))
        connection.close()

        self.assertEqual(response.status, 429)
        self.assertEqual(payload["error"], "语音转写过于频繁，请一分钟后再试")
        self.assertEqual(response.getheader("Connection"), "close")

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
