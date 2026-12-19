import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

function request(server, method, path, body = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const headers = { ...extraHeaders };
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const text = buf.toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            // Non-JSON response
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json, size: buf.length });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('Backend API and media suite', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  t.after(() => server.close());

  await t.test('GET /api/health returns ok', async () => {
    const res = await request(server, 'GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
  });

  await t.test('GET /api/profile returns profile with 3 skills and links', async () => {
    const res = await request(server, 'GET', '/api/profile');
    assert.equal(res.status, 200);
    assert.ok(res.json.name);
    assert.ok(res.json.role);
    assert.equal(res.json.skills.length, 3);
    assert.ok(res.json.links.github);
    assert.ok(res.json.links.linkedin);
    assert.ok(res.json.links.email);
    assert.ok(res.json.links.phone);
  });

  await t.test('GET /api/profile/vcard returns vCard attachment', async () => {
    const res = await request(server, 'GET', '/api/profile/vcard');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/vcard/);
    assert.match(res.text, /BEGIN:VCARD/);
  });

  await t.test('POST /api/contact validates bad payload', async () => {
    const res = await request(server, 'POST', '/api/contact', {
      name: 'A',
      email: 'bad',
      message: 'hi',
    });
    assert.equal(res.status, 400);
    assert.ok(Array.isArray(res.json.details));
  });

  await t.test('Media routes serve actual JPEG and MP4 with Range support', async () => {
    const imgRes = await request(server, 'GET', '/Image%201.jpg', null, {
      Origin: 'https://vefold-profile-card.vercel.app',
    });
    assert.equal(imgRes.status, 200);
    assert.match(imgRes.headers['content-type'], /image\/jpeg/);
    assert.equal(imgRes.headers['access-control-allow-origin'], 'https://vefold-profile-card.vercel.app');
    assert.equal(imgRes.headers['cross-origin-resource-policy'], 'cross-origin');
    assert.ok(imgRes.size > 1_000_000);

    const vidRes = await request(server, 'GET', '/Plane%20window.mp4', null, {
      Range: 'bytes=0-1023',
    });
    assert.equal(vidRes.status, 206);
    assert.match(vidRes.headers['content-type'], /video\/mp4/);
    assert.equal(vidRes.size, 1024);

    const dayVidRes = await request(server, 'GET', '/plane%20window%20day.mp4', null, {
      Range: 'bytes=0-1023',
    });
    assert.equal(dayVidRes.status, 206);
    assert.match(dayVidRes.headers['content-type'], /video\/mp4/);
    assert.equal(dayVidRes.size, 1024);
  });
});
