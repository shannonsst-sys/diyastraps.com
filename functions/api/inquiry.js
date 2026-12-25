// Cloudflare Pages Function: POST /api/inquiry
// Emails the inquiry to sales@diyastraps.com via Web3Forms
// (requires Pages env var WEB3FORMS_KEY; free key from web3forms.com
// registered to sales@diyastraps.com). Falls back to INQUIRY_WEBHOOK_URL,
// then FormSubmit. Delivery runs in waitUntil; ?debug=1 awaits result.
// Note: direct SMTP via cloudflare:sockets crashes the Pages runtime
// (502), verified 2026-12-25 — do not reintroduce it here.

const INBOX = 'sales@diyastraps.com';

export async function onRequestPost({ request, env, waitUntil }) {
  let data;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid json' }, 400);
  }
  if (data.website) return json({ ok: true }); // honeypot
  const required = ['product', 'quantity', 'country', 'name', 'contact'];
  const missing = required.filter((k) => !String(data[k] || '').trim());
  if (missing.length) return json({ ok: false, error: 'missing: ' + missing.join(',') }, 422);

  const payload = { ...data, receivedAt: new Date().toISOString() };
  const debug = new URL(request.url).searchParams.get('debug') === '1';
  if (debug) {
    try {
      const via = await deliver(payload, env);
      return json({ ok: true, via });
    } catch (e) {
      return json({ ok: false, error: String((e && e.message) || e) }, 502);
    }
  }
  waitUntil(deliver(payload, env).catch((e) => console.error('inquiry delivery failed', e)));
  return json({ ok: true, v: 4 });
}

function buildMessage(data) {
  const subject = `[Diya Inquiry] ${data.product} x ${data.quantity} — ${data.country}${data.lang && data.lang !== 'en' ? ' (' + data.lang + ')' : ''}`;
  const lines = [
    ['Product', data.product],
    ['Quantity', data.quantity],
    ['Process', data.process || '-'],
    ['Country', data.country],
    ['City', data.city || '-'],
    ['Postal code', data.postalCode || '-'],
    ['Name', data.name],
    ['Email or WhatsApp', data.contact],
    ['Message', data.message || '-'],
    ['Language', data.lang || 'en'],
    ['Source', data.source || '-'],
    ['Received at', data.receivedAt],
  ];
  const body = lines.map(([k, v]) => `${k}: ${v}`).join('\n');
  const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.contact).trim())
    ? String(data.contact).trim() : null;
  return { subject, body, replyTo };
}

async function deliver(data, env) {
  const { subject, body, replyTo } = buildMessage(data);
  if (env.WEB3FORMS_KEY) {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: env.WEB3FORMS_KEY,
        subject,
        from_name: 'Diya Custom Straps Website',
        ...(replyTo ? { replyto: replyTo } : {}),
        message: body,
      }),
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) throw new Error('web3forms ' + res.status + ' ' + text.slice(0, 200));
    return 'web3forms';
  }
  if (env.INQUIRY_WEBHOOK_URL) {
    const res = await fetch(env.INQUIRY_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('webhook ' + res.status);
    return 'webhook';
  }
  const res = await fetch(`https://formsubmit.co/ajax/${INBOX}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', Message: body }),
  });
  if (!res.ok) throw new Error('formsubmit ' + res.status);
  return 'formsubmit';
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
