process.env.NODE_ENV = 'test';
process.env.FLIGHT_GRID_BASE_URL = 'https://test.flightgrid.net';
process.env.TWILIO_ACCOUNT_SID = 'ACtest';
process.env.TWILIO_AUTH_TOKEN = 'testtoken';

const request = require('supertest');
const express = require('express');
const webhookRouter = require('../src/webhook');
const sessionStore = require('../src/conversation/sessionStore');
const api = require('../src/api/flightGridClient');

jest.mock('../src/api/flightGridClient');

function buildApp() {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use('/webhook', webhookRouter);
  return app;
}

function post(app, body) {
  return request(app).post('/webhook').type('form').send(body);
}

const FROM = 'whatsapp:+351911234567';

beforeEach(() => {
  sessionStore.clear(FROM);
  jest.clearAllMocks();
});

describe('GET /health', () => {
  test('200 ok', async () => {
    const app = express();
    app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });
});

describe('unauthenticated user', () => {
  test('any message triggers username prompt', async () => {
    const app = buildApp();
    const res = await post(app, { From: FROM, Body: 'hello' });
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/username/i);
  });
});

describe('authentication flow', () => {
  test('successful login returns welcome', async () => {
    api.authenticate.mockResolvedValue({ success: true, token: 'jwt-abc' });
    const app = buildApp();
    await post(app, { From: FROM, Body: 'start' });    // triggers username prompt
    await post(app, { From: FROM, Body: 'pilot1' });   // enters username
    const res = await post(app, { From: FROM, Body: 'secret' }); // enters password
    expect(res.text).toMatch(/welcome/i);
    expect(res.text).toMatch(/logged in/i);
  });

  test('failed login shows error and re-prompts username', async () => {
    api.authenticate.mockResolvedValue({ success: false, errorMessage: 'Wrong password' });
    const app = buildApp();
    await post(app, { From: FROM, Body: 'start' });    // triggers username prompt
    await post(app, { From: FROM, Body: 'pilot1' });   // enters username
    const res = await post(app, { From: FROM, Body: 'wrong' }); // enters wrong password
    expect(res.text).toMatch(/login failed/i);
    expect(res.text).toMatch(/username/i);
  });
});

describe('IDLE commands after auth', () => {
  async function loginUser(app) {
    api.authenticate.mockResolvedValue({ success: true, token: 'jwt-abc' });
    await post(app, { From: FROM, Body: 'start' });  // trigger prompt
    await post(app, { From: FROM, Body: 'pilot1' }); // username
    await post(app, { From: FROM, Body: 'pass' });   // password → authenticate
  }

  test('bookings command returns booking list', async () => {
    api.listBookings.mockResolvedValue({ content: [], totalElements: 0 });
    const app = buildApp();
    await loginUser(app);
    const res = await post(app, { From: FROM, Body: 'bookings' });
    expect(res.text).toMatch(/bookings/i);
  });

  test('aircraft command returns fleet', async () => {
    api.listAircrafts.mockResolvedValue({ content: [{ aircraftUuid: 'u1', registration: 'CS-ABC', manufacturer: 'Cessna', model: '172', aircraftType: 'SINGLE_ENGINE_PISTON' }] });
    const app = buildApp();
    await loginUser(app);
    const res = await post(app, { From: FROM, Body: 'aircraft' });
    expect(res.text).toMatch(/CS-ABC/);
  });

  test('maintenance command returns tasks', async () => {
    api.listMaintenanceTasks.mockResolvedValue({ content: [] });
    const app = buildApp();
    await loginUser(app);
    const res = await post(app, { From: FROM, Body: 'maintenance' });
    expect(res.text).toMatch(/maintenance/i);
  });

  test('401 from API clears session and prompts login', async () => {
    const err = new Error('Unauthorized');
    err.response = { status: 401 };
    api.listBookings.mockRejectedValue(err);
    const app = buildApp();
    await loginUser(app);
    const res = await post(app, { From: FROM, Body: 'bookings' });
    expect(res.text).toMatch(/session expired/i);
  });

  test('missing From returns 400', async () => {
    const app = buildApp();
    const res = await post(app, { Body: 'hello' });
    expect(res.status).toBe(400);
  });
});
