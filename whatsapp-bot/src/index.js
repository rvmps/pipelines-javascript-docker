require('dotenv').config();
const express = require('express');
const webhookRouter = require('./webhook');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
app.use('/webhook', webhookRouter);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`whatsapp-flight-bot listening on port ${PORT}`);
});

module.exports = app;
