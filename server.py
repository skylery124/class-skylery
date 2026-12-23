#!/usr/bin/env python3
"""Static site and DeepSeek proxy for class.skylery.cn."""

import collections
import json
import mimetypes
import os
import socketserver
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import unquote, urlparse


ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), "public"))
DEEPSEEK_URL = "https://api.deepseek.com/chat/completions"
MAX_BODY_BYTES = 24 * 1024
RATE_LIMIT = 120
RATE_WINDOW_SECONDS = 60

ALLOWED_ORIGINS = {
    "https://class.skylery.cn",
    "http://class.skylery.cn",
    "http://127.0.0.1:18765",
    "http://localhost:18765",
}

RATE_LOCK = threading.Lock()
RATE_BUCKETS = collections.defaultdict(collections.deque)

MIME_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
}


class ClientError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


def _clean_text(value, limit, field):
    if not isinstance(value, str):
        raise ClientError(400, "%s 必须是文本" % field)
    value = value.strip()
    if not value:
        raise ClientError(400, "%s 不能为空" % field)
    if len(value) > limit:
        raise ClientError(413, "%s 超出 %d 字限制" % (field, limit))
    return value


def validate_ai_payload(payload):
    if not isinstance(payload, dict):
        raise ClientError(400, "请求内容格式错误")

    question = _clean_text(payload.get("question"), 500, "问题")
    selection = payload.get("selection", "")
    if selection is None:
        selection = ""
    if not isinstance(selection, str):
        raise ClientError(400, "选中文本格式错误")
    selection = selection.strip()
    if len(selection) > 1200:
        raise ClientError(413, "选中文本最多 1200 字")

    experiment = payload.get("experiment", "课程内容")
    context = payload.get("context", "")
    if not isinstance(experiment, str):
        raise ClientError(400, "实验名称格式错误")
    if not isinstance(context, str):
        raise ClientError(400, "上下文格式错误")
    experiment = experiment.strip()[:80]
    context = context.strip()
    if len(context) > 1800:
        raise ClientError(413, "上下文最多 1800 字")

    return {
        "question": question,
        "selection": selection,
        "experiment": experiment or "课程内容",
        "context": context,
    }


def build_messages(data):
    system = (
        "你是《数据挖掘与分析》课程的助教。请用准确、清楚、循序渐进的中文解释。"
        "如果用户提供了页面选区，先围绕选区解释，再回答追问；使用当前实验名和简短上下文，"
        "但不要虚构未提供的数据、结果或算法行为。涉及公式时使用标准 LaTeX 定界符："
        "行内公式用 $...$，独立公式用 $$...$$；可用 Markdown 标题、列表和表格组织说明，"
        "不要输出原始 HTML。"
        "如果问题超出课程或材料范围，简短说明边界后给出可行建议。回答控制在 600 字以内。"
    )
    parts = ["当前实验：%s" % data["experiment"]]
    if data["context"]:
        parts.append("当前页面上下文（只含摘要，不含原始数据）：\n%s" % data["context"])
    if data["selection"]:
        parts.append("用户选中的页面文字：\n%s" % data["selection"])
    parts.append("用户问题：\n%s" % data["question"])
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": "\n\n".join(parts)},
    ]


def request_deepseek(data):
    api_key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
    if not api_key:
        raise ClientError(503, "AI 助教尚未完成密钥配置")

    model = os.environ.get("DEEPSEEK_MODEL", "deepseek-chat").strip() or "deepseek-chat"
    body = json.dumps(
        {
            "model": model,
            "messages": build_messages(data),
            "temperature": 0.35,
            "max_tokens": 900,
            "stream": False,
        },
        ensure_ascii=False,
    ).encode("utf-8")
    request = urllib.request.Request(
        DEEPSEEK_URL,
        data=body,
        headers={
            "Authorization": "Bearer %s" % api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "ClassSkylery-AI/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=35) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code in (401, 403):
            raise ClientError(502, "AI 服务鉴权失败，请检查服务端配置")
        if error.code == 429:
            raise ClientError(429, "AI 服务当前繁忙，请稍后再试")
        raise ClientError(502, "AI 服务暂时不可用")
    except (urllib.error.URLError, TimeoutError, OSError):
        raise ClientError(504, "AI 服务响应超时，请稍后再试")
    except (ValueError, KeyError, TypeError):
        raise ClientError(502, "AI 返回内容无法解析")

    try:
        answer = result["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, TypeError, AttributeError):
        raise ClientError(502, "AI 返回内容为空")
    if not answer:
        raise ClientError(502, "AI 返回内容为空")
    return {"answer": answer[:12000], "model": model}


def client_ip(handler):
    forwarded = handler.headers.get("X-Real-IP", "").strip()
    if forwarded:
        return forwarded[:80]
    return handler.client_address[0] if handler.client_address else "unknown"


def enforce_rate_limit(ip):
    now = time.monotonic()
    cutoff = now - RATE_WINDOW_SECONDS
    with RATE_LOCK:
        bucket = RATE_BUCKETS[ip]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= RATE_LIMIT:
            raise ClientError(429, "提问过于频繁，请一分钟后再试")
        bucket.append(now)


class RequestHandler(BaseHTTPRequestHandler):
    server_version = "ClassSkylery/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        # Never log request bodies or headers.
        print("%s - %s" % (self.address_string(), fmt % args))

    def _headers(self, content_type, length, cache_control="no-cache"):
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", cache_control)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; script-src 'self'; "
                         "style-src 'self' 'unsafe-inline'; "
                         "img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; "
                         "object-src 'none'; base-uri 'self'; frame-ancestors 'none'")

    def send_json(self, status, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(raw)

    def _static_path(self, request_path):
        if request_path == "/":
            request_path = "/index.html"
        path = unquote(request_path.split("?", 1)[0])
        requested = os.path.realpath(os.path.join(ROOT, path.lstrip("/")))
        if requested != ROOT and not requested.startswith(ROOT + os.sep):
            return None
        if not os.path.isfile(requested):
            return None
        return requested

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(200, {
                "ok": True,
                "service": "class-skylery",
                "aiConfigured": bool(os.environ.get("DEEPSEEK_API_KEY", "").strip()),
            })
            return
        if parsed.path.startswith("/api/"):
            self.send_json(404, {"error": "接口不存在"})
            return

        file_path = self._static_path(parsed.path)
        if not file_path:
            self.send_json(404, {"error": "页面不存在"})
            return

        extension = os.path.splitext(file_path)[1].lower()
        content_type = MIME_TYPES.get(extension) or mimetypes.guess_type(file_path)[0] or "application/octet-stream"
        try:
            with open(file_path, "rb") as handle:
                raw = handle.read()
        except OSError:
            self.send_json(500, {"error": "文件读取失败"})
            return

        cache = "public, max-age=31536000, immutable" if "/vendor/" in file_path.replace("\\", "/") else "no-cache"
        self.send_response(200)
        self._headers(content_type, len(raw), cache)
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/ai/ask":
            self.send_json(404, {"error": "接口不存在"})
            return

        origin = self.headers.get("Origin", "").rstrip("/")
        if origin and origin not in ALLOWED_ORIGINS:
            self.send_json(403, {"error": "不允许的请求来源"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json(400, {"error": "请求长度无效"})
            return
        if length <= 0:
            self.send_json(400, {"error": "请求内容不能为空"})
            return
        if length > MAX_BODY_BYTES:
            self.send_json(413, {"error": "请求内容过大"})
            return

        try:
            enforce_rate_limit(client_ip(self))
            raw = self.rfile.read(length)
            payload = json.loads(raw.decode("utf-8"))
            data = validate_ai_payload(payload)
            result = request_deepseek(data)
        except ClientError as error:
            self.send_json(error.status, {"error": error.message})
            return
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"error": "请求内容不是有效 JSON"})
            return
        except Exception as error:
            print("AI proxy unexpected error: %s" % type(error).__name__)
            self.send_json(500, {"error": "服务暂时不可用"})
            return

        self.send_json(200, result)


class ThreadedHTTPServer(socketserver.ThreadingMixIn, HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("CLASS_SKYLERY_PORT", "18765")))
    args = parser.parse_args()
    print("class-skylery listening on http://%s:%d" % (args.host, args.port))
    ThreadedHTTPServer((args.host, args.port), RequestHandler).serve_forever()


if __name__ == "__main__":
    main()
