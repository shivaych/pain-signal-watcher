const OpenAI = require('openai');
const { detectBfsi } = require('./icp');
require('dotenv').config();

let _client = null;

function getClient() {
  if (!_client) {
    if (!process.env.OPENAI_API_KEY) return null;
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _client;
}

// Extract "firstname-lastname" from /posts/firstname-lastname-12345_...
function nameFromPostUrl(url) {
  const m = url.match(/\/posts\/([a-z][a-z0-9-]+?)(?:_[a-z]|-\d{4,})/i);
  if (!m) return '';
  const slug = m[1].replace(/-\d+$/, '').replace(/-/g, ' ');
  if (slug.split(' ').length < 2) return '';
  return slug.replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Use GPT-4o-mini to extract structured author info.
 * Accepts the post search result PLUS optional profile lookup (from Serper) — the
 * profile data is a clean "Name - Title at Company | LinkedIn" string that
 * usually nails the company even when the post snippet doesn't.
 *
 * @param {string} title    - post search result title
 * @param {string} snippet  - post search result snippet (post excerpt)
 * @param {string} url      - post URL
 * @param {object} [profile] - optional { title, snippet, link } from lookupProfileViaSerper
 * @returns {object|null} { name, job_title, company, is_india, is_bfsi } or null
 */
async function parseLinkedInResult(title, snippet, url, profile = null) {
  const client = getClient();
  if (!client) return null;

  const profileBlock = profile
    ? `\n\nProfile lookup (Google's cached view of the author's LinkedIn profile — TRUST THIS for job_title and company):
  Profile URL:     ${profile.link || '(unknown)'}
  Profile title:   ${profile.title || '(none)'}
  Profile snippet: ${(profile.snippet || '').substring(0, 300)}`
    : '\n\n(No profile lookup data available — extract from post alone.)';

  const prompt = `You are analyzing a LinkedIn POST and (when available) a Google lookup of the post author's LinkedIn profile. Extract info about the AUTHOR and classify whether the post itself is a HIRING/HR PAIN SIGNAL.

Post URL: ${url}
Post title:   ${title}
Post snippet: ${(snippet || '').substring(0, 400)}
${profileBlock}

Return JSON:
- "name": author's REAL FULL NAME (a person's first + last name). The post URL slug often has "firstname-lastname-id" — use that as a hint.
  - Return null if the apparent "name" looks like a POST TITLE, a SENTENCE, or a TOPIC PHRASE. Examples to REJECT (return null): "Deciphering Culture Fit", "How HR Can Overcome", "Building a Better Hiring Process", "The Future of Work", any string longer than ~4 words, or any string starting with a verb/article ("Building", "How", "Why", "The", "A", "An", "Decoding", "Understanding", "Exploring").
  - Return null if it's a company/newsletter handle (e.g. "Talent at BYLD", "ACKO India", "HR Insights").
  - Only return a string if it's clearly a human's name (typically 2–4 words, capitalized like a name, e.g. "Sumit Premi", "Santanu Banerjee", "Major Dr. Deepti Tewari").
- "job_title": author's current job title e.g. "CHRO", "VP HR" (string or null). Prefer the profile lookup over the post snippet — the profile is authoritative.
  - CRITICAL: NEVER put a COMPANY NAME in this field. If you can't find a clear role separate from the company, return null. A title describes WHAT the person does, not WHERE they work.
  - WRONG: { "job_title": "Razorpay", "company": null }   RIGHT: { "job_title": null, "company": "Razorpay" }
  - WRONG: { "job_title": "Acko", "company": null }      RIGHT: { "job_title": null, "company": "Acko" }
  - WRONG: { "job_title": "Muthoot Finance", ... }       RIGHT: { "job_title": null, "company": "Muthoot Finance" }
- "company": the author's current EMPLOYER — a real ORGANIZATION NAME (a company, bank, fund, fintech, etc.). Prefer the profile lookup over the post snippet. Max 40 chars.
  - REJECT self-description taglines and return null. Examples to reject: "Global HR Leader", "HR Consultant", "People & Culture Expert", "Talent Strategist", "Helping companies hire better", "Building India's next big HR brand", "ex-HDFC", "Independent HR Advisor", "Author and Speaker", "Coach", anything that describes WHAT they do rather than WHERE they work.
  - A real company has a brand name: "HDFC Bank", "Acko", "Razorpay", "Bajaj Allianz", "Opus Tech", "Kotak Mahindra", "Tata AIA". If you don't see a real org name, return null. It's better to leave company null than to invent or use a tagline.
- "is_india": MUST be true/false/null.
  - true: author works at an Indian company OR mentions Indian city (Mumbai, Delhi, Bengaluru, Pune, Chennai, Hyderabad, Gurugram, Noida) OR profile link is "in.linkedin.com" OR profile is at a known Indian firm.
  - false: clear non-India signals — UK, US, Canada, Australia, Singapore, UAE, European city, ".co.uk", profile link is "ca.linkedin.com"/"uk.linkedin.com"/"us.linkedin.com" etc.
  - null: genuinely ambiguous with no geographic signal.
- "is_bfsi": true ONLY if the author's OWN company is a bank/insurance/NBFC/fintech — not just because the post topic mentions BFSI.
- "is_pain_signal": MUST be true/false. CRITICAL FIELD — read carefully.
  - true: the post describes a HIRING/TALENT/HR PROBLEM the author or their org is grappling with. They're complaining, asking for help, sharing a frustration, or analyzing a broken process. Examples: "struggling to hire engineers", "our attrition is killing us", "candidates keep ghosting", "culture fit is impossible to assess", "cost per hire keeps rising", "wrong hire cost us 6 months", "hiring for BFSI in India is broken".
  - false: the post is an ANNOUNCEMENT, CONGRATULATIONS, APPOINTMENT/JOB-CHANGE NEWS, COMPANY MILESTONE, EVENT INVITE, AWARD, GENERIC ADVICE, or PROMOTIONAL CONTENT. Examples: "X has been appointed CHRO at Y", "Welcome to our new VP HR", "Congrats on your new role", "Excited to announce I'm joining Acko", "Join our hiring event", "We're hiring 100 engineers" (this is a job ad, not a pain signal), "5 tips for better hiring" (generic advice, not a personal pain).
  - The test: would mylynk.ai want to comment/DM this person to sell them an AI hiring tool? Only true if the post shows they HAVE the problem mylynk solves. An appointment announcement = false. A complaint about hiring = true.

Critical: company must be a company NAME, not a sentence or post excerpt.`;

  try {
    const resp = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0,
      max_tokens: 250,
    });
    const parsed = JSON.parse(resp.choices[0].message.content);

    // Safety net: AI sometimes still puts a company name in the job_title slot
    // even with the prompt warnings. If job_title is a known BFSI brand and
    // company is empty, swap so downstream ICP qualification sees the right fields.
    if (parsed.job_title && !parsed.company) {
      const bfsi = detectBfsi(parsed.job_title);
      if (bfsi.isBfsi && bfsi.confidence === 'high') {
        parsed.company = parsed.job_title;
        parsed.job_title = null;
      }
    }

    return parsed;
  } catch (err) {
    console.error(`  ⚠️  AI parse error: ${err.message}`);
    return null;
  }
}

module.exports = { parseLinkedInResult, nameFromPostUrl };
