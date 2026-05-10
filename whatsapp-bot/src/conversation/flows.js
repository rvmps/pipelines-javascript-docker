const STATE = {
  // Auth
  AWAIT_USERNAME: 'AWAIT_USERNAME',
  AWAIT_PASSWORD: 'AWAIT_PASSWORD',
  // Booking creation
  AWAIT_BOOK_AIRCRAFT: 'AWAIT_BOOK_AIRCRAFT',
  AWAIT_BOOK_TYPE: 'AWAIT_BOOK_TYPE',
  AWAIT_BOOK_RULES: 'AWAIT_BOOK_RULES',
  AWAIT_BOOK_START: 'AWAIT_BOOK_START',
  AWAIT_BOOK_END: 'AWAIT_BOOK_END',
  // Flight log creation
  AWAIT_FLIGHT_AIRCRAFT: 'AWAIT_FLIGHT_AIRCRAFT',
  AWAIT_FLIGHT_DEP: 'AWAIT_FLIGHT_DEP',
  AWAIT_FLIGHT_ARR: 'AWAIT_FLIGHT_ARR',
  AWAIT_FLIGHT_TYPE: 'AWAIT_FLIGHT_TYPE',
  AWAIT_FLIGHT_RULES: 'AWAIT_FLIGHT_RULES',
  AWAIT_FLIGHT_TAKEOFF: 'AWAIT_FLIGHT_TAKEOFF',
  AWAIT_FLIGHT_LANDING: 'AWAIT_FLIGHT_LANDING',
  // Stable
  IDLE: 'IDLE',
};

const FLIGHT_TYPES = ['INSTRUCTION', 'TRAINING', 'RENTAL', 'TECHNICAL', 'EXAM'];
const FLIGHT_RULES = ['VFR', 'IFR'];

const HELP_TEXT = `Available commands:
• *bookings* — your upcoming bookings
• *book* — create a new booking
• *flights* — your recent flight log
• *log flight* — log a new flight
• *maintenance* — overdue/warning tasks
• *documents* — expiring documents
• *aircraft* — fleet list
• *logout* — sign out
• *help* — show this menu`;

module.exports = { STATE, FLIGHT_TYPES, FLIGHT_RULES, HELP_TEXT };
