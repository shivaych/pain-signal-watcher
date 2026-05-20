# LinkedIn Pain Signal Watcher — mylynk.ai

Finds LinkedIn posts where senior HR/TA decision-makers at BFSI companies in India share **hiring pain signals**, qualifies them against an ICP, and appends them to a Google Sheet.

Uses Google search (via Serper.dev) + OpenAI to extract structured author info. **No LinkedIn account, cookies, or scraping** — everything runs against public APIs.

---

## How it works

1. **Serper.dev** runs Google Dork queries (`site:linkedin.com/posts/ "struggling to hire" CHRO bank`) → returns post URLs and snippets.
2. For each post, a second Serper call looks up the author's LinkedIn profile via Google's index.
3. **OpenAI (gpt-4o-mini)** parses the messy snippets into structured `{name, job_title, company, is_india, is_pain_signal}`.
4. **icp.js** qualifies leads against the BFSI ICP (CHRO/VP HR/Head of Talent at known banks/fintech/insurance/NBFCs).
5. **seen_urls.json** dedupes across runs.
6. Qualified + "Needs Review" leads are appended to the Google Sheet.

---

## One-time setup

### 1. Install Node.js
LTS from https://nodejs.org. Restart your terminal after.

### 2. Install dependencies
```bash
cd D:\Mylynk\pain-signal-watcher
npm install
```

### 3. Get a Serper.dev API key
1. Sign up at https://serper.dev
2. Copy your API key from the dashboard

### 4. Get an OpenAI API key
1. https://platform.openai.com → API Keys → Create new key
2. Recommended: a low spending limit; gpt-4o-mini is cheap (~$0.15/1M tokens)

### 5. Set up Google Sheets
1. Go to https://console.cloud.google.com → create a project (e.g. "mylynk-scrapers")
2. Enable the **Google Sheets API**
3. **IAM & Admin → Service Accounts** → Create one → Keys → Add Key → JSON
4. Save the downloaded file as `credentials.json` in this folder
5. Create a Google Sheet, add a tab named exactly: `Pain Signals`
6. Copy the Sheet ID from the URL (`docs.google.com/spreadsheets/d/THIS_IS_THE_ID/edit`)
7. Open `credentials.json`, copy the `client_email` value
8. Share your sheet with that email (Editor access)

### 6. Configure environment
```bash
copy .env.example .env
```
Fill in `.env`:
```
SPREADSHEET_ID=your_sheet_id
SERPER_API_KEY=your_serper_key
OPENAI_API_KEY=sk-...
```

---

## Running

A full run takes ~5 minutes once `seen_urls.json` is warm. Schedule it via GitHub Actions (below), or run locally:

```bash
npm start          # full run (all queries)
npm test           # test run (first 3 queries)
```

---

## Scheduling — GitHub Actions (recommended, free)

The workflow at `.github/workflows/scrape.yml` runs the scraper every Monday at 03:30 UTC (09:00 IST). It also commits the updated `seen_urls.json` back so cross-run dedup persists.

### One-time setup

1. **Create a GitHub repo** and push this folder:
   ```bash
   cd D:\Mylynk\pain-signal-watcher
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/pain-signal-watcher.git
   git push -u origin main
   ```
   `credentials.json` and `.env` are gitignored — they won't ship to GitHub.

2. **Encode `credentials.json` as base64** (PowerShell):
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("credentials.json")) | Set-Clipboard
   ```
   The base64 string is now in your clipboard.

3. **Add the secrets** in your GitHub repo → Settings → Secrets and variables → Actions → New repository secret:

   | Name | Value |
   |---|---|
   | `SPREADSHEET_ID` | Your Google Sheet ID |
   | `SERPER_API_KEY` | From serper.dev |
   | `OPENAI_API_KEY` | From platform.openai.com |
   | `GOOGLE_CREDENTIALS_BASE64` | The base64 string from step 2 |

4. **Trigger a manual run** to verify: Actions tab → "Pain Signal Scraper" → Run workflow. Watch the logs.

5. From then on, it runs every Monday automatically.

### Change the schedule

Edit `.github/workflows/scrape.yml`, line `cron: '30 3 * * 1'`. Crontab format is `minute hour day-of-month month day-of-week` (in UTC):
- `30 3 * * 1` = Mondays 03:30 UTC (09:00 IST)
- `0 0 * * 0` = Sundays midnight UTC
- `0 0 1,15 * *` = 1st and 15th of every month

### Run locally instead (no GitHub)
```bash
npm start          # full run (all queries)
npm test           # test run (first 3 queries)
```

---

## Output columns (Google Sheet)

| Column | Description |
|--------|-------------|
| ICP Status | Qualified / Needs Review / Disqualified |
| Name | Author full name |
| Role (Parsed) | Normalised job title |
| Company (Parsed) | Normalised employer |
| Raw Headline | LinkedIn-style "Title at Company" |
| Industry | BFSI / Unknown |
| Profile URL | Author's LinkedIn profile |
| Post Content | First 500 chars of the post snippet |
| Post Date | When the post was published |
| Pain Keywords Found | Matched keywords from the snippet |
| Search Query | Which Google Dork found this |
| ICP Notes | Why the lead was Qualified / Disqualified |
| Scraped At | Timestamp |
| Post URL | Direct link to the post |

---

## Troubleshooting

**`SERPER_API_KEY missing`** — check `.env` exists and has the key.

**0 results** — usually means all matches are already in `seen_urls.json`. Delete that file to re-scan from scratch (or leave it, and wait for fresh posts to show up next run).

**Disqualified everything** — check `icp.js`. A lead needs an ICP-matching title AND a recognised BFSI company to be Qualified. "Needs Review" requires title match + medium-confidence BFSI signal.

**Rate limited on Serper** — Serper free tier is 2,500 queries/month. A full run uses ~17 dork queries + 1 profile lookup per result. Bump to a paid plan or run less often.
