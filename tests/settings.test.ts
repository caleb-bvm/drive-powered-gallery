import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanAddress, cleanClientId, cleanDriveKey, cleanEmails, cleanMailServer, folderIdFrom, SettingError } from '../src/lib/settings-format.ts';

const refused = (f: () => unknown) => assert.throws(f, SettingError);

test('the address is kept as https://name, however it is typed', () => {
  for (const t of ['https://name.com', ' https://name.com/ ', 'name.com', 'https://NAME.com']) assert.equal(cleanAddress(t), 'https://name.com');
  for (const t of ['', 'http://name.com', 'https://name.com/studio', 'https://name.com?a=1', 'https://a:b@name.com', 'javascript:alert(1)', 'ftp://name.com', 'no es una web']) refused(() => cleanAddress(t));
});

test('without https only where the Studio is open now, and only on this computer', () => {
  assert.equal(cleanAddress('http://localhost:3000', 'http://localhost:3000'), 'http://localhost:3000');
  refused(() => cleanAddress('http://localhost:3000', 'https://name.com'));
  refused(() => cleanAddress('http://192.168.1.5:3000', 'http://192.168.1.5:3000'));
});

test('a Drive folder from its link or its ID', () => {
  const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz_-12345';
  for (const t of [id, `https://drive.google.com/drive/folders/${id}`, `https://drive.google.com/drive/u/1/folders/${id}?usp=sharing`, `https://drive.google.com/open?id=${id}`]) assert.equal(folderIdFrom(t), id);
  for (const t of ['', 'corto', 'https://drive.google.com/drive/my-drive', "a' or '1'='1"]) refused(() => folderIdFrom(t));
});

test('a Drive key keeps only its useful parts', () => {
  const key = { type: 'service_account', project_id: 'p', private_key_id: 'k', client_email: 'a@p.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\nx\n-----END PRIVATE KEY-----\n', token_uri: 'https://elsewhere.example' };
  const { json, email } = cleanDriveKey(JSON.stringify(key));
  assert.equal(email, key.client_email);
  assert.equal(JSON.parse(json).private_key, key.private_key);
  assert.ok(!json.includes('elsewhere'));
  for (const t of ['', 'null', '[]', 'hola', JSON.stringify({ web: { client_id: 'x' } }), JSON.stringify({ ...key, private_key: '' })]) refused(() => cleanDriveKey(t));
});

test('accounts, client ID and mail server', () => {
  assert.deepEqual(cleanEmails(' A@x.com, b@x.com;a@x.com\n'), ['a@x.com', 'b@x.com']);
  refused(() => cleanEmails(' , '));
  refused(() => cleanEmails('a@x.com, nada'));
  assert.equal(cleanClientId(' 12-ab.apps.googleusercontent.com '), '12-ab.apps.googleusercontent.com');
  refused(() => cleanClientId('GOCSPX-abc'));
  assert.deepEqual(cleanMailServer(' SMTP.name.com ', 587), { host: 'smtp.name.com', port: 587 });
  refused(() => cleanMailServer('https://name.com', 465));
  refused(() => cleanMailServer('smtp.name.com', null));
});
