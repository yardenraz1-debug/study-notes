import tempfile
import json
import uuid
from pathlib import Path
from study import installation
import unittest
import time
import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from study import AUTH, PLAN, callback, validate, read_stream


class Trial(unittest.TestCase):
    def test_callback(self):
        args = dict(code=['ok'], state=['s'], client_id=['issued'])
        self.assertEqual(callback(args, 's', None), ('issued', 'ok'))
        for state, client in [('bad', None), ('s', 'wrong')]:
            with self.assertRaises(ValueError):
                callback(args, state, client)

    def test_permission(self):
        key = rsa.generate_private_key(65537, 2048)
        now = int(time.time())
        claims = dict(iat=now, exp=now+120, aud='a', iss=AUTH, sub='test', nonce='n')
        data = dict(id_token=jwt.encode(claims, key, algorithm='RS256'), scope=PLAN)
        self.assertEqual(validate(data, 'a', 'n', key=key.public_key()), 'test')
        for scope, nonce in [(PLAN, 'wrong'), ('openid', 'n')]:
            with self.assertRaises(ValueError):
                validate(dict(data, scope=scope), 'a', nonce, key=key.public_key())

    def test_stream(self):
        line = b'data: {"type":"response.output_text.delta","delta":"hello"}'
        self.assertEqual(read_stream([line, b'data: {"type":"response.completed"}']), 'hello')
        for end in [b'', b'data: {"type":"response.failed"}', b'data: {"type":"response.incomplete"}']:
            with self.assertRaises(ValueError):
                read_stream([line, end])

    def test_installation_id(self):
        with tempfile.TemporaryDirectory() as folder:
            profile = Path(folder) / 'installation.json'
            for old in [None, {'host': 'ab'*16, 'client': 'existing', 'sub': 'test'}]:
                if old:
                    profile.write_text(json.dumps(old))
                info = installation(profile)
                host = uuid.UUID(info['host'])
                self.assertEqual(host.version, 4)
                self.assertEqual(info['host'], host.urn)
                self.assertEqual(info, installation(profile))
                if old:
                    self.assertEqual((info['client'], info['sub']), ('existing', 'test'))
