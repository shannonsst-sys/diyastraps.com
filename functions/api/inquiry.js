// Cloudflare Pages Function: POST /api/inquiry
// Emails the inquiry to sales@diyastraps.com through the mailbox's own
// SMTP server (NameCrane / SmarterMail, us1.workspace.org:587 STARTTLS).
// Requires Pages environment variables SMTP_USER and SMTP_PASS
// (Production). Falls back to FormSubmit if SMTP is not configured.
// Delivery runs in waitUntil; add ?debug=1 to await and see the result.

import { connect } from 'cloudflare:sockets';

const INBOX = 'sales@diyastraps.com';
const SMTP_HOST = 'smtp.us1.workspace.org';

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
      return json({ ok: false, error: String(e && e.message || e) }, 502);
    }
  }
  waitUntil(deliver(payload, env).catch((e) => console.error('inquiry delivery failed', e)));
  return json({ ok: true });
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
  const body = lines.map(([k, v]) => `${k}: ${v}`).join('\r\n');
  const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.contact).trim())
    ? String(data.contact).trim() : null;
  return { subject, body, replyTo };
}

async function deliver(data, env) {
  const { subject, body, replyTo } = buildMessage(data);
  if (env.SMTP_USER && env.SMTP_PASS) {
    await smtpSend({ user: env.SMTP_USER, pass: env.SMTP_PASS, subject, body, replyTo });
    return 'smtp';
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
  // Last-resort fallback (slow/unreliable, kept only until SMTP is set).
  const res = await fetch(`https://formsubmit.co/ajax/${INBOX}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', Message: body }),
  });
  if (!res.ok) throw new Error('formsubmit ' + res.status);
  return 'formsubmit';
}

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const encSubject = (s) => `=?UTF-8?B?${b64(s)}?=`;

async function smtpSend({ user, pass, subject, body, replyTo }) {
  let socket = connect(
    { hostname: SMTP_HOST, port: 587 },
    { secureTransport: 'starttls', allowHalfOpen: false },
  );
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('smtp timeout')), 25000));
  const run = (async () => {
    let reader, writer, buf = '';
    const setup = () => {
      reader = socket.readable.getReader();
      writer = socket.writable.getWriter();
      buf = '';
    };
    setup();
    const readLine = async () => {
      while (!buf.includes('\n')) {
        const { value, done } = await reader.read();
        if (done) throw new Error('smtp closed: ' + buf);
        buf += new TextDecoder().decode(value);
      }
      const i = buf.indexOf('\n');
      const line = buf.slice(0, i + 1);
      buf = buf.slice(i + 1);
      return line;
    };
    const readReply = async () => {
      let line = await readLine();
      const code = line.slice(0, 3);
      while (line[3] === '-') line = await readLine(); // multiline
      return { code, line: line.trim() };
    };
    const cmd = async (text, expect) => {
      if (text !== null) await writer.write(new TextEncoder().encode(text + '\r\n'));
      const r = await readReply();
      if (expect && !expect.includes(r.code)) throw new Error(`smtp ${text ? text.split(' ')[0] : 'greeting'} -> ${r.line}`);
      return r;
    };

    await cmd(null, ['220']);
    await cmd('EHLO diyastraps.com', ['250']);
    await cmd('STARTTLS', ['220']);
    reader.releaseLock(); writer.releaseLock();
    socket = socket.startTls();
    setup();
    await cmd('EHLO diyastraps.com', ['250']);
    await cmd('AUTH LOGIN', ['334']);
    await cmd(b64(user), ['334']);
    await cmd(b64(pass), ['235']);
    await cmd(`MAIL FROM:<${user}>`, ['250']);
    await cmd(`RCPT TO:<${INBOX}>`, ['250', '251']);
    await cmd('DATA', ['354']);
    const headers = [
      `From: Diya Custom Straps Website <${user}>`,
      `To: <${INBOX}>`,
      ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
      `Subject: ${encSubject(subject)}`,
      `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      b64(body.replace(/\r?\n/g, '\r\n')).replace(/(.{76})/g, '$1\r\n'),
      '.',
    ].join('\r\n');
    await cmd(headers, ['250']);
    try { await cmd('QUIT', ['221']); } catch {}
    await socket.close().catch(() => {});
  })();
  await Promise.race([run, timeout]);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
