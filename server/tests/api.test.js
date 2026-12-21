import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../app.js';
import { getSupabaseConfiguration } from '../config/supabase.js';

const fakeCategories = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Academic Concerns', description: 'Classes and academic support.' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Facilities and Equipment', description: 'Campus facilities.' },
  { id: '10000000-0000-4000-8000-000000000003', name: 'Student Services', description: 'Student support.' },
  { id: '10000000-0000-4000-8000-000000000004', name: 'School Environment', description: 'Campus environment.' },
  { id: '10000000-0000-4000-8000-000000000005', name: 'Other', description: 'Other feedback.' },
];

function createFakeRepository() {
  const submissions = [];
  const updates = [];

  return {
    submissions,
    updates,
    async listCategories() {
      return fakeCategories;
    },
    async createFeedback(input) {
      const category = fakeCategories.find((item) => item.name === input.category);
      const record = {
        id: `20000000-0000-4000-8000-${String(submissions.length + 1).padStart(12, '0')}`,
        type: input.type,
        category: { name: category.name },
        message: input.message,
        status: 'Pending',
        created_at: '2026-01-15T09:30:00.000Z',
        updated_at: '2026-01-15T09:30:00.000Z',
      };
      submissions.push(record);
      return record;
    },
    async listFeedback(filters) {
      let rows = [...submissions];
      if (filters.status) rows = rows.filter((item) => item.status === filters.status);
      if (filters.categoryId) {
        const category = fakeCategories.find((item) => item.id === filters.categoryId);
        rows = rows.filter((item) => item.category.name === category?.name);
      }
      if (filters.search) {
        const keywords = filters.search.toLowerCase().split(/\s+/);
        rows = rows.filter((item) => keywords.every((word) => item.message.toLowerCase().includes(word)));
      }
      return rows;
    },
    async updateFeedback({ id, status, adminNote, categoryId }) {
      const record = submissions.find((item) => item.id === id);
      if (!record) return null;
      record.status = status;
      if (categoryId) {
        const category = fakeCategories.find((item) => item.id === categoryId);
        record.category = { id: category.id, name: category.name };
      }
      updates.push({ feedback_id: id, status, admin_note: adminNote });
      return record;
    },
  };
}

let server;
let baseUrl;
let repository;

before(async () => {
  repository = createFakeRepository();
  const app = createApp({
    repository,
    verifyAdminToken: async (token) => token === 'fictional-admin-token'
      ? { id: '30000000-0000-4000-8000-000000000001' }
      : null,
    rateLimitOptions: { windowMs: 60_000, maxRequests: 20 },
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { response, data: await response.json() };
}

describe('CampusVoice required API endpoints', () => {
  it('returns available categories without administrator authentication', async () => {
    const { response, data } = await request('/api/categories');
    assert.equal(response.status, 200);
    assert.equal(data.categories.length, 5);
    assert.equal(data.categories[0].name, 'Academic Concerns');
  });

  it('accepts valid anonymous feedback and always starts Pending', async () => {
    const { response, data } = await request('/api/feedback', {
      method: 'POST',
      body: {
        type: 'complaint',
        category: 'Facilities and Equipment',
        message: 'The sample classroom projector sometimes loses its connection during class.',
      },
    });
    assert.equal(response.status, 201);
    assert.equal(data.feedback.status, 'Pending');
    assert.equal(data.feedback.category, 'Facilities and Equipment');
    assert.equal(repository.submissions.length, 1);
  });

  it('rejects invalid submissions and unsupported identity fields', async () => {
    const invalidType = await request('/api/feedback', {
      method: 'POST',
      body: { type: 'question', category: 'Other', message: 'This is a fictional sample message.' },
    });
    assert.equal(invalidType.response.status, 400);
    assert.equal(invalidType.data.error, 'INVALID_TYPE');

    const personalField = await request('/api/feedback', {
      method: 'POST',
      body: { type: 'suggestion', category: 'Other', message: 'This is a fictional sample message.', student_number: '000000' },
    });
    assert.equal(personalField.response.status, 400);
    assert.equal(personalField.data.error, 'UNSUPPORTED_FIELDS');
  });

  it('protects feedback search and filters from non-administrators', async () => {
    const missingToken = await request('/api/feedback');
    assert.equal(missingToken.response.status, 401);

    const studentToken = await request('/api/feedback', { token: 'fictional-student-token' });
    assert.equal(studentToken.response.status, 403);

    const adminResult = await request('/api/feedback?search=projector&status=Pending', { token: 'fictional-admin-token' });
    assert.equal(adminResult.response.status, 200);
    assert.equal(adminResult.data.count, 1);
  });

  it('validates administrator filters', async () => {
    const { response, data } = await request('/api/feedback?status=Closed', { token: 'fictional-admin-token' });
    assert.equal(response.status, 400);
    assert.equal(data.error, 'INVALID_STATUS');
  });

  it('rejects category corrections that are not in the seeded category list', async () => {
    const feedbackId = repository.submissions[0].id;
    const { response, data } = await request(`/api/feedback/${feedbackId}/status`, {
      method: 'PATCH',
      token: 'fictional-admin-token',
      body: {
        status: 'Under Review',
        category_id: '90000000-0000-4000-8000-000000000001',
      },
    });

    assert.equal(response.status, 400);
    assert.equal(data.error, 'INVALID_CATEGORY_ID');
  });

  it('updates status with an optional note and saves an update record', async () => {
    const feedbackId = repository.submissions[0].id;
    const { response, data } = await request(`/api/feedback/${feedbackId}/status`, {
      method: 'PATCH',
      token: 'fictional-admin-token',
      body: { status: 'Under Review', admin_note: 'Fictional note: include in the next facilities check.' },
    });

    assert.equal(response.status, 200);
    assert.equal(data.feedback.status, 'Under Review');
    assert.equal(repository.updates.length, 1);
    assert.equal(repository.updates[0].status, 'Under Review');
  });

  it('rejects malformed JSON and returns JSON for unknown routes', async () => {
    const malformed = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid',
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error, 'INVALID_JSON');

    const missing = await request('/api/not-a-route');
    assert.equal(missing.response.status, 404);
    assert.equal(missing.data.error, 'NOT_FOUND');
  });

  it('rate limits repeated public submissions', async () => {
    const limitedApp = createApp({
      repository: createFakeRepository(),
      verifyAdminToken: async () => null,
      rateLimitOptions: { windowMs: 60_000, maxRequests: 1 },
    });
    const limitedServer = limitedApp.listen(0, '127.0.0.1');
    await new Promise((resolve) => limitedServer.once('listening', resolve));
    const limitedUrl = `http://127.0.0.1:${limitedServer.address().port}/api/feedback`;
    const body = JSON.stringify({
      type: 'suggestion',
      category: 'Other',
      message: 'A fictional sample suggestion with enough detail.',
    });

    try {
      const firstResponse = await fetch(limitedUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      assert.equal(firstResponse.status, 201);

      const limitedResponse = await fetch(limitedUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      assert.equal(limitedResponse.status, 429);
      assert.equal((await limitedResponse.json()).error, 'RATE_LIMITED');
    } finally {
      await new Promise((resolve, reject) => limitedServer.close((error) => error ? reject(error) : resolve()));
    }
  });
});

