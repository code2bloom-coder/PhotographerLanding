/* שליחת הטופס של האתר למייל של עטי, דרך Resend.
   הסוד RESEND_API_KEY נשמר רק ב-Cloudflare (wrangler secret put), לא בקוד. */

const MAX_FIELD = 2000;
const MAX_FIELDS = 12;

function cors(origin, allowed) {
  const headers = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
  if (origin && origin === allowed) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v) => String(v ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = cors(origin, env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return json({ success: false, error: 'not found' }, 404, headers);
    // רק האתר של עטי רשאי לשלוח
    if (origin !== env.ALLOWED_ORIGIN) return json({ success: false, error: 'forbidden' }, 403, headers);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ success: false, error: 'bad json' }, 400, headers);
    }

    // שדה מלכודת לבוטים: מחזירים "הצלחה" בלי לשלוח כלום
    if (body.botcheck) return json({ success: true }, 200, headers);

    const entries = Object.entries(body.fields && typeof body.fields === 'object' ? body.fields : {})
      .slice(0, MAX_FIELDS)
      .map(([label, value]) => [String(label).slice(0, 60), String(value ?? '').slice(0, MAX_FIELD)])
      .filter(([, value]) => value.trim());
    const has = (label) => entries.some(([l, v]) => l === label && v.trim());
    if (!has('שם') || !has('טלפון')) return json({ success: false, error: 'missing fields' }, 400, headers);

    const subject = clean(body.subject) || 'פנייה חדשה מהאתר';
    const replyTo = clean(body.email);
    const rows = entries.map(([label, value]) =>
      `<tr><td style="padding:6px 12px;font-weight:bold;vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td>` +
      `<td style="padding:6px 12px;white-space:pre-line">${escapeHtml(value)}</td></tr>`).join('');
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.6"><h2>פנייה חדשה מהאתר</h2>` +
      `<table style="border-collapse:collapse;background:#f7f0e6;border-radius:8px">${rows}</table>` +
      (replyTo ? `<p>אימייל לחזרה: ${escapeHtml(replyTo)}</p>` : '') + `</div>`;
    const text = entries.map(([l, v]) => `${l}: ${v}`).join('\n') + (replyTo ? `\nאימייל לחזרה: ${replyTo}` : '');

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: `האתר של עטי גלזר <${env.FROM_EMAIL}>`,
          to: [env.TO_EMAIL],
          ...(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo) ? { reply_to: replyTo } : {}),
          subject,
          html,
          text,
        }),
      });
      if (!res.ok) {
        console.error('resend error', res.status, await res.text());
        return json({ success: false, error: 'send failed' }, 502, headers);
      }
      return json({ success: true }, 200, headers);
    } catch (err) {
      console.error('send exception', err);
      return json({ success: false, error: 'send failed' }, 502, headers);
    }
  },
};
