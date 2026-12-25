// Cloudflare Pages Function: POST /api/inquiry
// Emails the inquiry to sales@diyastraps.com via FormSubmit's AJAX endpoint.
// FormSubmit can take ~60s to respond, so delivery runs in ctx.waitUntil
// (with one retry) and the form gets an immediate acceptance response.
// One-time activation click in the sales inbox is required before the
// first delivery. Set INQUIRY_WEBHOOK_URL in Pages env vars to override.

const INBOX = 'sales@diyastraps.com';

export async function onRequestPost({ request, env, waitUntil }) {
  let data;
  try {
    data = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid json' }, 400);
  }
  if (data.website) return json({ ok: true }); // honeypot: pretend success
  const required = ['product', 'quantity', 'country', 'name', 'contact'];
  const missing = required.filter((k) => !String(data[k] || '').trim());
  if (missing.length) return json({ ok: false, error: 'missing: ' + missing.join(',') }, 422);

  const payload = { ...data, receivedAt: new Date().toISOString() };
  waitUntil(deliver(payload, env).catch((e) => console.error('inquiry delivery failed', e)));
  return json({ ok: true });
}

async function deliver(data, env) {
  if (env.INQUIRY_WEBHOOK_URL) {
    const res = await fetch(env.INQUIRY_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('webhook ' + res.status);
    return;
  }
  const subject = `[Diya Inquiry] ${data.product} x ${data.quantity} — ${data.country}${data.lang && data.lang !== 'en' ? ' (' + data.lang + ')' : ''}`;
  const fields = {
    _subject: subject,
    _template: 'table',
    _captcha: 'false',
    Product: data.product,
    Quantity: data.quantity,
    Process: data.process || '-',
    Country: data.country,
    City: data.city || '-',
    'Postal code': data.postalCode || '-',
    Name: data.name,
    'Email or WhatsApp': data.contact,
    Message: data.message || '-',
    Language: data.lang || 'en',
    Source: data.source || '-',
    'Received at': data.receivedAt,
  };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.contact).trim())) {
    fields._replyto = String(data.contact).trim();
  }
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${INBOX}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(fields),
      });
      const text = await res.text().catch(() => '');
      console.log('formsubmit attempt', attempt, res.status, text.slice(0, 200));
      if (res.ok) return;
    } catch (e) {
      console.error('formsubmit attempt', attempt, 'error', e);
    }
  }
  throw new Error('formsubmit delivery failed after retries');
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
