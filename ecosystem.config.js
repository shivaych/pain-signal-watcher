// PM2 config — Pain Signal Watcher.
// Run-once scraper: executes, exits, re-launched by PM2 daily at 03:30 UTC
// (09:00 IST), matching the original GitHub Actions cron.
// seen_urls.json is written to disk locally and persists across runs on the
// server (no git commit-back needed, unlike the GitHub Actions version).
module.exports = {
  apps: [
    {
      name: "pain-signal-watcher",
      cwd: __dirname,
      script: "scraper.js",
      interpreter: "node",
      autorestart: false,
      cron_restart: "30 3 * * *",
      time: true,
      max_memory_restart: "512M",
      env: { NODE_ENV: "production", TZ: "UTC" },
    },
  ],
};
