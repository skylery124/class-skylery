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
import grading
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from socketserver import ThreadingMixIn
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent / 'public'
DATA = Path(os.environ['CLASS_DATA'])
SALT, DIGEST = os.environ['CLASS_HASH'].split(':')
LIMIT = 100 * 1024 * 1024
KEY_FILE = Path('/var/lib/class-skylery-keys/deepseek')
PUBLIC = DATA / 'public-display'


def published():
    return PUBLIC.exists() and PUBLIC.read_bytes() == b'on'


sessions = {}
VIEW_DIGEST = os.environ.get('CLASS_VIEW_DIGEST', '')
lock = threading.Lock()
uploads = threading.BoundedSemaphore(8)
review_slot = threading.BoundedSemaphore(1)
review_lock = threading.Lock()


def roster(rows):
    if not isinstance(rows, list) or not rows:
        raise ValueError()
    result = []
    seen = set()
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get('name'), str):
            raise ValueError()
        name = row['name'].strip()
        number = row.get('number')
        if (not name or len(name) > 80 or re.search(r'[\x00-\x1f\x7f]',name)
                or not isinstance(number,str) or not re.fullmatch('[0-9]{10}',number)
                or number in seen):
            raise ValueError()
        name.encode()
        seen.add(number)
        result.append(dict(name=name,number=number))
    return result


def trash():
    path = DATA / 'deleted.groups'
    return json.loads(path.read_text('utf8')) if path.exists() else {}


def record(uid, deleted=None):
    item = json.loads((DATA / (uid + '.json')).read_text('utf8'))
    path = DATA / (uid + '.review')
    if path.exists():
        item.update(json.loads(path.read_text('utf8')))
    batch = (trash() if deleted is None else deleted).get(uid)
    if batch:
        item['deleted'] = batch
    return item


def update(uid, changes):
    with review_lock:
        item = record(uid)
        if item.get('deleted'):
            raise ValueError()
        item.update(changes)
        extra = {k:item[k] for k in ('ai','history','manual','comment','archived','star','members') if k in item}
        temp = DATA / (uid + '.tmp')
        temp.write_text(json.dumps(extra), 'utf8')
        temp.replace(DATA / (uid + '.review'))
        return item
assets = {'/': ('index.html', 'text/html'), '/style.css': ('style.css', 'text/css'),
          '/app.js': ('app.js', 'application/javascript')}


def metadata(header):
    record = json.loads(base64.b64decode(header, validate=True).decode())
    fields = {'members': roster(record['members'])}
    for key, limit in [('group', 3), ('note', 1000), ('name', 255)]:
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
        if self.path == '/api/public-scores':
            if not published():
                return self.reply(200, {'enabled':False})
            return self.records(True, public=True)
        download = re.fullmatch('/api/files/([0-9a-f]{32})', self.path)
        if not download and self.path != '/api/records':
            return self.reply(404, {})
        expires, viewer = sessions.get(self.token(), (0, False))
        if expires <= time.monotonic():
            return self.reply(401, {})
        if viewer and download:
            return self.reply(403, {})
        if download:
            uid = download.group(1)
            try:
                item = record(uid)
                if item.get('deleted'):
                    return self.reply(404, {})
                stream = (DATA / (uid + '.bin')).open('rb')
            except FileNotFoundError:
                return self.reply(404, {})
            with stream:
                self.headers_for(200, 'application/octet-stream', item['size'], filename=item['name'])
                return shutil.copyfileobj(stream, self.wfile, 65536)
        return self.records(viewer)

    def records(self, viewer, public=False):
        deleted = trash()
        items = [record(p.stem, deleted) for p in DATA.glob('*.json')]
        if viewer:
            latest = {}
            for row in sorted(items, key=lambda r:r['time']):
                if not row.get('deleted') and not row.get('archived'):
                    score = row.get('manual')
                    if score is None:
                        score = (row.get('ai') or {}).get('score')
                    members = row['members']
                    if isinstance(members, list):
                        members = [{'name':m['name'], 'number':m['number']} for m in members]
                    comment = (row.get('comment') or '').strip() or (row.get('ai') or {}).get('feedback', '')
                    if public:
                        if not isinstance(members, list):
                            members = [{'name':n, 'number':''} for n in re.split(r'[、,，;；\s]+',members) if n]
                        members = [dict(name=re.sub(r'\d{10}', '******', m['name']),
                                        number='******'+m['number'][-4:] if m['number'] else '')
                                   for m in members]
                        comment = re.sub(r'\d{10}', lambda m:'******'+m.group()[-4:], comment)
                    latest[row['group']] = dict(group=row['group'], score=score,
                                                members=members, comment=comment)
            return self.reply(200, {'scores':[latest[g] for g in sorted(latest)]})
        self.reply(200, sorted(items, key=lambda row: row['time'], reverse=True))

    def manage(self, size):
        expires, viewer = sessions.get(self.token(), (0, False))
        if expires <= time.monotonic():
            return self.reply(401, {})
        if viewer:
            return self.reply(403, {})
        if not 0 < size <= 16384:
            return self.reply(400, {})
        try:
            body = json.loads(self.rfile.read(size))
            if self.path == '/api/public-display':
                with review_lock:
                    if body.get('action') == 'set' and type(body.get('enabled')) is bool:
                        temp = PUBLIC.with_suffix('.tmp')
                        temp.write_bytes(b'on' if body['enabled'] else b'off')
                        temp.replace(PUBLIC)
                    elif body.get('action') != 'status':
                        raise ValueError()
                    return self.reply(200, {'enabled':published()})
            if self.path == '/api/scoring-key':
                action = body.get('action')
                if action == 'status':
                    return self.reply(200, {'configured':KEY_FILE.exists() and KEY_FILE.stat().st_size > 0})
                if action not in ('save','disable'):
                    raise ValueError()
                if not review_slot.acquire(False):
                    return self.reply(409, {'error':'评分或配置正在进行，请稍后再试'})
                try:
                    key = ''
                    if action == 'save':
                        key = body['key']
                        grading.validate_key(key)
                    temp = KEY_FILE.with_suffix('.tmp')
                    temp.write_text(key, 'ascii')
                    temp.chmod(0o600)
                    temp.replace(KEY_FILE)
                    return self.reply(200, {'configured':bool(key)})
                finally:
                    review_slot.release()
            uid = body['id']
            if not re.fullmatch('[0-9a-f]{32}', uid):
                raise ValueError()
            item = record(uid)
            if self.path == '/api/group':
                if body.get('group') != item['group'] or body.get('confirmed') is not True:
                    raise ValueError()
                with review_lock:
                    deleted = trash()
                    if body.get('action') == 'restore' and uid in deleted:
                        batch = deleted[uid]
                        deleted = {k:v for k,v in deleted.items() if v != batch}
                    elif body.get('action') == 'delete' and uid not in deleted:
                        ids = [p.stem for p in DATA.glob('*.json') if p.stem not in deleted
                               and record(p.stem,deleted)['group'] == item['group']]
                        if sorted(ids) != sorted(body['ids']):
                            return self.reply(409, {'error':'组内提交已变化，请刷新后确认'})
                        batch = secrets.token_hex(16)
                        deleted.update({k:batch for k in ids})
                    else:
                        raise ValueError()
                    temp = DATA / 'deleted.tmp'
                    temp.write_text(json.dumps(deleted),'utf8')
                    temp.replace(DATA / 'deleted.groups')
                return self.reply(200, {})
            if item.get('deleted'):
                return self.reply(404, {})
            if self.path == '/api/edit':
                if 'members' in body:
                    return self.reply(200, update(uid, {'members':roster(body['members'])}))
                changes = {k:body[k] for k in ('manual','comment','archived','star') if k in body}
                for k,v in changes.items():
                    if k == 'manual':
                        valid = v is None or (type(v) is int and 0 <= v <= 100)
                    elif k == 'comment':
                        valid = isinstance(v,str) and len(v)<=1000
                        if valid:
                            v.encode()
                    else:
                        valid = type(v) is bool
                    if not valid:
                        raise ValueError()
                return self.reply(200, update(uid, changes))
            rubric = body.get('rubric','')
            if not isinstance(rubric,str) or len(rubric)>2000:
                raise ValueError()
            rubric.encode()
            if not review_slot.acquire(False):
                return self.reply(409, {'error':'还有评分或预览正在进行，请稍后再试'})
            try:
                path = DATA / (uid + '.bin')
                if self.path == '/api/preview':
                    return self.reply(200, {'code':grading.preview(path,item)})
                if item.get('archived') or body.get('confirmed') is not True:
                    return self.reply(400, {'error':'请确认评分并检查归档状态'})
                old = item.get('ai')
                if (old or {}).get('time') != body.get('previous'):
                    return self.reply(409, {'error':'评分已更新，请刷新后重新确认'})
                key = KEY_FILE.read_text('ascii').strip() if KEY_FILE.exists() else ''
                if not key:
                    raise grading.ReviewError('请先在后台设置 DeepSeek 评分密钥')
                result = grading.grade(grading.preview(path,item),rubric,key)
                history = item.get('history',[]) + ([old] if old else [])
                return self.reply(200, update(uid, {'ai':result,'history':history}))
            finally:
                review_slot.release()
        except grading.ReviewError as exc:
            return self.reply(422, {'error':str(exc)})
        except (KeyError,TypeError,ValueError,RecursionError):
            return self.reply(400, {'error':'请检查评分及评语格式'})
        except OSError:
            return self.reply(503, {'error':'读取或保存失败，请检查文件'})

    def do_POST(self):
        if self.headers.get('X-Class') != '1':
            return self.reply(403, {})
        size = self.headers.get('Content-Length', '')
        if not re.fullmatch('[0-9]{1,12}', size):
            return self.reply(400, {})
        size = int(size)
        if self.path in ('/api/public-display','/api/scoring-key','/api/grade','/api/preview','/api/edit','/api/group'):
            return self.manage(size)
        if self.path == '/api/logout':
            with lock:
                sessions.pop(self.token(), None)
            return self.reply(200, {}, '')
        if self.path == '/api/login':
            if not 0 < size <= 256:
                return self.reply(400, {})
            key = self.rfile.read(size)
            candidate = hashlib.pbkdf2_hmac('sha256', key, bytes.fromhex(SALT), 600000).hex()
            viewer = hmac.compare_digest(candidate, VIEW_DIGEST)
            if not viewer and not hmac.compare_digest(candidate, DIGEST):
                return self.reply(401, {})
            token = secrets.token_hex(32)
            with lock:
                now = time.monotonic()
                for old in list(sessions):
                    if sessions[old][0] <= now:
                        del sessions[old]
                sessions.pop(self.token(), None)
                sessions[token] = (now + 3600, viewer)
            return self.reply(200, {}, token)
        if self.path != '/api/submit':
            return self.reply(404, {})
        if published():
            return self.reply(409, {'error':'成绩展示期间暂停提交'})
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
            with review_lock:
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
