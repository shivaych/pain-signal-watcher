/**
 * LinkedIn Pain Signal Watcher
 *
 * Uses Google Dorks (via Serper.dev API) to find LinkedIn posts and profiles
 * matching HR pain signals at BFSI companies. No LinkedIn account or cookies needed.
 */

const fs = require('fs');
const path = require('path');
const { googleSearch, parseLinkedInTitle } = require('./serper');
const { DORK_QUERIES, PAIN_KEYWORDS } = require('./keywords');
const { ensureHeaders, appendToSheet, getExistingUrls } = require('./sheets');
const { qualifyLead } = require('./icp');
const { parseLinkedInResult, nameFromPostUrl } = require('./ai-parser');
const { notifyLead } = require('./slack');
require('dotenv').config();

const IS_TEST = process.argv.includes('--test');
const SEEN_FILE = path.join(__dirname, 'seen_urls.json');
const results = [];

// Load seen URLs from previous runs so we never send duplicate leads
function loadSeenUrls() {
  try {
    return new Set(JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8')));
  } catch {
    return new Set();
  }
}

function saveSeenUrls(seenUrls) {
  fs.writeFileSync(SEEN_FILE, JSON.stringify([...seenUrls], null, 2));
}

const seenUrls = loadSeenUrls();
// Profile URLs from sheet — catches "same person, different post" duplicates.
// Populated in run() via getExistingUrls(); kept as a module-level set so processQuery
// can read it without threading another argument through.
const seenProfileUrls = new Set();

// ─── Helpers ─────────────────────────────────────────────────────────────────

function delay(ms) {
  return new Promise(r => setTimeout(r, ms + Math.random() * 1000));
}

// Extract the LinkedIn profile URL from a post URL slug
function profileUrlFromPost(postUrl) {
  const m = postUrl.match(/linkedin\.com\/posts\/([a-z0-9][a-z0-9-]+?)(?:_[a-z]|-\d{4,})/i);
  if (!m) return '';
  // Strip trailing digits AND trailing dashes — slug shouldn't end with either
  const slug = m[1].replace(/-\d+$/, '').replace(/-+$/, '');
  return `https://www.linkedin.com/in/${slug}`;
}

// Convert Serper's relative dates ("1 day ago", "3 weeks ago") to absolute ISO-ish dates.
// Returns the input unchanged if it's already an absolute date or empty.
function normalizeDate(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  const rel = s.match(/^(\d+)\s+(hour|day|week|month|year)s?\s+ago$/i);
  if (!rel) return s; // already absolute (e.g. "May 1, 2026") or unparseable — leave as-is
  const n = parseInt(rel[1], 10);
  const unit = rel[2].toLowerCase();
  const daysPer = { hour: 0, day: 1, week: 7, month: 30, year: 365 };
  const d = new Date();
  d.setDate(d.getDate() - n * (daysPer[unit] ?? 0));
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

// Normalize URL for dedup so the same post under different forms collapses to one key.
// Handles: scheme, country subdomain (in./uk./ca./www.), trailing slash, fragment.
// CRITICAL: preserves case of the path — LinkedIn's post-URL trailing hash
// (e.g. "-DRox", "-CQu9") is case-sensitive and lowercasing it breaks the URL.
function normalizeUrl(rawUrl) {
  if (!rawUrl) return '';
  const stripped = rawUrl.split('?')[0].split('#')[0].trim();
  const match = stripped.match(/^(https?:\/\/)([^/]+)(.*)$/i);
  if (!match) return stripped;
  let [, scheme, host, path] = match;
  scheme = 'https://';
  host = host.toLowerCase();
  // Collapse country subdomains and no-subdomain to canonical www.linkedin.com
  if (/^[a-z]{2,3}\.linkedin\.com$/.test(host) || host === 'linkedin.com') {
    host = 'www.linkedin.com';
  }
  path = path.replace(/\/+$/, '');
  return scheme + host + path;
}

function matchPainKeywords(text) {
  const lower = (text || '').toLowerCase();
  return PAIN_KEYWORDS.filter(k => lower.includes(k));
}

// Sentence/topic detector. A real person's name is 2–5 words, no leading verb/article.
function looksLikePostTitle(s) {
  if (!s) return false;
  const t = s.trim();
  const words = t.split(/\s+/);
  if (words.length > 5) return true;
  if (/^(How|Why|What|When|Where|Who|Which|The|A|An|Is|Are|Was|Were|Building|Decoding|Understanding|Exploring|Deciphering|Introducing|Announcing|My|Our|Your|This|That|These|Stop|Hot|We|If|It|To|For|From|In|Of|On|Beyond|Inside|Cracking|Reimagining|Rethinking|Top|Best|How-to|HR|People)\b/i.test(t)) return true;
  return false;
}

function buildRow(name, jobTitle, company, rawHeadline, profileUrl, postUrl, snippet, postDate, sourceQuery, isIndia) {
  const sourceUrl = postUrl || profileUrl;
  if (!sourceUrl) return null;
  // Dedup check happens upstream in processQuery before any API spend; mark seen here
  // so disqualified rows still get tracked and aren't re-processed next run.
  seenUrls.add(sourceUrl);

  // Drop non-India results
  if (isIndia === false) {
    console.log(`  ⏭  Not India: ${name || profileUrl}`);
    return null;
  }

  // Drop rows where we can't identify who the person is
  if (!name && !company) return null;

  const painMatches = matchPainKeywords(snippet);
  const icp = qualifyLead(jobTitle || rawHeadline, company || '');

  if (icp.status === 'Disqualified') {
    console.log(`  ⛔ Disqualified: ${name} — ${icp.notes.split('|')[0].trim()}`);
    return null;
  }

  return [
    icp.status,
    name || '',
    icp.role,
    icp.company,
    rawHeadline,
    icp.industry,
    profileUrl || '',
    (snippet || '').substring(0, 500),
    postDate || '',
    painMatches.join(', '),
    sourceQuery,
    icp.notes,
    new Date().toISOString(),
    postUrl || '',
  ];
}

// ─── Process one Google Dork query ───────────────────────────────────────────

async function processQuery(query) {
  console.log(`\n🔍 Dorking: "${query.substring(0, 80)}..."`);

  // Past month — fresh pain signals only. Cross-run dedup also catches re-surfaced posts.
  const tbs = 'qdr:m';

  let googleResults;
  try {
    googleResults = await googleSearch(query, 10, tbs);
  } catch (err) {
    console.error(`  ❌ Serper error: ${err.message}`);
    return;
  }

  console.log(`  📄 Google returned ${googleResults.length} results`);

  for (const result of googleResults) {
    const url = result.link || '';
    if (!url.includes('linkedin.com')) continue;

    const cleanUrl = normalizeUrl(url);

    // ── Post-only mode: skip everything that isn't a /posts/ or /pulse/ URL ──
    const isPost = cleanUrl.includes('/posts/') || cleanUrl.includes('/pulse/');
    if (!isPost) {
      console.log(`  ⏭  Not a post: ${cleanUrl.substring(0, 80)}`);
      continue;
    }

    const postUrl = cleanUrl;
    let profileUrl = profileUrlFromPost(cleanUrl);

    if (!profileUrl) {
      console.log(`  ⚠️  Couldn't extract author profile from: ${cleanUrl.substring(0, 80)}`);
      continue;
    }

    // Skip already-seen posts BEFORE spending Serper + OpenAI quota on them.
    if (seenUrls.has(postUrl)) {
      console.log(`  🔁 Already seen: ${postUrl.substring(0, 80)}`);
      continue;
    }

    // Person-level dedup: same author appearing on a different post URL.
    if (seenProfileUrls.has(profileUrl)) {
      console.log(`  🔁 Author already in sheet: ${profileUrl.substring(0, 80)}`);
      seenUrls.add(postUrl); // track the new post URL too so we don't recheck next run
      continue;
    }

    const snippet = result.snippet || '';
    const postDate = normalizeDate(result.date || '');

    // ── AI extraction: post title + snippet → structured fields ──
    const aiData = await parseLinkedInResult(result.title, snippet, cleanUrl);

    let name = '', jobTitle = '', company = '', rawHeadline = '', isIndia = null;

    if (aiData) {
      const clean = v => (v && v !== 'null' && v !== 'undefined') ? v.trim() : '';
      name = clean(aiData.name);
      jobTitle = clean(aiData.job_title);
      company = clean(aiData.company);
      isIndia = aiData.is_india ?? null;
      rawHeadline = [jobTitle, company].filter(Boolean).join(' at ');

      // ── Pain-signal gate: drop announcements/news/career-moves/generic advice ──
      if (aiData.is_pain_signal === false) {
        console.log(`  📰 Not a pain signal: ${name || cleanUrl.substring(0, 60)}`);
        console.log(`     Snippet: "${(snippet || '').substring(0, 200)}"`);
        console.log(`     Post URL: ${cleanUrl}`);
        continue;
      }
    }

    // ── Non-AI fallbacks (in case OpenAI is unavailable or returned junk) ──
    if (!name) {
      name = nameFromPostUrl(cleanUrl);
      const { name: tName, headline } = parseLinkedInTitle(result.title);
      if (tName && !looksLikePostTitle(tName)) {
        name = name || tName;
      }
      rawHeadline = rawHeadline || headline || '';
    }

    // ── Final safety: if name still looks like a post title, drop it ──
    if (name && looksLikePostTitle(name)) {
      console.log(`  📝 Name looks like post title, clearing: "${name}"`);
      name = '';
    }

    const row = buildRow(
      name, jobTitle, company, rawHeadline,
      profileUrl, postUrl,
      snippet, postDate,
      query.substring(0, 100), isIndia
    );

    if (row) {
      results.push(row);
      if (profileUrl) seenProfileUrls.add(profileUrl);
      console.log(`  ✅ ${row[0]}: ${name} — ${row[2] || rawHeadline} @ ${row[3] || company}`);
      if (row[0] === 'Qualified' || row[0] === 'Needs Review') {
        await notifyLead(row);
      }
    }
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  console.log('🚀 Pain Signal Watcher');
  if (IS_TEST) console.log('⚠️  Test mode — first 3 queries only');

  const hasAI = !!process.env.OPENAI_API_KEY;
  console.log(`🤖 AI parsing: ${hasAI ? 'enabled (gpt-4o-mini)' : 'disabled — set OPENAI_API_KEY to enable'}`);

  await ensureHeaders();

  // Hydrate dedup sets from the sheet — the sheet is canonical so resets to
  // seen_urls.json or manual sheet edits don't cause duplicate leads.
  try {
    const existing = await getExistingUrls();
    existing.postUrls.forEach(u => seenUrls.add(normalizeUrl(u)));
    existing.profileUrls.forEach(u => seenProfileUrls.add(normalizeUrl(u)));
    console.log(`🔁 Loaded ${existing.postUrls.length} post URLs and ${existing.profileUrls.length} profile URLs from sheet for dedup`);
  } catch (err) {
    console.error(`  ⚠️  Sheet dedup hydration failed: ${err.message} — falling back to seen_urls.json only`);
  }

  const queries = IS_TEST ? DORK_QUERIES.slice(0, 3) : DORK_QUERIES;

  for (const query of queries) {
    await processQuery(query);
    await delay(800 + Math.random() * 400);
  }

  const qualified = results.filter(r => r[0] === 'Qualified').length;
  const review = results.filter(r => r[0] === 'Needs Review').length;
  console.log(`\n📊 Results: ${qualified} Qualified | ${review} Needs Review | ${results.length} total`);

  if (results.length > 0) {
    await appendToSheet(results);
    console.log('✅ Written to Google Sheet');
  } else {
    console.log('⚠️  No new results — all matches already seen in previous runs, or check SERPER_API_KEY');
  }

  // Persist seen URLs so next run skips them
  saveSeenUrls(seenUrls);
  console.log(`💾 Dedup store: ${seenUrls.size} total URLs tracked`);
}

run().catch(err => {
  console.error('💥 Fatal error:', err.message);
  process.exit(1);
});
