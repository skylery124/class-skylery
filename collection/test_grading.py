import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

import grading


class Grading(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = Path(folder.name) / 'work.bin'

    def read(self, name):
        return grading.source(self.file, dict(name=name, size=self.file.stat().st_size))

    def test_source(self):
        self.file.write_bytes('password="private"\nprint("运行")'.encode('gb18030'))
        self.assertIn('运行', self.read('a.dat'))
        self.assertNotIn('private', self.read('a.dat'))

    def test_archive(self):
        with zipfile.ZipFile(self.file, 'w') as z:
            z.writestr('app/main.py','print(1)')
            z.writestr('unrelated.csv','private')
            z.writestr('venv/lib.py','private')
            z.writestr('note.ipynb',json.dumps({'cells':[{'cell_type':'code','source':['print(2)'],'outputs':['private']}]}))
        data = self.read('a.zip')
        self.assertIn('print(1)',data)
        self.assertIn('print(2)',data)
        self.assertNotIn('private',data)

    def test_excerpt(self):
        with zipfile.ZipFile(self.file, 'w') as z:
            z.writestr('main.py','start'+'x'*50000+'end')
            z.writestr('vendor/lib.js','external')
            z.writestr('data.dat',bytes(30))
            z.writestr('other.py','print(2)')
        data = self.read('test.zip')
        self.assertLessEqual(len(data), grading.MAX_CHARS)
        for term in ['部分审阅','跳过 1','start','end','print(2)']:
            self.assertIn(term,data)
        self.assertNotIn('external',data)

    def test_docx(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            z.writestr('word/document.xml','<w:document xmlns:w="word"><w:p><w:t>正文</w:t></w:p><w:tbl><w:tc><w:t>print(1)</w:t></w:tc></w:tbl></w:document>')
        self.file.write_bytes(buf.getvalue())
        self.assertIn('正文', self.read('a.docx'))
        with zipfile.ZipFile(self.file, 'w') as z:
            z.writestr('a.docx',buf.getvalue())
        self.assertIn('print(1)',self.read('a.zip'))
        with zipfile.ZipFile(self.file, 'w') as z:
            z.writestr('word/document.xml','<!DOCTYPE x><x>bad</x>')
        with self.assertRaises(grading.ReviewError):
            self.read('bad.docx')

    def test_refuse(self):
        for raw in [b'\0binary', b'']:
            self.file.write_bytes(raw)
            with self.assertRaises(grading.ReviewError):
                self.read('a.py')
            with self.assertRaises(grading.ReviewError):
                self.read('a.zip')

    @patch('grading.urllib.request.urlopen')
    def test_key(self, request):
        with self.assertRaises(grading.ReviewError):
            grading.grade('print(1)', '', '')
        request.assert_not_called()
        request.return_value = io.BytesIO(json.dumps({'data':[{'id':grading.MODEL}]}).encode())
        grading.validate_key('sk-' + 'x'*32)

    @patch('grading.urllib.request.urlopen')
    def test_validate(self, request):
        for points in [[40,25,20,15],[41,0,0,0],[True,0,0,0],[5]]:
            response = dict(points=points,feedback='example')
            request.return_value = io.BytesIO(json.dumps({'choices':[{'message':{'content':json.dumps(response)}}]}).encode())
            if points[0]==40:
                self.assertEqual(grading.grade('print(0)','','test')['score'],100)
            else:
                with self.assertRaises(grading.ReviewError):
                    grading.grade('print(0)','','test')


if __name__ == '__main__':
    unittest.main()
