const { google } = require('googleapis');
const path = require('path');
require('dotenv').config();

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const SHEET_NAME = 'Pain Signals';
const HEADERS = [
  'ICP Status', 'Name', 'Role (Parsed)', 'Company (Parsed)', 'Raw Headline',
  'Industry', 'Profile URL', 'Post Content', 'Post Date',
  'Pain Keywords Found', 'Search Query', 'ICP Notes', 'Scraped At', 'Post URL'
];

function getAuth() {
  const scopes = ['https://www.googleapis.com/auth/spreadsheets'];

  // In CI / cloud, credentials come from a base64-encoded env var. Locally,
  // they're read from credentials.json next to the script.
  if (process.env.GOOGLE_CREDENTIALS_BASE64) {
    const decoded = Buffer.from(process.env.GOOGLE_CREDENTIALS_BASE64, 'base64').toString('utf8');
    return new google.auth.GoogleAuth({ credentials: JSON.parse(decoded), scopes });
  }

  return new google.auth.GoogleAuth({
    keyFile: path.join(__dirname, 'credentials.json'),
    scopes,
  });
}

async function ensureSheet(sheets) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const exists = meta.data.sheets.some(s => s.properties.title === SHEET_NAME);
  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      resource: { requests: [{ addSheet: { properties: { title: SHEET_NAME } } }] },
    });
    console.log(`📄 Created tab "${SHEET_NAME}"`);
  }
}

async function ensureHeaders() {
  const sheets = google.sheets({ version: 'v4', auth: getAuth() });
  await ensureSheet(sheets);

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A1:N1`,
  });

  const current = res.data.values?.[0] || [];
  const matches = current.length === HEADERS.length &&
    HEADERS.every((h, i) => current[i] === h);

  if (!matches) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A1:N1`,
      valueInputOption: 'RAW',
      resource: { values: [HEADERS] },
    });
    console.log(current.length === 0
      ? '📋 Headers written to sheet'
      : '📋 Headers updated (schema changed — old rows may be misaligned with new headers)');
  }
}

async function appendToSheet(rows) {
  if (!rows.length) return;
  const sheets = google.sheets({ version: 'v4', auth: getAuth() });
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A:N`,
    valueInputOption: 'USER_ENTERED',
    resource: { values: rows },
  });
}

// Sheet is canonical for dedup — survives seen_urls.json resets and manual edits.
// Returns { profileUrls, postUrls } as raw arrays; caller normalizes.
async function getExistingUrls() {
  const sheets = google.sheets({ version: 'v4', auth: getAuth() });
  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SPREADSHEET_ID,
    ranges: [`${SHEET_NAME}!G2:G`, `${SHEET_NAME}!N2:N`],
  });
  const profileUrls = (res.data.valueRanges?.[0]?.values || []).flat().filter(Boolean);
  const postUrls = (res.data.valueRanges?.[1]?.values || []).flat().filter(Boolean);
  return { profileUrls, postUrls };
}

module.exports = { ensureHeaders, appendToSheet, getExistingUrls };
