const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const TOKEN_PATH = path.join(__dirname, '.tokens.json'); // gitignored, local only

const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getAuthUrl() {
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline', // needed to get a refresh_token
    prompt: 'consent',      // forces refresh_token on repeat auth too
    scope: SCOPES,
  });
}

async function exchangeCodeForTokens(code) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  saveTokens(tokens);
  return tokens;
}

function saveTokens(tokens) {
  // For a genuinely personal/local tool, a local file is fine. For anything
  // shared or deployed, swap this for your host's secret manager or an
  // encrypted DB column instead.
  const existing = loadTokens() || {};
  fs.writeFileSync(TOKEN_PATH, JSON.stringify({ ...existing, ...tokens }, null, 2));
}

function loadTokens() {
  if (!fs.existsSync(TOKEN_PATH)) return null;
  return JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf-8'));
}

function isAuthenticated() {
  const tokens = loadTokens();
  return Boolean(tokens?.refresh_token || tokens?.access_token);
}

async function getAuthenticatedClient() {
  const tokens = loadTokens();
  if (!tokens) throw new Error('Not authenticated — visit /auth first');

  const client = createOAuthClient();
  client.setCredentials(tokens);

  // Persist refreshed access tokens as they rotate
  client.on('tokens', (newTokens) => {
    saveTokens(newTokens);
  });

  return client;
}

async function getSenderProfile() {
  const auth = await getAuthenticatedClient();
  const gmail = google.gmail({ version: 'v1', auth });
  const { data } = await gmail.users.getProfile({ userId: 'me' });
  return data.emailAddress; // the *actual* authenticated account, not a hardcoded string
}

function buildRawMessage({ from, to, subject, bodyText }) {
  const messageParts = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset=utf-8',
    'MIME-Version: 1.0',
    '',
    bodyText,
  ];
  const message = messageParts.join('\n');
  return Buffer.from(message)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function sendSingleEmail({ to, subject, bodyText }) {
  const auth = await getAuthenticatedClient();
  const gmail = google.gmail({ version: 'v1', auth });
  const from = await getSenderProfile();

  const raw = buildRawMessage({ from, to, subject, bodyText });

  const result = await gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw },
  });

  return { messageId: result.data.id };
}

module.exports = {
  getAuthUrl,
  exchangeCodeForTokens,
  isAuthenticated,
  getSenderProfile,
  sendSingleEmail,
};
