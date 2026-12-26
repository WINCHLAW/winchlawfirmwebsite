// Emails the firm when a verified consultation request arrives.
// Netlify Forms keeps the request; this only sends the alert.
// FORM_ALERT_URL is a secret Netlify variable. Never put its value in this public repository.

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const oneLine = value => String(value ?? '').replace(/\s+/g, ' ').trim();

function documentUrl(value) {
  let v = value;
  if (typeof v === 'string' && v.trim().startsWith('{')) { try { v = JSON.parse(v); } catch { return ''; } }
  const url = typeof v === 'string' ? v : v?.url;
  return /^https:\/\//.test(url ?? '') ? url : '';
}

export function buildAlert(data) {
  const name = oneLine(data.name) || 'No name given', topic = oneLine(data.topic), email = oneLine(data.email);
  const doc = documentUrl(data.document);
  const rows = [['Name', name], ['Email', email], ['Phone', oneLine(data.phone) || 'Not given'], ['Topic', topic || 'Not given']]
    .map(([k, v]) => `<tr><td style="padding:4px 14px 4px 0;vertical-align:top"><strong>${k}</strong></td><td style="padding:4px 0">${esc(v)}</td></tr>`).join('');
  return {
    subject: `Website request: ${name}${topic ? ` (${topic})` : ''}`.slice(0, 200),
    replyTo: /^[^\s@;,<>]+@[^\s@;,<>]+\.[^\s@;,<>]+$/.test(email) ? email : '',
    body: `<p>Someone sent the consultation form on winchlawfirm.com. Replying to this email writes to them.</p><table>${rows}</table>`
      + `<p><strong>What they wrote</strong><br>${esc(data.message).replace(/\r?\n/g, '<br>')}</p>`
      + `<p><strong>Document:</strong> ${doc ? `<a href="${esc(doc)}">open the file they attached</a>` : 'none attached'}</p>`,
  };
}

export async function sendAlert(data, url, { fetchFn = fetch, wait = 2000 } = {}) {
  if (!url) throw new Error('FORM_ALERT_URL is not set, so no alert was sent');
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetchFn(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildAlert(data)) });
      if (res.ok) return attempt;
      last = `status ${res.status}`;
    } catch (error) { last = error.name; }
    if (attempt < 3) await new Promise(r => setTimeout(r, wait * attempt));
  }
  throw new Error(`Form alert was not sent after 3 tries (${last})`);
}

export default {
  async formSubmitted(event) {
    const attempt = await sendAlert(event.data ?? {}, Netlify.env.get('FORM_ALERT_URL'));
    console.log(`Form alert sent on try ${attempt}`); // no personal details in logs
  },
};
