"""Deploy only the collection service. Run with --init-key on first release."""
import datetime
import getpass
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

root = Path(__file__).resolve().parent
host = os.environ['CLASS_SSH']
release = datetime.datetime.now().strftime('%Y%m%dT%H%M%S') + '-box'
if '--init-key' in sys.argv:
    key = getpass.getpass('Admin key: ').encode()
    if not key:
        raise ValueError('empty key')
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac('sha256', key, salt, 600000)
    config = 'CLASS_HASH=' + salt.hex() + ':' + digest.hex() + '\n'
    subprocess.run(['ssh', host, 'set -Ce; umask 077; cat > /etc/class-skylery/box.env'],
                   input=config.encode(), check=True)
remote = '/opt/class-skylery/build-' + release
subprocess.run(['ssh', host, 'mkdir -m 0700 ' + remote], check=True)
with tempfile.TemporaryDirectory() as temp:
    path = Path(temp) / 'box.tar.gz'
    with tarfile.open(str(path), 'w:gz') as archive:
        for name in ['server.py','grading.py','rar_reader.py','public/index.html','public/app.js','public/style.css',
                     'ops/class-skylery.service','ops/class-skylery.nginx.conf']:
            archive.add(str(root / name), arcname=name)
    subprocess.run(['scp', str(path), str(root/'ops/install-release.sh'),
                    str(root.parent/'ops/activate-domain.sh'), host + ':' + remote + '/'], check=True)
subprocess.run(['ssh', host, 'cd ' + remote + ' && bash install-release.sh ' + remote +
                '/box.tar.gz ' + release + ' && bash activate-domain.sh'], check=True)
