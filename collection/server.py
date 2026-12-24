"""Class submissions. Only the three named UI files are public."""
import argparse
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import threading
import time
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from socketserver import ThreadingMixIn
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent / 'public'
DATA = Path(os.environ['CLASS_DATA'])
SALT, DIGEST = os.environ['CLASS_HASH'].split(':')
LIMIT = 100 * 1024 * 1024
sessions = {}
lock = threading.Lock()
uploads = threading.BoundedSemaphore(8)
assets = {'/': ('index.html', 'text/html'), '/style.css': ('style.css', 'text/css'),
          '/app.js': ('app.js', 'application/javascript')}


def metadata(header):
    record = json.loads(base64.b64decode(header, validate=True).decode())
    fields = {}
    for key, limit in [('group', 3), ('members', 300), ('note', 1000), ('name', 255)]:
        value = record[key].strip()
        if (not value and key != 'note') or len(value) > limit or re.search(
                r'[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]', value):
            raise ValueError()
        value.encode()
        fields[key] = value
    if not re.fullmatch(r'[0-9]{1,3}', fields['group']) or int(fields['group']) > 100:
        raise ValueError()
    fields['group'] = int(fields['group'])
    if re.search(r'[/\\:]', fields['name']) or fields['name'] in ('.', '..'):
        raise ValueError()
    return fields


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, value, cookie=None):
        body = json.dumps(value, ensure_ascii=False).encode()
        self.headers_for(status, 'application/json; charset=utf-8', len(body), cookie)
        self.wfile.write(body)

    def headers_for(self, status, mime, size, cookie=None, filename=None):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(size))
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
        if cookie is not None:
            self.send_header('Set-Cookie', '__Host-class=' + cookie + '; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + ('3600' if cookie else '0'))
        if filename:
            self.send_header('Content-Disposition', "attachment; filename*=UTF-8''" + quote(filename, safe=''))
        self.end_headers()

    def token(self):
        cookie = SimpleCookie(self.headers.get('Cookie', ''))
        return cookie['__Host-class'].value if '__Host-class' in cookie else ''

    def do_GET(self):
        if self.path in assets:
            name, mime = assets[self.path]
            data = (ROOT / name).read_bytes()
            self.headers_for(200, mime + '; charset=utf-8', len(data))
            return self.wfile.write(data)
        if self.path == '/api/health':
            return self.reply(200, {'ok': True, 'service': 'collection'})
        download = re.fullmatch('/api/files/([0-9a-f]{32})', self.path)
        if not download and self.path != '/api/records':
            return self.reply(404, {})
        if sessions.get(self.token(), 0) <= time.monotonic():
            return self.reply(401, {})
        if download:
            uid = download.group(1)
            try:
                item = json.loads((DATA / (uid + '.json')).read_text('utf8'))
                stream = (DATA / (uid + '.bin')).open('rb')
            except FileNotFoundError:
                return self.reply(404, {})
            with stream:
                self.headers_for(200, 'application/octet-stream', item['size'], filename=item['name'])
                return shutil.copyfileobj(stream, self.wfile, 65536)
        items = [json.loads(p.read_text('utf8')) for p in DATA.glob('*.json')]
        self.reply(200, sorted(items, key=lambda row: row['time'], reverse=True))

    def do_POST(self):
        if self.headers.get('X-Class') != '1':
            return self.reply(403, {})
        size = self.headers.get('Content-Length', '')
        if not re.fullmatch('[0-9]{1,12}', size):
            return self.reply(400, {})
        size = int(size)
        if self.path == '/api/logout':
            with lock:
                sessions.pop(self.token(), None)
            return self.reply(200, {}, '')
        if self.path == '/api/login':
            if not 0 < size <= 256:
                return self.reply(400, {})
            key = self.rfile.read(size)
            candidate = hashlib.pbkdf2_hmac('sha256', key, bytes.fromhex(SALT), 600000).hex()
            if not hmac.compare_digest(candidate, DIGEST):
                return self.reply(401, {})
            token = secrets.token_hex(32)
            with lock:
                now = time.monotonic()
                for old in list(sessions):
                    if sessions[old] <= now:
                        del sessions[old]
                sessions[token] = now + 3600
            return self.reply(200, {}, token)
        if self.path != '/api/submit':
            return self.reply(404, {})
        if not 0 < size <= LIMIT:
            return self.reply(413, {})
        try:
            item = metadata(self.headers.get('X-Submission', ''))
        except (ValueError, KeyError, AttributeError, TypeError, RecursionError):
            return self.reply(400, {})
        if not uploads.acquire(False):
            return self.reply(503, {})
        uid = secrets.token_hex(16)
        path = DATA / (uid + '.bin')
        temp = DATA / (uid + '.part')
        try:
            if shutil.disk_usage(DATA).free < size + 4 * 1024**3:
                return self.reply(507, {})
            with path.open('xb') as stream:
                left = size
                while left:
                    chunk = self.rfile.read(min(left, 65536))
                    if not chunk:
                        raise IOError('incomplete')
                    stream.write(chunk)
                    left -= len(chunk)
                stream.flush()
                os.fsync(stream.fileno())
            item.update(id=uid, size=size, time=int(time.time()*1000))
            temp.write_text(json.dumps(item), 'utf8')
            temp.replace(DATA / (uid + '.json'))
        except OSError:
            for p in (temp, path):
                if p.exists():
                    p.unlink()
            return self.reply(503, {})
        finally:
            uploads.release()
        self.reply(201, {'receipt': uid[:10]})


class Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=18770)
    args = parser.parse_args()
    assert DATA.is_dir() and os.access(str(DATA), os.W_OK) and len(DIGEST) == 64
    Server((args.host, args.port), Handler).serve_forever()
