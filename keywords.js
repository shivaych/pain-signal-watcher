// Google Dork queries that find LinkedIn posts + profiles
// with HR pain signals at BFSI companies — no LinkedIn auth needed

// All queries restrict to /posts/ or /pulse/ — we only want posts, then we scrape
// the author's profile to enrich. Profile-only queries are useless to us.

const DORK_QUERIES = [
  // ── Hiring pain signals ──────────────────────────────────────────────────
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "hiring headache" OR "hiring is hard") ("CHRO" OR "VP HR" OR "Head of HR" OR "Chief People Officer") ("bank" OR "insurance" OR "fintech")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("talent shortage" OR "can\'t find candidates" OR "hard to find talent") ("HR Director" OR "Head of Talent" OR "Chief People") ("banking" OR "insurance" OR "NBFC" OR "finserv")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("ghosted by candidates" OR "interview no show" OR "candidates ghosting") ("HR" OR "talent") ("bank" OR "insurance" OR "fintech")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("end to end hiring" OR "end-to-end hiring" OR "hiring automation") ("CHRO" OR "VP HR" OR "Head of HR") ("bank" OR "insurance" OR "financial")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("agentic hiring" OR "AI hiring" OR "hiring automation") ("HR Director" OR "Chief People Officer" OR "Head of TA") ("BFSI" OR "bank" OR "insurance" OR "fintech")',

  // ── Quality & cost signals ────────────────────────────────────────────────
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("cost per hire" OR "time to hire" OR "quality of hire") ("CHRO" OR "VP HR" OR "HR Director") ("bank" OR "insurance" OR "fintech" OR "financial services")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("quality of hire" OR "bad hire" OR "wrong hire") ("Head of HR" OR "Chief People" OR "VP HR") ("HDFC" OR "ICICI" OR "Kotak" OR "Axis" OR "Bajaj" OR "bank")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("cost per hire" challenge OR "reducing cost per hire") ("HR" OR "talent acquisition") ("bank" OR "insurance" OR "NBFC") India',

  // ── Culture & attrition signals ───────────────────────────────────────────
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("culture fit" OR "culture hiring" OR "hiring for culture") ("CHRO" OR "VP HR" OR "Chief People Officer") ("bank" OR "insurance" OR "fintech")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("attrition" OR "employee retention" OR "high attrition") problem ("CHRO" OR "VP HR" OR "Head of HR") ("BFSI" OR "bank" OR "insurance" OR "fintech")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("vibe check" OR "gut feel" OR "attitude hiring") hiring ("HR" OR "talent") ("bank" OR "insurance" OR "financial") India',

  // ── Target-company pain-signal posts: pair brand name with a specific pain phrase ──
  // (Loose "hiring OR talent" pairing was producing too many appointment/news posts.)
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "talent shortage" OR "high attrition" OR "candidates ghosting" OR "quality of hire" OR "culture fit" OR "wrong hire" OR "hiring is hard") ("HDFC" OR "ICICI" OR "Kotak" OR "Axis Bank" OR "Yes Bank" OR "IndusInd")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "talent shortage" OR "high attrition" OR "candidates ghosting" OR "quality of hire" OR "culture fit" OR "wrong hire" OR "hiring is hard") ("Bajaj Finserv" OR "Bajaj Finance" OR "Muthoot" OR "Manappuram" OR "IIFL")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "talent shortage" OR "high attrition" OR "candidates ghosting" OR "quality of hire" OR "culture fit" OR "wrong hire" OR "hiring is hard") ("Paytm" OR "PhonePe" OR "Razorpay" OR "CRED" OR "Groww" OR "Zerodha")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "talent shortage" OR "high attrition" OR "candidates ghosting" OR "quality of hire" OR "culture fit" OR "wrong hire" OR "hiring is hard") ("SBI" OR "Bank of Baroda" OR "PNB" OR "Canara Bank" OR "Union Bank")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "talent shortage" OR "high attrition" OR "candidates ghosting" OR "quality of hire" OR "culture fit" OR "wrong hire" OR "hiring is hard") ("Max Life" OR "HDFC Life" OR "Tata AIA" OR "SBI Life" OR "Bajaj Allianz" OR "LIC")',
  '(site:linkedin.com/posts/ OR site:linkedin.com/pulse/) ("struggling to hire" OR "talent shortage" OR "high attrition" OR "candidates ghosting" OR "quality of hire" OR "culture fit" OR "wrong hire" OR "hiring is hard") ("Star Health" OR "Niva Bupa" OR "Go Digit" OR "Acko" OR "HDFC Ergo" OR "ICICI Lombard")',
];

// Used to score Google snippets for pain signal relevance
const PAIN_KEYWORDS = [
  // Original hiring pain
  'struggling to hire',
  'can\'t find candidates',
  'hard to find',
  'talent shortage',
  'recruitment nightmare',
  'hiring headache',
  'sourcing problem',
  'sourcing headache',
  'ghosted',
  'no show',
  'interview no show',
  'ats is',
  'agency fees',
  'rejected offer',
  'frustrated with hiring',
  'recruiting is broken',
  'resume flood',
  'too many applicants',
  'not enough applicants',
  'skill gap',
  'pipeline is dry',
  'talent war',
  'hiring is hard',

  // Quality, cost & time
  'cost per hire',
  'time to hire',
  'time to fill',
  'quality of hire',
  'bad hire',
  'wrong hire',
  'reducing cost',

  // Culture & attrition
  'culture fit',
  'culture hiring',
  'hiring for culture',
  'attrition',
  'high attrition',
  'employee retention',
  'retention problem',

  // Soft / behavioural signals
  'vibe check',
  'gut feel',
  'attitude hiring',

  // Automation & future of hiring
  'end to end hiring',
  'end-to-end hiring',
  'hiring automation',
  'agentic hiring',
  'ai hiring',
  'automate hiring',
];

module.exports = { DORK_QUERIES, PAIN_KEYWORDS };
