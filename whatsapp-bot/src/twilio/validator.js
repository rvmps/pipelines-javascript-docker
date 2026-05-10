const twilio = require('twilio');

function validateTwilioSignature(req, res, next) {
  if (process.env.NODE_ENV === 'test') return next();

  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const signature = req.headers['x-twilio-signature'] || '';
  const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

  const valid = twilio.validateRequest(authToken, signature, url, req.body);
  if (!valid) return res.status(403).send('Forbidden');
  next();
}

module.exports = { validateTwilioSignature };
