// ICP qualification for mylynk.ai
// Target: Senior HR/TA decision makers at large BFSI companies (1000+ employees)

// ─── Title matching ───────────────────────────────────────────────────────────

const ICP_TITLE_PATTERNS = [
  // Exact / common variants
  'chro', 'chief human resource', 'chief people officer', 'cpo',
  'vp hr', 'vp of hr', 'vp - hr', 'vp human resource',
  'vp talent', 'vp of talent', 'vp people',
  'head of hr', 'head - hr', 'head of human resource',
  'head of talent', 'head of ta', 'head of talent acquisition',
  'head of people', 'people head',
  'hr director', 'director hr', 'director of hr', 'director human resource',
  'director talent', 'director of talent',
  'director people', 'director of people',
  'talent acquisition leader', 'ta leader', 'talent acquisition head',
  'global hr', 'group hr', 'group head hr',
  'chief hr', 'chief talent',
  // Indian market variants
  'hr head', 'talent head', 'people officer',
  'sr. vp hr', 'sr vp hr', 'senior vp hr',
  'avp hr', 'avp talent',  // AVP at large Indian BFSI = still decision maker
  'svp hr', 'svp talent',
  // Head of Human Capital
  'head of human capital', 'head human capital',
  // Head HR/Human Resources without "of" connector or with hyphens
  'head human resource', 'head - human resource', 'head hr',
  'head-talent', 'head talent acquisition',
  // Vice President full form (not abbreviated VP)
  'vice president hr', 'vice president human resource',
  'vp - human resource',
  // EVP / SVP / Executive Vice President
  'evp hr', 'evp human resource', 'evp talent',
  'executive vice president hr', 'executive vice president human resource',
  'executive vice president - hr', 'executive vice president - human resource',
  'svp human resource',
  // Chief variants with dash separator or "of"
  'chief - human resource', 'chief of human resource',
  // PSU bank senior grades
  'chief manager hr', 'chief manager human resource',
  'general manager hr', 'gm hr', 'gm - hr',
  'deputy general manager hr', 'dgm hr',
  'assistant general manager hr', 'agm hr',
  // Talent Acquisition Lead (vs Leader)
  'talent acquisition lead',
  // People & Culture
  'head of people & culture', 'head of people and culture',
  'people & culture', 'people and culture',
];

// Titles to reject even if they sound similar
const EXCLUDED_TITLE_FRAGMENTS = [
  'hrbp', 'hr business partner', 'hr executive', 'hr associate',
  'hr assistant', 'hr analyst', 'hr coordinator', 'hr specialist',
  'recruiter', 'sourcer', 'recruitment executive', 'talent executive',
  'hr intern', 'hr trainee',
];

function matchesIcpTitle(titleRaw) {
  if (!titleRaw) return { match: false, reason: 'No title available' };

  const title = titleRaw.toLowerCase();

  // Hard exclude junior roles first
  if (EXCLUDED_TITLE_FRAGMENTS.some(f => title.includes(f))) {
    return { match: false, reason: `Junior/non-decision-maker role: "${titleRaw}"` };
  }

  const match = ICP_TITLE_PATTERNS.some(p => title.includes(p));
  return {
    match,
    reason: match ? `Title matches ICP: "${titleRaw}"` : `Title not in ICP list: "${titleRaw}"`,
  };
}

// ─── BFSI detection ───────────────────────────────────────────────────────────

// Indian BFSI - private banks
const INDIAN_PRIVATE_BANKS = [
  'hdfc bank', 'hdfc', 'icici bank', 'icici', 'kotak mahindra', 'kotak bank', 'kotak',
  'axis bank', 'axis', 'yes bank', 'indusind bank', 'indusind', 'rbl bank', 'rbl',
  'federal bank', 'idfc first', 'idfc', 'bandhan bank', 'bandhan', 'karnataka bank',
  'south indian bank', 'csb bank', 'dcb bank', 'city union bank', 'lakshmi vilas bank',
  'dhanlaxmi bank', 'karur vysya', 'tamilnad mercantile', 'nainital bank',
];

// Indian BFSI - public banks
const INDIAN_PUBLIC_BANKS = [
  'sbi', 'state bank of india', 'bank of baroda', 'bob', 'pnb', 'punjab national bank',
  'canara bank', 'union bank of india', 'union bank', 'bank of india', 'central bank',
  'indian bank', 'uco bank', 'bank of maharashtra', 'indian overseas bank', 'allahabad bank',
  'vijaya bank', 'syndicate bank', 'corporation bank',
];

// Insurance
const INSURANCE_COMPANIES = [
  'lic', 'life insurance corporation', 'max life', 'max insurance', 'hdfc life',
  'icici prudential', 'icici pru', 'bajaj allianz', 'bajaj finserv', 'bajaj life',
  'sbi life', 'tata aia', 'tata life', 'kotak life', 'birla sun life', 'aditya birla life',
  'reliance life', 'edelweiss life', 'canara hsbc', 'pramerica life',
  'future generali', 'ageas federal', 'ppfas', 'exide life',
  // General insurance
  'new india assurance', 'united india insurance', 'national insurance', 'oriental insurance',
  'star health', 'niva bupa', 'care health', 'manipal cigna', 'go digit',
  'acko', 'hdfc ergo', 'icici lombard', 'bajaj general', 'reliance general',
  'tata aig', 'cholamandalam', 'chola ms',
];

// Fintech / Payments / Neo-banks
const FINTECH_COMPANIES = [
  'paytm', 'one97', 'phonepe', 'razorpay', 'cred', 'bharatpe', 'groww',
  'zerodha', 'policybazaar', 'paisabazaar', 'angel one', 'angel broking',
  'upstox', 'fyers', '5paisa', 'navi', 'slice', 'jupiter',
  'fi money', 'niyo', 'open', 'cashfree', 'instamojo', 'ccavenue',
  'mobikwik', 'freecharge', 'oxigen', 'itz cash', 'bill desk', 'billdesk',
  'lendingkart', 'capital float', 'creditas', 'indifi', 'flexi loans',
  'kissht', 'early salary', 'lazypay', 'simpl', 'zest money', 'zestmoney',
  'moneyview', 'moneycontrol', 'smallcase', 'kuvera', 'etmoney', 'scripbox',
  'cleartax', 'quicko', 'taxbuddy', 'perfios', 'finbit', 'onemoney',
  'setu', 'm2p', 'kaleidofin', 'dvara',
];

// NBFCs / Lending
const NBFC_COMPANIES = [
  'bajaj finance', 'bajaj finserv', 'muthoot finance', 'muthoot', 'manappuram',
  'iifl finance', 'iifl', 'shriram transport', 'shriram finance', 'shriram',
  'mahindra finance', 'l&t finance', 'l and t finance', 'aditya birla finance',
  'tata capital', 'hero fincorp', 'piramal finance', 'piramal',
  'cholamandalam finance', 'sundaram finance', 'jm financial',
  'edelweiss', 'indiabulls housing', 'dewan housing', 'repco home',
  'home first finance', 'aavas finance', 'aptus value housing',
  'credit access grameen', 'spandana', 'ujjivan', 'equitas', 'suryoday',
  'au small finance', 'au bank', 'esaf', 'fincare',
];

// Broking / Wealth / Asset Management
const WEALTH_COMPANIES = [
  'hdfc amc', 'icici amc', 'sbi amc', 'nippon india', 'nippon amc',
  'mirae asset', 'axis amc', 'kotak amc', 'franklin templeton', 'dsp',
  'motilal oswal', 'edelweiss amc', 'nj india', 'jm financial',
  'geojit', 'sharekhan', 'icicidirect', 'hdfc securities', 'kotak securities',
  'sbicap securities', 'anand rathi', 'iifl securities', 'emkay',
  'investec', 'nomura', 'nuvama', 'centrum',
  // Global wealth in India
  'blackrock', 'invesco', 'schroders', 'aberdeen',
];

// Global BFSI brands with India presence
const GLOBAL_BFSI = [
  'jpmorgan', 'jp morgan', 'goldman sachs', 'morgan stanley', 'citibank', 'citi',
  'hsbc', 'standard chartered', 'stanchart', 'barclays', 'deutsche bank',
  'ubs', 'credit suisse', 'bnp paribas', 'bnp', 'societe generale', 'ing',
  'rbs', 'lloyds', 'mastercard', 'visa', 'american express', 'amex',
  'wells fargo', 'bank of america', 'bofa', 'fidelity', 'charles schwab',
  'prudential', 'aegon', 'zurich', 'allianz', 'axa', 'metlife',
  'manulife', 'sun life', 'lincoln financial',
  // Global fintech
  'stripe', 'adyen', 'worldpay', 'fis', 'fiserv', 'temenos',
  'finastra', 'infosys finacle', 'oracle financial', 'tcs bancs', 'nucleus software',
];

// Keywords that strongly suggest BFSI if in company name
const BFSI_COMPANY_KEYWORDS = [
  'bank', 'banking', 'finance', 'financial services', 'finserv', 'fincorp', 'fintech',
  'insurance', 'assurance', 'life insurance', 'general insurance', 'reinsurance',
  'broking', 'brokerage', 'securities', 'wealth', 'asset management', 'amc',
  'nbfc', 'microfinance', 'lending', 'loans', 'credit', 'mortgage', 'housing finance',
  'payments', 'payment gateway', 'remittance', 'money transfer', 'forex',
  'capital markets', 'investment bank', 'merchant bank',
  'mutual fund', 'portfolio management', 'pms',
];

// Build a flat lookup set for O(1) matching
const ALL_KNOWN_BFSI = new Set([
  ...INDIAN_PRIVATE_BANKS,
  ...INDIAN_PUBLIC_BANKS,
  ...INSURANCE_COMPANIES,
  ...FINTECH_COMPANIES,
  ...NBFC_COMPANIES,
  ...WEALTH_COMPANIES,
  ...GLOBAL_BFSI,
]);

// Short acronyms must match as whole words to avoid "ing" matching "hiring" etc.
function matchesBrand(companyStr, brandName) {
  if (brandName.length <= 4) {
    const escaped = brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[\\s,.(\\-/])${escaped}(?:$|[\\s,.)\\-/])`, 'i').test(companyStr);
  }
  return companyStr.includes(brandName);
}

function detectBfsi(companyRaw) {
  if (!companyRaw) return { isBfsi: false, confidence: 'none', reason: 'No company data' };

  // Truncate: anything longer than 80 chars is post content, not a company name
  const companyClean = companyRaw.substring(0, 80).trim();
  const company = companyClean.toLowerCase();

  // 1. Check against known company list (highest confidence)
  for (const known of ALL_KNOWN_BFSI) {
    if (matchesBrand(company, known)) {
      return { isBfsi: true, confidence: 'high', reason: `Known BFSI company: ${companyClean}` };
    }
  }

  // 2. Check BFSI keywords — only when string is short enough to be a real company name
  if (companyRaw.length <= 60) {
    const keywordMatch = BFSI_COMPANY_KEYWORDS.find(k => company.includes(k));
    if (keywordMatch) {
      return {
        isBfsi: true,
        confidence: 'medium',
        reason: `Company name contains BFSI keyword "${keywordMatch}": ${companyClean}`,
      };
    }
  }

  return { isBfsi: false, confidence: 'none', reason: `Unknown - Needs Review (${companyClean})` };
}

// ─── Size inference ───────────────────────────────────────────────────────────

function inferLargeCompany(companyRaw, bfsiResult) {
  if (!companyRaw) return { isLarge: false, reason: 'No company data' };

  const company = companyRaw.toLowerCase();

  // All known BFSI companies in our list are 1000+ employees
  if (bfsiResult.isBfsi && bfsiResult.confidence === 'high') {
    return { isLarge: true, reason: 'Recognised BFSI brand — assumed 1000+ employees' };
  }

  // Company name patterns suggesting large orgs
  const largeSizeIndicators = ['group', 'limited', 'ltd', 'plc', 'corp', 'corporation', 'holdings', 'global', 'international', 'national'];
  const sizeIndicator = largeSizeIndicators.find(i => company.includes(i));
  if (sizeIndicator && bfsiResult.isBfsi) {
    return { isLarge: true, reason: `BFSI company with size indicator "${sizeIndicator}"` };
  }

  if (bfsiResult.confidence === 'medium') {
    return { isLarge: null, reason: 'BFSI keyword match but size unconfirmed — Needs Review' };
  }

  return { isLarge: false, reason: 'Cannot confirm 1000+ employees' };
}

// ─── Headline parser ──────────────────────────────────────────────────────────
// LinkedIn headlines: "VP HR at HDFC Bank" / "CHRO | Axis Bank" / "Head of TA - Razorpay"

function parseHeadline(headline) {
  if (!headline) return { role: '', company: '' };

  // Split on common separators: " at ", " @ ", " | ", " - ", " – ", " — "
  const separatorMatch = headline.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i) ||
    headline.match(/^(.+?)\s*[|–—]\s*(.+)$/);

  if (separatorMatch) {
    return {
      role: separatorMatch[1].trim(),
      company: separatorMatch[2].trim(),
    };
  }

  // No separator found — whole thing is the role
  return { role: headline.trim(), company: '' };
}

// ─── Main qualifier ───────────────────────────────────────────────────────────

function qualifyLead(rawTitle, rawCompany) {
  // Parse headline if company not separately available
  const parsed = parseHeadline(rawTitle);
  let role = parsed.role || rawTitle || '';
  const company = rawCompany || parsed.company || '';

  // Guard: scraper.js falls back to rawHeadline (= company alone, post-swap) for the
  // title arg when AI returned only a company. Treat role==company as "no title".
  if (role && company && role.toLowerCase() === company.toLowerCase()) {
    role = '';
  }

  const titleResult = matchesIcpTitle(role);
  const bfsiResult = detectBfsi(company);
  const sizeResult = inferLargeCompany(company, bfsiResult);

  const qualified = titleResult.match && bfsiResult.isBfsi && (sizeResult.isLarge === true);
  // "Needs Review" if EITHER:
  //   a) title matches ICP AND some BFSI signal or no company (existing rule), OR
  //   b) no title AND known BFSI brand (high confidence) — happens when AI extracts a
  //      real BFSI employer but can't pin down the role from the post snippet alone.
  //      Better to surface for human review than silently drop a senior HR lead.
  const needsReview =
    (titleResult.match && !qualified && (bfsiResult.confidence !== 'none' || !company))
    || (!role && bfsiResult.isBfsi && bfsiResult.confidence === 'high');

  const notes = [titleResult.reason, bfsiResult.reason, sizeResult.reason].join(' | ');

  let status;
  if (qualified) status = 'Qualified';
  else if (needsReview) status = 'Needs Review';
  else status = 'Disqualified';

  return {
    status,           // 'Qualified' | 'Needs Review' | 'Disqualified'
    role,
    company,
    industry: bfsiResult.isBfsi ? 'BFSI' : 'Unknown - Needs Review',
    notes,
  };
}

module.exports = { qualifyLead, parseHeadline, detectBfsi };
