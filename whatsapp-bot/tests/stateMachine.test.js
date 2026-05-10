const { transition } = require('../src/conversation/stateMachine');
const { STATE, FLIGHT_TYPES } = require('../src/conversation/flows');

function freshSession() {
  return { state: null, jwtToken: null, data: {}, lastActivity: Date.now() };
}

function authedSession() {
  return { state: STATE.IDLE, jwtToken: 'jwt-token', data: {}, lastActivity: Date.now() };
}

describe('Auth flow', () => {
  test('unauthenticated user gets username prompt (step 1)', () => {
    const { reply, session } = transition(freshSession(), 'hello');
    expect(reply).toMatch(/username/i);
    expect(session.state).toBe(STATE.AWAIT_USERNAME);
  });

  test('username sent at AWAIT_USERNAME moves to password prompt (step 2)', () => {
    const s = { ...freshSession(), state: STATE.AWAIT_USERNAME };
    const { reply, session } = transition(s, 'pilot1');
    expect(reply).toMatch(/password/i);
    expect(session.state).toBe(STATE.AWAIT_PASSWORD);
    expect(session.data.username).toBe('pilot1');
  });

  test('password issues authenticate apiAction', () => {
    const s = { ...freshSession(), state: STATE.AWAIT_PASSWORD, data: { username: 'pilot1' } };
    const { apiAction, session } = transition(s, 'secret123');
    expect(apiAction.type).toBe('authenticate');
    expect(apiAction.username).toBe('pilot1');
    expect(apiAction.password).toBe('secret123');
    expect(session.state).toBe(STATE.IDLE);
  });
});

describe('IDLE commands', () => {
  test('help returns help text', () => {
    const { reply } = transition(authedSession(), 'help');
    expect(reply).toMatch(/bookings/i);
  });

  test('logout clears jwt', () => {
    const { session, reply } = transition(authedSession(), 'logout');
    expect(session.jwtToken).toBeNull();
    expect(reply).toMatch(/signed out/i);
  });

  test('bookings triggers listBookings', () => {
    const { apiAction } = transition(authedSession(), 'bookings');
    expect(apiAction.type).toBe('listBookings');
  });

  test('book triggers listAircraftsForBooking and moves state', () => {
    const { apiAction, session } = transition(authedSession(), 'book');
    expect(apiAction.type).toBe('listAircraftsForBooking');
    expect(session.state).toBe(STATE.AWAIT_BOOK_AIRCRAFT);
  });

  test('unknown command returns help', () => {
    const { reply } = transition(authedSession(), 'foobar');
    expect(reply).toMatch(/didn't understand/i);
  });
});

describe('Booking creation flow', () => {
  const mockAircraftList = [
    { aircraftUuid: 'uuid-1', registration: 'CS-ABC' },
    { aircraftUuid: 'uuid-2', registration: 'CS-DEF' },
  ];

  test('selecting aircraft by number stores uuid and moves to type', () => {
    const s = { ...authedSession(), state: STATE.AWAIT_BOOK_AIRCRAFT, data: { _aircraftList: mockAircraftList } };
    const { session } = transition(s, '1');
    expect(session.data.aircraftUuid).toBe('uuid-1');
    expect(session.state).toBe(STATE.AWAIT_BOOK_TYPE);
  });

  test('invalid aircraft number keeps state', () => {
    const s = { ...authedSession(), state: STATE.AWAIT_BOOK_AIRCRAFT, data: { _aircraftList: mockAircraftList } };
    const { session, reply } = transition(s, '99');
    expect(session.state).toBe(STATE.AWAIT_BOOK_AIRCRAFT);
    expect(reply).toMatch(/number/i);
  });

  test('full booking flow reaches createBooking apiAction', () => {
    let s = { ...authedSession(), state: STATE.AWAIT_BOOK_AIRCRAFT, data: { _aircraftList: mockAircraftList } };
    s = transition(s, '1').session;
    s = transition(s, '1').session; // INSTRUCTION
    s = transition(s, '1').session; // VFR
    s = transition(s, '2025-06-01 09:00').session; // start
    const result = transition(s, '2025-06-01 11:00');
    expect(result.apiAction.type).toBe('createBooking');
    expect(result.apiAction.aircraftUuid).toBe('uuid-1');
    expect(result.apiAction.flightType).toBe(FLIGHT_TYPES[0]);
    expect(result.session.state).toBe(STATE.IDLE);
  });
});

describe('Flight log flow', () => {
  const mockAircraftList = [{ aircraftUuid: 'uuid-1', registration: 'CS-ABC' }];

  test('full flight log flow reaches createFlight apiAction', () => {
    let s = { ...authedSession(), state: STATE.AWAIT_FLIGHT_AIRCRAFT, data: { _aircraftList: mockAircraftList } };
    s = transition(s, '1').session; // pick aircraft
    s = transition(s, '1').session; // INSTRUCTION
    s = transition(s, '1').session; // VFR
    s = transition(s, 'LPCO').session; // dep
    s = transition(s, 'LPPT').session; // arr
    s = transition(s, '2025-06-01 10:00').session; // takeoff
    const result = transition(s, '2025-06-01 11:30');
    expect(result.apiAction.type).toBe('createFlight');
    expect(result.apiAction.departureAerodrome).toBe('LPCO');
    expect(result.apiAction.arrivalAerodrome).toBe('LPPT');
    expect(result.session.state).toBe(STATE.IDLE);
  });
});

describe('Cancel', () => {
  test('cancel from mid-booking returns to IDLE', () => {
    const s = { ...authedSession(), state: STATE.AWAIT_BOOK_START, data: { aircraftUuid: 'x' } };
    const { session, reply } = transition(s, 'cancel');
    expect(session.state).toBe(STATE.IDLE);
    expect(reply).toMatch(/cancelled/i);
  });

  test('cancel does not work from IDLE (treated as unknown command)', () => {
    const { reply } = transition(authedSession(), 'cancel');
    expect(reply).toMatch(/didn't understand/i);
  });
});

describe('DateTime parsing', () => {
  const { parseDateTime } = require('../src/conversation/stateMachine');

  test('valid datetime returns ISO string', () => {
    expect(parseDateTime('2025-06-01 10:30')).toMatch(/2025-06-01T10:30/);
  });

  test('invalid datetime returns null', () => {
    expect(parseDateTime('not a date')).toBeNull();
  });
});
