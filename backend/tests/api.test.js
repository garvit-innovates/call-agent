import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

test('GET /api/health returns backend and database status', async () => {
  const res = await axios.get(`${BASE_URL}/api/health`, {
    validateStatus: () => true,
  });
  assert.ok([200, 503].includes(res.status), `Unexpected status ${res.status}`);
  assert.ok(res.data.timestamp);
  assert.ok('database' in res.data);
  assert.ok('services' in res.data);
  assert.ok('exotel' in res.data);
});

test('POST /api/calls/start rejects invalid phone number', async () => {
  const res = await axios.post(
    `${BASE_URL}/api/calls/start`,
    { phoneNumber: '12345', mode: 'mock' },
    { validateStatus: () => true }
  );
  assert.equal(res.status, 400);
  assert.equal(res.data.success, false);
});

test('POST /api/calls/start rejects exotel without explicit confirmation', async () => {
  const res = await axios.post(
    `${BASE_URL}/api/calls/start`,
    { phoneNumber: '+919876543210', mode: 'exotel' },
    { validateStatus: () => true }
  );
  assert.ok([400, 409, 503].includes(res.status));
  assert.equal(res.data.success, false);
});

test('GET /api/calls returns array when MongoDB is connected', async () => {
  const health = await axios.get(`${BASE_URL}/api/health`, { validateStatus: () => true });
  if (health.status !== 200) {
    return; // Skip DB test if MongoDB is not running in this environment
  }
  const res = await axios.get(`${BASE_URL}/api/calls`);
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
  assert.ok(Array.isArray(res.data.data));
});

test('Mock call lifecycle: start -> duplicate prevented -> end -> retrieve', async () => {
  const health = await axios.get(`${BASE_URL}/api/health`, { validateStatus: () => true });
  if (health.status !== 200) {
    return;
  }

  // 1. Start call
  const startRes = await axios.post(`${BASE_URL}/api/calls/start`, {
    phoneNumber: '+919876543210',
    mode: 'mock',
  });
  assert.equal(startRes.status, 201);
  assert.equal(startRes.data.success, true);
  const callId = startRes.data.data.call._id;
  assert.ok(callId);
  assert.ok(startRes.data.data.greeting?.text);

  try {
    // 2. Duplicate active call prevention
    const dupRes = await axios.post(
      `${BASE_URL}/api/calls/start`,
      { phoneNumber: '+919876543211', mode: 'mock' },
      { validateStatus: () => true }
    );
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.data.error.code, 'DUPLICATE_ACTIVE_CALL');
  } finally {
    // 3. End call
    const endRes = await axios.post(`${BASE_URL}/api/calls/end`, {
      callId,
      duration: 12,
    });
    assert.equal(endRes.status, 200);
    assert.equal(endRes.data.success, true);
    assert.equal(endRes.data.data.call.callStatus, 'Completed');
  }

  // 4. Retrieve call details
  const detailRes = await axios.get(`${BASE_URL}/api/calls/${callId}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.data.data.customerPhone, '+919876543210');
  assert.ok(Array.isArray(detailRes.data.data.messages));
  assert.ok(detailRes.data.data.messages.length >= 1);
});
