// Local test harness for api/request-cv.js — stubs fetch for Resend + Turnstile.
process.env.RESEND_API_KEY = 're_test_key';
// TURNSTILE_SECRET_KEY intentionally unset -> verification skipped (dev mode)

const { PassThrough } = require('stream');
const handler = require('../api/request-cv');

const resendCalls = [];
let failVisitor = false;
let failAdmin = false;

globalThis.fetch = async (url, options = {}) => {
  const u = String(url);
  if (u.includes('api.resend.com')) {
    const payload = JSON.parse(options.body || '{}');
    resendCalls.push(payload);
    const isAdmin = (payload.to || []).includes('info@softlinksolution.org');
    if ((isAdmin && failAdmin) || (!isAdmin && failVisitor)) {
      return new Response(JSON.stringify({ message: 'simulated failure' }), { status: 500 });
    }
    return new Response(JSON.stringify({ id: 'email_test_id' }), { status: 200 });
  }
  if (u.includes('challenges.cloudflare.com')) {
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  }
  return new Response('not found', { status: 404 });
};

function mockReq({ method = 'POST', body = {}, headers = {} } = {}) {
  const req = new PassThrough();
  req.method = method;
  req.headers = { 'content-type': 'application/json', ...headers };
  req.socket = { remoteAddress: '203.0.113.10' };
  process.nextTick(() => {
    req.end(JSON.stringify(body));
  });
  return req;
}

function mockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(chunk) { this.body = chunk; },
  };
}

const VALID = {
  name: 'Amina Ali',
  company: 'Hargeisa HR',
  title: 'HR Manager',
  email: 'amina@example.com',
  phone: '+252634052826',
};

async function call(opts) {
  const req = mockReq(opts);
  const res = mockRes();
  await handler(req, res);
  let json = null;
  try { json = JSON.parse(res.body); } catch {}
  return { status: res.statusCode, json };
}

let failures = 0;
function check(name, cond, detail = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${detail}`);
  if (!cond) failures++;
}

(async () => {
  // 1. method not allowed
  let r = await call({ method: 'GET' });
  check('GET -> 405', r.status === 405, `got ${r.status}`);

  // 2. validation errors
  r = await call({ body: { name: 'A', title: '', email: 'bad', phone: '123' } });
  check('invalid -> 400', r.status === 400 && r.json.error === 'validation', JSON.stringify(r.json));
  check('field errors present', r.json.fields && r.json.fields.email && r.json.fields.phone, '');

  // 3. honeypot -> fake success, no emails
  const before = resendCalls.length;
  r = await call({ body: { ...VALID, email: 'bot@example.com', website: 'spammy' } });
  check('honeypot -> 200 ok', r.status === 200 && r.json.ok === true, `got ${r.status}`);
  check('honeypot sent nothing', resendCalls.length === before, '');

  // 4. success path
  r = await call({ body: VALID, headers: { 'x-forwarded-for': '198.51.100.1' } });
  check('valid -> 200 ok', r.status === 200 && r.json.ok === true, JSON.stringify(r.json));
  check('two emails sent', resendCalls.length === before + 2, `calls=${resendCalls.length - before}`);
  const visitorMail = resendCalls[resendCalls.length - 2];
  const adminMail = resendCalls[resendCalls.length - 1];
  check('visitor: to visitor', (visitorMail.to || []).includes('amina@example.com'), JSON.stringify(visitorMail.to));
  check('visitor: from', visitorMail.from === 'Abdinasir Ismail <cv@nazirfx1.com>', visitorMail.from);
  check('visitor: replyTo', visitorMail.reply_to === 'info@softlinksolution.org', visitorMail.replyTo);
  check('visitor: attachment', Array.isArray(visitorMail.attachments) && visitorMail.attachments[0].filename === 'Abdinasir-Ismail-CV.pdf', '');
  check('visitor: html+text', Boolean(visitorMail.html) && Boolean(visitorMail.text), '');
  check('admin: to admin', (adminMail.to || []).includes('info@softlinksolution.org'), JSON.stringify(adminMail.to));
  check('admin: replyTo visitor', adminMail.reply_to === 'amina@example.com', adminMail.replyTo);
  check('admin: no attachment', !adminMail.attachments, '');
  check('admin: html+text', Boolean(adminMail.html) && Boolean(adminMail.text), '');

  // 5. admin failure still succeeds for visitor
  failAdmin = true;
  r = await call({ body: { ...VALID, email: 'bob@example.com' }, headers: { 'x-forwarded-for': '198.51.100.2' } });
  check('admin fail -> visitor still 200', r.status === 200 && r.json.ok === true, `got ${r.status}`);
  failAdmin = false;

  // 6. visitor email failure -> 502
  failVisitor = true;
  r = await call({ body: { ...VALID, email: 'carol@example.com' }, headers: { 'x-forwarded-for': '198.51.100.3' } });
  check('visitor fail -> 502', r.status === 502 && r.json.ok === false, `got ${r.status} ${JSON.stringify(r.json)}`);
  failVisitor = false;

  // 7. per-email rate limit (3/hour) using fresh IPs
  let last;
  for (let i = 0; i < 4; i++) {
    last = await call({ body: { ...VALID, email: 'limit@example.com' }, headers: { 'x-forwarded-for': `198.51.100.${20 + i}` } });
  }
  check('email rate limit -> 429', last.status === 429 && last.json.error === 'rate', `got ${last.status}`);

  // 8. per-IP rate limit (5/hour)
  let ipLast;
  for (let i = 0; i < 6; i++) {
    ipLast = await call({ body: { ...VALID, email: `ip${i}@example.com` }, headers: { 'x-forwarded-for': '203.0.113.99' } });
  }
  check('ip rate limit -> 429', ipLast.status === 429 && ipLast.json.error === 'rate', `got ${ipLast.status}`);

  // 9. oversized body
  const bigReq = new PassThrough();
  bigReq.method = 'POST';
  bigReq.headers = {};
  bigReq.socket = { remoteAddress: '1.2.3.4' };
  const bigRes = mockRes();
  bigReq.end('x'.repeat(20 * 1024));
  await handler(bigReq, bigRes);
  check('oversized body -> 400', bigRes.statusCode === 400, `got ${bigRes.statusCode}`);

  console.log(failures ? `\n${failures} FAILURES` : '\nAll checks passed.');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
