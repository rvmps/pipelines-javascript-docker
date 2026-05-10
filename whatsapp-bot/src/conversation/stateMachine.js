const { STATE, FLIGHT_TYPES, FLIGHT_RULES, HELP_TEXT } = require('./flows');

const CANCEL_WORDS = new Set(['cancel', 'reset', 'stop', 'quit', 'exit', 'back']);

function normalise(text) {
  return (text || '').trim().toLowerCase();
}

function pickFromList(input, list) {
  const n = parseInt(input, 10);
  if (!isNaN(n) && n >= 1 && n <= list.length) return list[n - 1];
  if (list.length && typeof list[0] === 'string') {
    const up = input.toUpperCase();
    return list.find((i) => i.toUpperCase() === up) || null;
  }
  return null;
}

/**
 * Pure state-transition function. Returns { session, reply, apiAction }.
 * apiAction is a plain object describing what the webhook should call on the API.
 * No I/O happens here.
 */
function transition(session, rawInput) {
  const input = normalise(rawInput);
  const s = { ...session, data: { ...session.data } };

  // Cancel always works from any mid-flow state
  if (CANCEL_WORDS.has(input) && s.state !== STATE.IDLE && s.state !== null) {
    s.state = STATE.IDLE;
    s.data = {};
    return { session: s, reply: 'Cancelled. ' + HELP_TEXT, apiAction: null };
  }

  // ── Auth flow ─────────────────────────────────────────────────────────────

  if (!s.jwtToken && s.state !== STATE.AWAIT_USERNAME && s.state !== STATE.AWAIT_PASSWORD) {
    s.state = STATE.AWAIT_USERNAME;
    return { session: s, reply: 'Welcome! Please enter your flight-grid *username*:', apiAction: null };
  }

  if (s.state === STATE.AWAIT_USERNAME || s.state === null) {
    if (!s.jwtToken) {
      s.state = STATE.AWAIT_PASSWORD;
      s.data.username = rawInput.trim();
      return { session: s, reply: 'Enter your *password*:', apiAction: null };
    }
  }

  if (s.state === STATE.AWAIT_PASSWORD) {
    s.state = STATE.IDLE;
    return {
      session: s,
      reply: null, // webhook fills this after API call
      apiAction: {
        type: 'authenticate',
        username: s.data.username,
        password: rawInput.trim(),
      },
    };
  }

  // ── IDLE — route commands ─────────────────────────────────────────────────

  if (s.state === STATE.IDLE || s.state === null) {
    if (input === 'logout') {
      s.jwtToken = null;
      s.state = null;
      s.data = {};
      return { session: s, reply: 'Signed out. Send any message to log in again.', apiAction: null };
    }

    if (input === 'help' || input === 'menu') {
      return { session: s, reply: HELP_TEXT, apiAction: null };
    }

    if (input === 'bookings' || input === 'my bookings') {
      return { session: s, reply: null, apiAction: { type: 'listBookings' } };
    }

    if (input === 'book' || input === 'new booking') {
      s.state = STATE.AWAIT_BOOK_AIRCRAFT;
      return { session: s, reply: null, apiAction: { type: 'listAircraftsForBooking' } };
    }

    if (input === 'flights' || input === 'my flights') {
      return { session: s, reply: null, apiAction: { type: 'listFlights' } };
    }

    if (input === 'log flight' || input === 'new flight') {
      s.state = STATE.AWAIT_FLIGHT_AIRCRAFT;
      return { session: s, reply: null, apiAction: { type: 'listAircraftsForFlight' } };
    }

    if (input === 'maintenance' || input === 'tasks') {
      return { session: s, reply: null, apiAction: { type: 'listMaintenance' } };
    }

    if (input === 'documents' || input === 'docs') {
      return { session: s, reply: null, apiAction: { type: 'listDocuments' } };
    }

    if (input === 'aircraft' || input === 'fleet') {
      return { session: s, reply: null, apiAction: { type: 'listAircrafts' } };
    }

    return {
      session: s,
      reply: `Sorry, I didn't understand that.\n\n${HELP_TEXT}`,
      apiAction: null,
    };
  }

  // ── Booking creation flow ─────────────────────────────────────────────────

  if (s.state === STATE.AWAIT_BOOK_AIRCRAFT) {
    const aircraft = pickFromList(input, s.data._aircraftList || []);
    if (!aircraft) {
      return { session: s, reply: 'Please reply with the number of the aircraft.', apiAction: null };
    }
    s.data.aircraftUuid = aircraft.aircraftUuid;
    s.data.aircraftReg = aircraft.registration;
    s.state = STATE.AWAIT_BOOK_TYPE;
    const list = FLIGHT_TYPES.map((t, i) => `${i + 1}. ${t}`).join('\n');
    return { session: s, reply: `Flight type for *${aircraft.registration}*:\n${list}`, apiAction: null };
  }

  if (s.state === STATE.AWAIT_BOOK_TYPE) {
    const type = pickFromList(input, FLIGHT_TYPES);
    if (!type) {
      return { session: s, reply: `Choose a number 1–${FLIGHT_TYPES.length}.`, apiAction: null };
    }
    s.data.flightType = type;
    s.state = STATE.AWAIT_BOOK_RULES;
    const list = FLIGHT_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n');
    return { session: s, reply: `Flight rules:\n${list}`, apiAction: null };
  }

  if (s.state === STATE.AWAIT_BOOK_RULES) {
    const rules = pickFromList(input, FLIGHT_RULES);
    if (!rules) {
      return { session: s, reply: 'Choose 1 (VFR) or 2 (IFR).', apiAction: null };
    }
    s.data.rules = rules;
    s.state = STATE.AWAIT_BOOK_START;
    return {
      session: s,
      reply: 'Start date/time? Format: *YYYY-MM-DD HH:MM* (UTC)',
      apiAction: null,
    };
  }

  if (s.state === STATE.AWAIT_BOOK_START) {
    const dt = parseDateTime(rawInput);
    if (!dt) return { session: s, reply: 'Invalid date. Use format: *YYYY-MM-DD HH:MM*', apiAction: null };
    s.data.startDatetime = dt;
    s.state = STATE.AWAIT_BOOK_END;
    return { session: s, reply: 'End date/time? Format: *YYYY-MM-DD HH:MM* (UTC)', apiAction: null };
  }

  if (s.state === STATE.AWAIT_BOOK_END) {
    const dt = parseDateTime(rawInput);
    if (!dt) return { session: s, reply: 'Invalid date. Use format: *YYYY-MM-DD HH:MM*', apiAction: null };
    s.data.endDatetime = dt;
    s.state = STATE.IDLE;
    return {
      session: s,
      reply: null,
      apiAction: {
        type: 'createBooking',
        aircraftUuid: s.data.aircraftUuid,
        flightType: s.data.flightType,
        rules: s.data.rules,
        routeType: 'LOCAL',
        startDatetime: s.data.startDatetime,
        endDatetime: s.data.endDatetime,
      },
    };
  }

  // ── Flight log creation flow ──────────────────────────────────────────────

  if (s.state === STATE.AWAIT_FLIGHT_AIRCRAFT) {
    const aircraft = pickFromList(input, s.data._aircraftList || []);
    if (!aircraft) {
      return { session: s, reply: 'Please reply with the number of the aircraft.', apiAction: null };
    }
    s.data.aircraftUuid = aircraft.aircraftUuid;
    s.state = STATE.AWAIT_FLIGHT_TYPE;
    const list = FLIGHT_TYPES.map((t, i) => `${i + 1}. ${t}`).join('\n');
    return { session: s, reply: `Flight type for *${aircraft.registration}*:\n${list}`, apiAction: null };
  }

  if (s.state === STATE.AWAIT_FLIGHT_TYPE) {
    const type = pickFromList(input, FLIGHT_TYPES);
    if (!type) return { session: s, reply: `Choose a number 1–${FLIGHT_TYPES.length}.`, apiAction: null };
    s.data.flightType = type;
    s.state = STATE.AWAIT_FLIGHT_RULES;
    const list = FLIGHT_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n');
    return { session: s, reply: `Flight rules:\n${list}`, apiAction: null };
  }

  if (s.state === STATE.AWAIT_FLIGHT_RULES) {
    const rules = pickFromList(input, FLIGHT_RULES);
    if (!rules) return { session: s, reply: 'Choose 1 (VFR) or 2 (IFR).', apiAction: null };
    s.data.rules = rules;
    s.state = STATE.AWAIT_FLIGHT_DEP;
    return { session: s, reply: 'Departure aerodrome ICAO code? (e.g. LPCO)', apiAction: null };
  }

  if (s.state === STATE.AWAIT_FLIGHT_DEP) {
    s.data.departureAerodrome = rawInput.trim().toUpperCase();
    s.state = STATE.AWAIT_FLIGHT_ARR;
    return { session: s, reply: 'Arrival aerodrome ICAO code? (e.g. LPPT)', apiAction: null };
  }

  if (s.state === STATE.AWAIT_FLIGHT_ARR) {
    s.data.arrivalAerodrome = rawInput.trim().toUpperCase();
    s.state = STATE.AWAIT_FLIGHT_TAKEOFF;
    return { session: s, reply: 'Takeoff date/time? Format: *YYYY-MM-DD HH:MM* (UTC)', apiAction: null };
  }

  if (s.state === STATE.AWAIT_FLIGHT_TAKEOFF) {
    const dt = parseDateTime(rawInput);
    if (!dt) return { session: s, reply: 'Invalid date. Use: *YYYY-MM-DD HH:MM*', apiAction: null };
    s.data.takeoff = dt;
    s.state = STATE.AWAIT_FLIGHT_LANDING;
    return { session: s, reply: 'Landing date/time? Format: *YYYY-MM-DD HH:MM* (UTC)', apiAction: null };
  }

  if (s.state === STATE.AWAIT_FLIGHT_LANDING) {
    const dt = parseDateTime(rawInput);
    if (!dt) return { session: s, reply: 'Invalid date. Use: *YYYY-MM-DD HH:MM*', apiAction: null };
    s.data.landing = dt;
    s.state = STATE.IDLE;
    return {
      session: s,
      reply: null,
      apiAction: {
        type: 'createFlight',
        aircraftUuid: s.data.aircraftUuid,
        flightType: s.data.flightType,
        rules: s.data.rules,
        routeType: 'X_COUNTRY',
        departureAerodrome: s.data.departureAerodrome,
        arrivalAerodrome: s.data.arrivalAerodrome,
        takeoff: s.data.takeoff,
        landing: s.data.landing,
        blockOff: s.data.takeoff,
        blockOn: s.data.landing,
      },
    };
  }

  return { session: s, reply: `Unexpected state. ${HELP_TEXT}`, apiAction: null };
}

function parseDateTime(raw) {
  const clean = raw.trim().replace(/[./]/g, '-');
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(clean)) return null;
  const iso = `${clean.replace(' ', 'T')}:00Z`;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

module.exports = { transition, parseDateTime };
