const axios = require('axios');
require('dotenv').config();

const SERPER_KEY = process.env.SERPER_API_KEY;

async function googleSearch(query, numResults = 10, tbs = null) {
  if (!SERPER_KEY) throw new Error('SERPER_API_KEY missing in .env');

  const body = {
    q: query,
    num: numResults,
    hl: 'en',
    gl: 'in', // India-focused results
  };
  if (tbs) body.tbs = tbs;

  const res = await axios.post(
    'https://google.serper.dev/search',
    body,
    {
      headers: {
        'X-API-KEY': SERPER_KEY,
        'Content-Type': 'application/json',
      },
    }
  );

  return res.data?.organic || [];
}

// Parse LinkedIn title: "Priya Sharma - VP HR at HDFC Bank | LinkedIn"
// → { name: "Priya Sharma", headline: "VP HR at HDFC Bank" }
function parseLinkedInTitle(title) {
  if (!title) return { name: '', headline: '' };

  // Strip trailing " | LinkedIn" or " - LinkedIn"
  const clean = title.replace(/\s*[\|\-]\s*LinkedIn\s*$/i, '').trim();

  // Split on first " - " to separate name from headline
  const dashIdx = clean.indexOf(' - ');
  if (dashIdx > 0) {
    return {
      name: clean.substring(0, dashIdx).trim(),
      headline: clean.substring(dashIdx + 3).trim(),
    };
  }

  return { name: clean, headline: '' };
}

// Look up a LinkedIn profile via Google (no LinkedIn hit → no bans).
// Strategy A: site:linkedin.com/in/SLUG — high precision when indexed.
// Strategy C fallback: slug-as-text + "linkedin" — rescues slugs with hash IDs.
// Returns { title, snippet, link } of best match, or null.
async function lookupProfileViaSerper(profileUrl) {
  const slug = profileUrl.replace(/.*linkedin\.com\/in\//i, '').replace(/\/$/, '');
  if (!slug) return null;

  // Strategy A
  try {
    const resA = await googleSearch(`site:linkedin.com/in/${slug}`, 3);
    const hitA = resA.find(r => (r.link || '').includes(`/in/${slug}`));
    if (hitA && hitA.title) {
      return { title: hitA.title, snippet: hitA.snippet || '', link: hitA.link };
    }
  } catch (err) {
    console.error(`  ⚠️  Profile lookup A failed: ${err.message}`);
  }

  // Strategy C fallback — slug as plain words
  try {
    const slugAsText = slug.replace(/-\d+[a-z0-9]*$/i, '').replace(/-/g, ' ');
    const resC = await googleSearch(`${slugAsText} linkedin`, 3);
    const hitC = resC.find(r => (r.link || '').includes('linkedin.com/in/'));
    if (hitC && hitC.title) {
      return { title: hitC.title, snippet: hitC.snippet || '', link: hitC.link };
    }
  } catch (err) {
    console.error(`  ⚠️  Profile lookup C failed: ${err.message}`);
  }

  return null;
}

module.exports = { googleSearch, parseLinkedInTitle, lookupProfileViaSerper };
