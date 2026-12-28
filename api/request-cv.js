'use strict';

const fs = require('fs');
const path = require('path');
const { Resend } = require('resend');
const {
  ADMIN_EMAIL,
  FROM_EMAIL,
  REPLY_TO_EMAIL,
  CV_FILENAME,
  validatePayload,
  rateLimit,
  verifyTurnstile,
  visitorEmail,
  adminEmail,
} = require('./_lib');

const MAX_BODY_BYTES = 16 * 1024;
const IP_LIMIT = 5;
const EMAIL_LIMIT = 3;

let resendClient = null;
function getResend() {
  if (!process.env.RESEND_API_KEY) {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
}

let cvBuffer = null;
function loadCv() {
  if (cvBuffer) {
    return cvBuffer;
  }
  const candidates = [
    path.join(process.cwd(), 'private', 'cv.pdf'),
    path.join(__dirname, '..', 'private', 'cv.pdf'),
    path.join(process.cwd(), 'assets', 'src', 'cv-original.pdf'),
  ];
  for (const candidate of candidates) {
    try {
      cvBuffer = fs.readFileSync(candidate);
      return cvBuffer;
    } catch {
      // try next location
    }
  }
  throw new Error('CV file not found in function bundle');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function clientIp(req) {
  // x-vercel-forwarded-for is set by Vercel to the real client IP and cannot
  // be spoofed; plain x-forwarded-for may contain client-supplied entries.
  const vercelIp = req.headers['x-vercel-forwarded-for'];
  if (typeof vercelIp === 'string' && vercelIp.trim()) {
    return vercelIp.split(',')[0].trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',').pop().trim();
  }
  return req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function visitorMeta(req) {
  const country = String(req.headers['x-vercel-ip-country'] || '').trim().toUpperCase();
  return { ip: clientIp(req), country };
}

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { ok: false, error: 'method' });
  }

  const resend = getResend();
  if (!resend) {
    console.error('[request-cv] RESEND_API_KEY is not configured');
    return send(res, 500, { ok: false, error: 'config' });
  }

  let body;
  try {
    const raw = await readBody(req);
    body = JSON.parse(raw || '{}');
  } catch {
    return send(res, 400, { ok: false, error: 'body' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return send(res, 400, { ok: false, error: 'body' });
  }

  // Honeypot: bots fill the hidden "website" field. Fake success, send nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return send(res, 200, { ok: true });
  }

  const ip = clientIp(req);
  if (!rateLimit(`ip:${ip}`, IP_LIMIT)) {
    return send(res, 429, { ok: false, error: 'rate' });
  }

  const { data, errors } = validatePayload(body);
  if (Object.keys(errors).length) {
    return send(res, 400, { ok: false, error: 'validation', fields: errors });
  }

  if (!rateLimit(`email:${data.email}`, EMAIL_LIMIT)) {
    return send(res, 429, { ok: false, error: 'rate' });
  }

  const turnstileOk = await verifyTurnstile(body.turnstileToken, ip);
  if (!turnstileOk) {
    return send(res, 400, { ok: false, error: 'verification' });
  }

  let cv;
  try {
    cv = loadCv();
  } catch (error) {
    console.error('[request-cv] failed to load CV', error);
    return send(res, 500, { ok: false, error: 'config' });
  }

  const timestamp = new Date().toISOString();

  // Email 1 — to the visitor. Must succeed for the request to count.
  const visitor = visitorEmail(data, { filename: CV_FILENAME, size: cv.length });
  const visitorResult = await resend.emails.send({
    from: FROM_EMAIL,
    to: [data.email],
    replyTo: REPLY_TO_EMAIL,
    subject: visitor.subject,
    html: visitor.html,
    text: visitor.text,
    attachments: [{ filename: CV_FILENAME, content: cv }],
  });

  if (visitorResult.error) {
    console.error('[request-cv] visitor email failed', visitorResult.error);
    return send(res, 502, { ok: false, error: 'send' });
  }

  // Email 2 — to the owner. Failure is logged but never blocks the visitor.
  try {
    const admin = adminEmail(data, true, timestamp, visitorMeta(req));
    const adminResult = await resend.emails.send({
      from: FROM_EMAIL,
      to: [ADMIN_EMAIL],
      replyTo: data.email,
      subject: admin.subject,
      html: admin.html,
      text: admin.text,
    });
    if (adminResult.error) {
      console.error('[request-cv] admin notification failed', adminResult.error);
    }
  } catch (error) {
    console.error('[request-cv] admin notification threw', error);
  }

  return send(res, 200, { ok: true });
}

module.exports = handler;
module.exports._internals = { loadCv, validatePayload, rateLimit, clientIp };
