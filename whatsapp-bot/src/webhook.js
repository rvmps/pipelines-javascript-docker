const express = require('express');
const router = express.Router();

const { validateTwilioSignature } = require('./twilio/validator');
const { replyTwiML } = require('./twilio/responder');
const sessionStore = require('./conversation/sessionStore');
const { transition } = require('./conversation/stateMachine');
const { STATE, HELP_TEXT } = require('./conversation/flows');
const api = require('./api/flightGridClient');
const fmt = require('./api/formatters');

router.post('/', validateTwilioSignature, async (req, res) => {
  const from = req.body.From;
  const body = (req.body.Body || '').trim();

  if (!from) return res.status(400).send('Bad Request');

  const session = sessionStore.get(from);

  let result;
  try {
    result = transition(session, body);
  } catch (err) {
    console.error('stateMachine error', err);
    sessionStore.save(from, session);
    return replyTwiML(res, 'Something went wrong. Please try again.');
  }

  const { session: updatedSession, reply: staticReply, apiAction } = result;

  if (!apiAction) {
    sessionStore.save(from, updatedSession);
    return replyTwiML(res, staticReply);
  }

  // Execute API action
  try {
    const msg = await executeAction(updatedSession, apiAction);
    sessionStore.save(from, updatedSession);
    return replyTwiML(res, msg);
  } catch (err) {
    if (err.response && err.response.status === 401) {
      updatedSession.jwtToken = null;
      updatedSession.state = null;
      sessionStore.save(from, updatedSession);
      return replyTwiML(res, 'Session expired. Please log in again.\n\nEnter your *username*:');
    }
    console.error('API error', err.message);
    sessionStore.save(from, updatedSession);
    return replyTwiML(res, `API error: ${err.response?.data?.userMessage || err.message}`);
  }
});

async function executeAction(session, action) {
  const token = session.jwtToken;

  switch (action.type) {
    case 'authenticate': {
      const authRes = await api.authenticate(action.username, action.password, action.operatorUuid);
      if (!authRes.success || !authRes.token) {
        session.state = STATE.AWAIT_USERNAME;
        session.data = {};
        return `❌ Login failed: ${authRes.errorMessage || 'Invalid credentials'}.\n\nEnter your *username*:`;
      }
      session.jwtToken = authRes.token;
      return `✅ Welcome! You are logged in.\n\n${HELP_TEXT}`;
    }

    case 'listAircrafts':
    case 'listAircraftsForBooking':
    case 'listAircraftsForFlight': {
      const page = await api.listAircrafts(token);
      const items = page.content || [];
      session.data._aircraftList = items;
      const formatted = fmt.formatAircraftList(page);
      if (action.type === 'listAircrafts') return `🛩 *Fleet*\n\n${formatted}`;
      return `Choose an aircraft by number:\n\n${formatted}`;
    }

    case 'listBookings': {
      const today = new Date().toISOString().slice(0, 10);
      const page = await api.listBookings(token, { sinceDay: today });
      return `📅 *Upcoming Bookings*\n\n${fmt.formatBookingList(page)}`;
    }

    case 'createBooking': {
      const booking = await api.createBooking(token, {
        aircraftUuid: action.aircraftUuid,
        flightType: action.flightType,
        rules: action.rules,
        routeType: action.routeType,
        startDatetime: action.startDatetime,
        endDatetime: action.endDatetime,
        status: 'PENDING',
      });
      return fmt.formatBookingCreated(booking);
    }

    case 'listFlights': {
      const page = await api.listFlights(token);
      return `✈️ *Recent Flights*\n\n${fmt.formatFlightList(page)}`;
    }

    case 'createFlight': {
      const flight = await api.createFlight(token, {
        aircraftUuid: action.aircraftUuid,
        flightType: action.flightType,
        rules: action.rules,
        routeType: action.routeType,
        departureAerodrome: action.departureAerodrome,
        arrivalAerodrome: action.arrivalAerodrome,
        takeoff: action.takeoff,
        landing: action.landing,
        blockOff: action.blockOff,
        blockOn: action.blockOn,
      });
      return fmt.formatFlightCreated(flight);
    }

    case 'listMaintenance': {
      const page = await api.listMaintenanceTasks(token);
      return `🔧 *Maintenance Tasks*\n\n${fmt.formatMaintenanceList(page)}`;
    }

    case 'listDocuments': {
      const page = await api.listDocuments(token, { expired: true });
      return `📄 *Documents*\n\n${fmt.formatDocumentList(page)}`;
    }

    default:
      return `Unknown action: ${action.type}`;
  }
}

module.exports = router;
