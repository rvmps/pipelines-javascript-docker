const axios = require('axios');

const BASE_URL = process.env.FLIGHT_GRID_BASE_URL || 'https://dev-app.flightgrid.net';

function makeClient(token) {
  return axios.create({
    baseURL: BASE_URL,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    timeout: 10000,
  });
}

async function authenticate(username, password, operatorUuid) {
  const client = makeClient(null);
  const res = await client.post('/api/auth/signin', { username, password, operatorUuid: operatorUuid || '' });
  return res.data; // { success, token, errorMessage }
}

async function listAircrafts(token) {
  const res = await makeClient(token).get('/api/aircrafts', { params: { page: 0, size: 50 } });
  return res.data; // AircraftPageResponse
}

async function listBookings(token, filter = {}) {
  const res = await makeClient(token).post('/api/aircraft-bookings/list', {
    page: 0,
    size: 10,
    ...filter,
  });
  return res.data; // AircraftBookingPageResponse
}

async function createBooking(token, request) {
  const res = await makeClient(token).post('/api/aircraft-bookings', request);
  return res.data; // AircraftBooking
}

async function cancelBooking(token, bookingId, reason) {
  const res = await makeClient(token).post(`/api/aircraft-bookings/${bookingId}/cancel`, { reason });
  return res.data;
}

async function listFlights(token, filter = {}) {
  const res = await makeClient(token).post('/api/flights/list', {
    page: 0,
    size: 5,
    orderBy: 'takeoff:DESC',
    ...filter,
  });
  return res.data; // FlightPageResponse
}

async function createFlight(token, request) {
  const res = await makeClient(token).post('/api/flights', request);
  return res.data; // Flight
}

async function listMaintenanceTasks(token, filter = {}) {
  const res = await makeClient(token).post('/api/maintenance-tasks/list', {
    status: ['WARNING', 'OVERDUE'],
    active: true,
    page: 0,
    size: 10,
    ...filter,
  });
  return res.data; // MaintenanceTaskPageResponse
}

async function listDocuments(token, filter = {}) {
  const res = await makeClient(token).post('/api/documents/list', {
    page: 0,
    size: 10,
    ...filter,
  });
  return res.data; // DocumentPageResponse
}

module.exports = {
  authenticate,
  listAircrafts,
  listBookings,
  createBooking,
  cancelBooking,
  listFlights,
  createFlight,
  listMaintenanceTasks,
  listDocuments,
};
