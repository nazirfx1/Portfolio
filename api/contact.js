'use strict';

const fs = require('fs');
const path = require('path');
const { Resend } = require('resend');
const {
  ADMIN_EMAIL,
  CONTACT_FROM_EMAIL,
  REPLY_TO_EMAIL,
  CONTACT_PROJECTS,
  rateLimit,
  verifyTurnstile,
  validateContactPayload,
  contactAdminEmail,
  contactVisitorEmail,
} = require('./_lib');

const MAX_BODY_BYTES = 20 * 1024;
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

let projectRepos = null;
function loadProjectRepos() {
  if (projectRepos) {
    return projectRepos;
  }
  projectRepos = new Set(CONTACT_PROJECTS.map((p) => p.repo));
  const candidates = [
    path.join(process.cwd(), 'assets', 'data', 'projects.json'),
    path.join(__dirname, '..', 'assets', 'data', 'projects.json'),
  ];
  for (const candidate of candidates) {
    try {
      const payload = JSON.parse(fs.readFileSync(candidate, 'utf8'));
      for (const repo of payload.repos || []) {
        if (repo.repo) {
          projectRepos.add(repo.repo);
        }
      }
      return projectRepos;
    } catch {
      // try next location
    }
  }
  return projectRepos;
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
    console.error('[contact] RESEND_API_KEY is not configured');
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

  const projectRepos = loadProjectRepos();
  const { data, errors } = validateContactPayload(body, projectRepos);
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

  const timestamp = new Date().toISOString();

  // Email 1 — to the admin. This must be accepted for the request to count.
  const admin = contactAdminEmail(data, timestamp, visitorMeta(req));
  const adminResult = await resend.emails.send({
    from: CONTACT_FROM_EMAIL,
    to: [ADMIN_EMAIL],
    replyTo: data.email,
    subject: admin.subject,
    html: admin.html,
    text: admin.text,
  });

  if (adminResult.error) {
    console.error('[contact] admin email failed', adminResult.error);
    return send(res, 502, { ok: false, error: 'send' });
  }

  // Email 2 — confirmation to the visitor. Failure is logged but never blocks.
  try {
    const visitor = contactVisitorEmail(data);
    const visitorResult = await resend.emails.send({
      from: CONTACT_FROM_EMAIL,
      to: [data.email],
      replyTo: REPLY_TO_EMAIL,
      subject: visitor.subject,
      html: visitor.html,
      text: visitor.text,
    });
    if (visitorResult.error) {
      console.error('[contact] visitor confirmation failed', visitorResult.error);
    }
  } catch (error) {
    console.error('[contact] visitor confirmation threw', error);
  }

  return send(res, 200, { ok: true });
}

module.exports = handler;
module.exports._internals = { loadProjectRepos, validateContactPayload };
