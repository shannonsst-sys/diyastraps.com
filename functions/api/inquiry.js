// Cloudflare Pages Function: POST /api/inquiry
// Receives the inquiry form JSON and emails it to sales@diyastraps.com
// via FormSubmit's AJAX endpoint (one-time activation click in the sales
// inbox is required before the first delivery). Set INQUIRY_WEBHOOK_URL
// in Pages environment variables to override with another relay later.

const INBOX = 'sales@diyastraps.com';

export async function onRequestPost({ request, env }) {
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

  if (env.INQUIRY_WEBHOOK_URL) {
    const res = await fetch(env.INQUIRY_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return json({ ok: false, error: 'forward failed: ' + res.status }, 502);
    return json({ ok: true });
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
    'Received at': payload.receivedAt,
  };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.contact).trim())) {
    fields._replyto = String(data.contact).trim();
  }
  const res = await fetch(`https://formsubmit.co/ajax/${INBOX}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(fields),
  });
  const body = await res.text().catch(() => '');
  if (!res.ok) return json({ ok: false, error: 'mail relay failed: ' + res.status, detail: body.slice(0, 200) }, 502);
  return json({ ok: true });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
