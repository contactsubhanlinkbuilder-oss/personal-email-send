require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const {
  getAuthUrl,
  exchangeCodeForTokens,
  isAuthenticated,
  getSenderProfile,
  sendSingleEmail,
} = require('./gmailClient');

// ---------- Friendly startup check ----------
// A beginner's first error should never be a stack trace. Check for the
// handful of values that MUST be filled in before anything else runs.
function checkEnvOrExit() {
  const required = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI', 'SESSION_SECRET'];
  const placeholderValues = new Set([
    'your-client-id.apps.googleusercontent.com',
    'your-client-secret',
    'replace-with-a-long-random-string',
  ]);

  const missing = required.filter((key) => !process.env[key]);
  const stillPlaceholder = required.filter((key) => placeholderValues.has(process.env[key]));

  if (missing.length > 0 || stillPlaceholder.length > 0) {
    console.error('\n✗ Setup isn\'t finished yet.\n');
    if (missing.length > 0) {
      console.error(`  Missing from .env: ${missing.join(', ')}`);
    }
    if (stillPlaceholder.length > 0) {
      console.error(`  Still set to the example placeholder value: ${stillPlaceholder.join(', ')}`);
    }
    console.error('\n  Open the .env file in this folder and fill these in.');
    console.error('  See README.md, step 3, for exactly where each value comes from.\n');
    process.exit(1);
  }
}
checkEnvOrExit();

const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
  })
);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = parseInt(process.env.MAX_RECIPIENTS_PER_SEND || '450', 10);
const SEND_DELAY_MS = parseInt(process.env.SEND_DELAY_MS || '1500', 10);

// ---------- OAuth flow ----------

app.get('/auth', (req, res) => {
  res.redirect(getAuthUrl());
});

app.get('/oauth2callback', async (req, res) => {
  const { code, error } = req.query;
  if (error) return res.status(400).send(`Authorization failed: ${error}`);
  try {
    await exchangeCodeForTokens(code);
    res.redirect('/?connected=1');
  } catch (err) {
    console.error(err);
    res.status(500).send('Failed to exchange authorization code for tokens.');
  }
});

app.get('/api/status', async (req, res) => {
  try {
    const connected = isAuthenticated();
    const email = connected ? await getSenderProfile() : null;
    res.json({ connected, email });
  } catch (err) {
    res.json({ connected: false, email: null });
  }
});

// ---------- Sending ----------

function parseRecipients(raw) {
  return [...new Set(
    String(raw || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  )];
}

app.post('/api/send', async (req, res) => {
  if (!isAuthenticated()) {
    return res.status(401).json({ error: 'Not connected to Gmail — visit /auth first' });
  }

  const { recipients: rawRecipients, subject, message } = req.body;

  if (!subject?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Subject and message are required' });
  }

  const candidates = parseRecipients(rawRecipients);
  const valid = candidates.filter((e) => EMAIL_REGEX.test(e));
  const invalid = candidates.filter((e) => !EMAIL_REGEX.test(e));

  if (valid.length === 0) {
    return res.status(400).json({ error: 'No valid email addresses found', invalid });
  }

  if (valid.length > MAX_RECIPIENTS) {
    return res.status(400).json({
      error: `${valid.length} recipients exceeds the configured limit of ${MAX_RECIPIENTS} per send (MAX_RECIPIENTS_PER_SEND). This mirrors Gmail's own daily sending cap — splitting a list bigger than this across days protects your account from being flagged.`,
    });
  }

  // Send responses back as they complete via simple polling: we send
  // synchronously here and return one final report. For very large lists
  // you'd want a queue (see the email-campaign-tool project for that
  // pattern) — for personal-scale outreach this is simpler and fine.
  const results = [];
  for (const to of valid) {
    try {
      await sendSingleEmail({ to, subject, bodyText: message });
      results.push({ to, status: 'sent' });
    } catch (err) {
      console.error(`Failed to send to ${to}:`, err.message);
      results.push({ to, status: 'failed', error: err.message });
    }
    await new Promise((resolve) => setTimeout(resolve, SEND_DELAY_MS));
  }

  const sent = results.filter((r) => r.status === 'sent').length;
  const failed = results.filter((r) => r.status === 'failed').length;

  res.json({
    summary: `${sent} sent, ${failed} failed${invalid.length ? `, ${invalid.length} invalid addresses skipped` : ''}`,
    results,
    invalidSkipped: invalid,
  });
});

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  console.log(`\n✓ Personal email sender running at http://localhost:${PORT}`);
  console.log(`  Open that link in your browser to get started.\n`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n✗ Port ${PORT} is already in use — something else is running there.`);
    console.error(`  Either close that other program, or change PORT in your .env file to`);
    console.error(`  a different number (e.g. 3001) and remember to update`);
    console.error(`  GOOGLE_REDIRECT_URI and your Google Cloud redirect URI to match.\n`);
    process.exit(1);
  }
  throw err;
});
