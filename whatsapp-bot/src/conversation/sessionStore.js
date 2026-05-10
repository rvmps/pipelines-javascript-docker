const TTL_MS = (parseInt(process.env.SESSION_TTL_MINUTES, 10) || 60) * 60 * 1000;

const store = new Map();

function defaultSession() {
  return {
    state: null,
    jwtToken: null,
    data: {},
    lastActivity: Date.now(),
  };
}

function get(phoneNumber) {
  const session = store.get(phoneNumber) || defaultSession();
  session.lastActivity = Date.now();
  store.set(phoneNumber, session);
  return session;
}

function save(phoneNumber, session) {
  session.lastActivity = Date.now();
  store.set(phoneNumber, session);
}

function clear(phoneNumber) {
  store.delete(phoneNumber);
}

// Sweep expired sessions every 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, session] of store.entries()) {
    if (now - session.lastActivity > TTL_MS) store.delete(key);
  }
}, 15 * 60 * 1000).unref();

module.exports = { get, save, clear };
