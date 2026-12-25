// Cloudflare Pages Function: POST /api/inquiry
// Receives the inquiry form JSON and forwards it to a webhook / mail relay.
//
// Configure ONE of these in Cloudflare Pages > Settings > Environment variables:
//   INQUIRY_WEBHOOK_URL  - any endpoint that accepts a JSON POST
//                          (e.g. a mail-relay Worker, Formspree, Zapier/Make hook)
// Until it is set this returns 501 so the form shows an honest failure
// instead of silently dropping inquiries. See README "Inquiry form backend".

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

  if (!env.INQUIRY_WEBHOOK_URL) {
    return json({ ok: false, error: 'inquiry backend not configured' }, 501);
  }
  const res = await fetch(env.INQUIRY_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, receivedAt: new Date().toISOString() }),
  });
  if (!res.ok) return json({ ok: false, error: 'forward failed: ' + res.status }, 502);
  return json({ ok: true });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
