const axios = require('axios');
const MockAdapter = require('axios-mock-adapter');

// Must set env before requiring the module
process.env.FLIGHT_GRID_BASE_URL = 'https://test.flightgrid.net';

const client = require('../src/api/flightGridClient');

let mock;

beforeEach(() => {
  mock = new MockAdapter(axios);
});

afterEach(() => {
  mock.restore();
});

const TOKEN = 'test-jwt';

describe('authenticate', () => {
  test('POST /api/auth/signin and returns token', async () => {
    mock.onPost('https://test.flightgrid.net/api/auth/signin').reply(200, { success: true, token: 'jwt123' });
    const res = await client.authenticate('user', 'pass', 'op-uuid');
    expect(res.token).toBe('jwt123');
  });

  test('propagates non-200 as error', async () => {
    mock.onPost('https://test.flightgrid.net/api/auth/signin').reply(401, {});
    await expect(client.authenticate('bad', 'creds', '')).rejects.toThrow();
  });
});

describe('listAircrafts', () => {
  test('GET /api/aircrafts with Bearer token', async () => {
    mock.onGet('https://test.flightgrid.net/api/aircrafts').reply((config) => {
      expect(config.headers.Authorization).toBe(`Bearer ${TOKEN}`);
      return [200, { content: [], totalElements: 0 }];
    });
    const res = await client.listAircrafts(TOKEN);
    expect(res.content).toEqual([]);
  });
});

describe('listBookings', () => {
  test('POST /api/aircraft-bookings/list', async () => {
    mock.onPost('https://test.flightgrid.net/api/aircraft-bookings/list').reply(200, { content: [], totalElements: 0 });
    const res = await client.listBookings(TOKEN, { sinceDay: '2025-01-01' });
    expect(res.content).toEqual([]);
  });
});

describe('createBooking', () => {
  test('POST /api/aircraft-bookings returns booking', async () => {
    const booking = { id: 42, status: 'PENDING', aircraftRegistration: 'CS-ABC' };
    mock.onPost('https://test.flightgrid.net/api/aircraft-bookings').reply(201, booking);
    const res = await client.createBooking(TOKEN, { aircraftUuid: 'u', flightType: 'RENTAL' });
    expect(res.id).toBe(42);
  });
});

describe('listFlights', () => {
  test('POST /api/flights/list', async () => {
    mock.onPost('https://test.flightgrid.net/api/flights/list').reply(200, { content: [], totalElements: 0 });
    const res = await client.listFlights(TOKEN);
    expect(Array.isArray(res.content)).toBe(true);
  });
});

describe('createFlight', () => {
  test('POST /api/flights returns flight', async () => {
    const flight = { flightUuid: 'f-uuid', flightTimeMinutes: 90 };
    mock.onPost('https://test.flightgrid.net/api/flights').reply(201, flight);
    const res = await client.createFlight(TOKEN, {});
    expect(res.flightUuid).toBe('f-uuid');
  });
});

describe('listMaintenanceTasks', () => {
  test('POST /api/maintenance-tasks/list with WARNING+OVERDUE filter', async () => {
    mock.onPost('https://test.flightgrid.net/api/maintenance-tasks/list').reply((config) => {
      const body = JSON.parse(config.data);
      expect(body.status).toContain('OVERDUE');
      return [200, { content: [] }];
    });
    await client.listMaintenanceTasks(TOKEN);
  });
});

describe('listDocuments', () => {
  test('POST /api/documents/list', async () => {
    mock.onPost('https://test.flightgrid.net/api/documents/list').reply(200, { content: [] });
    const res = await client.listDocuments(TOKEN);
    expect(res.content).toEqual([]);
  });
});
