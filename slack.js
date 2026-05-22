const axios = require('axios');
require('dotenv').config();

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;

const STATUS_EMOJI = {
  'Qualified':    '🟢',
  'Needs Review': '🟡',
};

async function notifyLead(row) {
  if (!WEBHOOK_URL) return;

  const [status, name, role, company, rawHeadline, , profileUrl, snippet, postDate, painKeywords, , , , postUrl] = row;

  const emoji   = STATUS_EMOJI[status] || '⚪';
  const who     = [role || rawHeadline, company].filter(Boolean).join(' at ');
  const header  = `${emoji} *${status}* — ${name || '(unknown)'}`;
  const meta    = [who, postDate].filter(Boolean).join('  ·  ');
  const pain    = painKeywords ? `*Pain signals:* ${painKeywords}` : '';
  const excerpt = (snippet || '').substring(0, 300).replace(/\n/g, ' ');

  const blocks = [
    {
      type: 'section',
      text: { type: 'mrkdwn', text: header },
    },
    {
      type: 'context',
      elements: [{ type: 'mrkdwn', text: meta || '(no role/company)' }],
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `_"${excerpt}"_` },
    },
  ];

  if (pain) {
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: pain }],
    });
  }

  const actions = [];
  if (postUrl)    actions.push({ type: 'button', text: { type: 'plain_text', text: 'View Post' },    url: postUrl });
  if (profileUrl) actions.push({ type: 'button', text: { type: 'plain_text', text: 'View Profile' }, url: profileUrl });

  if (actions.length) {
    blocks.push({ type: 'actions', elements: actions });
  }

  blocks.push({ type: 'divider' });

  try {
    await axios.post(WEBHOOK_URL, { blocks });
  } catch (err) {
    console.error(`  ⚠️  Slack notify failed: ${err.message}`);
  }
}

module.exports = { notifyLead };
