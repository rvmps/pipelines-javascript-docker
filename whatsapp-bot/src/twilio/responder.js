const twilio = require('twilio');

function replyTwiML(res, message) {
  const twiml = new twilio.twiml.MessagingResponse();
  twiml.message(message);
  res.type('text/xml').send(twiml.toString());
}

module.exports = { replyTwiML };
