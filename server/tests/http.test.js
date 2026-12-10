import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { detectFormat } from '../services/images.js';
import { publicItem } from '../utils/serialize.js';

const app = createApp();
const agent = () => request.agent(app);
async function withCsrf() {
  const a = agent();
  const r = await a.get('/api/health');
  const token = /csrf=([a-f0-9]+)/.exec(r.headers['set-cookie'].join(';'))[1];
  return { a, token };
}

describe('platform basics', () => {
  it('serves /api/health', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
    expect(r.body.ai.mode).toBe('demo-fallback');
  });
  it('sets security headers', async () => {
    const r = await request(app).get('/api/health');
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
  it('allows map tiles and sends the site origin as their referrer', async () => {
    const r = await request(app).get('/api/health');
    const imageSources = r.headers['content-security-policy'].split(';')
      .find((directive) => directive.trim().startsWith('img-src ')).trim().split(/\s+/);
    expect(imageSources).toContain('https://tile.openstreetmap.org');
    expect(r.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });
});

describe('CSRF and authentication', () => {
  it('rejects mutating requests without a CSRF token', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x' });
    expect(r.status).toBe(403);
  });
  it('validates registration input with Zod before touching the database', async () => {
    const { a, token } = await withCsrf();
    const r = await a.post('/api/auth/register').set('x-csrf-token', token).send({ name: 'A', email: 'nope', password: 'short' });
    expect(r.status).toBe(400);
    expect(r.body.issues.map((i) => i.path)).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
  it('rejects unknown fields (mass assignment) and NoSQL operators', async () => {
    const { a, token } = await withCsrf();
    const r1 = await a.post('/api/auth/login').set('x-csrf-token', token).send({ email: { $ne: null }, password: { $ne: null } });
    expect(r1.status).toBe(400);
    const r2 = await a.post('/api/auth/register').set('x-csrf-token', token).send({ name: 'Eve', email: 'eve@x.co', password: 'longenough1', isDemo: true });
    expect(r2.status).toBe(400);
  });
  it.each([
    ['get', '/api/auth/me'], ['get', '/api/items/mine'], ['get', '/api/matches/mine'], ['get', '/api/notifications'],
    ['get', '/api/recoveries/mine'], ['get', '/api/verification/mine'], ['get', '/api/agents/runs'],
  ])('requires a session for %s %s', async (m, p) => {
    expect((await request(app)[m](p)).status).toBe(401);
  });
  it('rejects a forged session cookie', async () => {
    const r = await request(app).get('/api/auth/me').set('Cookie', 'rt_token=forged.token.value');
    expect(r.status).toBe(401);
  });
  it('protects report creation and upload', async () => {
    const { a, token } = await withCsrf();
    expect((await a.post('/api/items').set('x-csrf-token', token).send({})).status).toBe(401);
    expect((await a.post('/api/items/upload').set('x-csrf-token', token)).status).toBe(401);
  });
});

describe('report validation inputs (schema)', () => {
  it('lists with validated query parameters', async () => {
    const bad = await request(app).get('/api/items?type=banana');
    expect(bad.status).toBe(400);
    const badPage = await request(app).get('/api/items?limit=9999');
    expect(badPage.status).toBe(400);
  });
});

describe('image signature validation', () => {
  it('accepts real JPEG/PNG/WebP signatures and rejects others', () => {
    expect(detectFormat(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('jpeg');
    expect(detectFormat(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe('png');
    expect(detectFormat(Buffer.from('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
    expect(detectFormat(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectFormat(Buffer.from('GIF89a......'))).toBeNull();
  });
});

describe('privacy projection', () => {
  const doc = {
    _id: '1', owner: 'u1', type: 'found', title: 'Watch', location: { coordinates: [78.448312, 17.437544] }, locationLabel: 'Exact bench',
    publicLocation: { coordinates: [78.45, 17.44] }, publicLabel: 'Ameerpet area', private: { details: 'engraving', evidence: [{ label: 'x', value: 'y' }] }, embedding: [1, 2],
  };
  it('hides exact location, evidence and embeddings from strangers', () => {
    const s = JSON.stringify(publicItem(doc, 'someone-else'));
    expect(s).not.toContain('78.448312');
    expect(s).not.toContain('Exact bench');
    expect(s).not.toContain('engraving');
    expect(s).not.toContain('embedding');
    expect(s).toContain('78.45');
  });
  it('shows the exact location to the report author and keeps private evidence server-side', () => {
    const o = publicItem(doc, 'u1');
    expect(o.mine).toBe(true);
    expect(o.exactLocation.label).toBe('Exact bench');
    expect(o).not.toHaveProperty('private');
  });
});
