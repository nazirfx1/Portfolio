'use strict';

const SITE_URL = 'https://www.nazirfx1.com';
const LOGO_URL = `${SITE_URL}/assets/icons/icon-192.png`;
const ADMIN_EMAIL = 'info@softlinksolution.org';
const FROM_EMAIL = 'Abdinasir Ismail <cv@nazirfx1.com>';
const REPLY_TO_EMAIL = 'info@softlinksolution.org';

const CV_FILENAME = 'Abdinasir-Ismail-CV.pdf';

const FIELD_LIMITS = {
  name: 100,
  company: 100,
  title: 100,
  email: 254,
  phone: 20,
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clean(value, max) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+[1-9]\d{6,14}$/;

function validatePayload(body) {
  const errors = {};
  const data = {
    name: clean(body.name, FIELD_LIMITS.name),
    company: clean(body.company, FIELD_LIMITS.company),
    title: clean(body.title, FIELD_LIMITS.title),
    email: clean(body.email, FIELD_LIMITS.email).toLowerCase(),
    phone: clean(body.phone, FIELD_LIMITS.phone).replace(/[\s\-().]/g, ''),
  };

  if (data.name.length < 2) errors.name = 'Please enter your full name.';
  if (data.company.length > FIELD_LIMITS.company) errors.company = 'Company is too long.';
  if (data.title.length < 2) errors.title = 'Please enter the job title.';
  if (!EMAIL_RE.test(data.email)) errors.email = 'Please enter a valid email address.';
  if (!PHONE_RE.test(data.phone)) errors.phone = 'Enter a phone number with country code, e.g. +252634052826.';

  return { data, errors };
}

/* ---------- Rate limiting (per instance; see README note) ---------- */

const buckets = new Map();
const WINDOW_MS = 60 * 60 * 1000;

function rateLimit(key, limit) {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= WINDOW_MS)) buckets.delete(k);
    }
  }
  return true;
}

/* ---------- Cloudflare Turnstile ---------- */

async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.warn('[request-cv] TURNSTILE_SECRET_KEY not set; skipping verification');
    return true;
  }
  if (!token || typeof token !== 'string') {
    return false;
  }
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const json = await res.json();
    return json.success === true;
  } catch (error) {
    console.error('[request-cv] turnstile verify failed', error);
    return false;
  }
}

/* ---------- Email templates ---------- */

function emailShell(title, preheader, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0d1119;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0d1119;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#121826;border:1px solid #243044;border-radius:16px;overflow:hidden;">
<tr><td style="padding:28px 28px 8px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="width:44px;height:44px;border:1px solid rgba(62,230,138,0.45);border-radius:10px;background-color:rgba(34,197,94,0.08);text-align:center;vertical-align:middle;">
<img src="${LOGO_URL}" width="26" height="26" alt="" style="display:block;margin:0 auto;border:0;">
</td>
<td style="padding-left:12px;">
<div style="font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:17px;font-weight:700;color:#ffffff;letter-spacing:0.2px;">Abdinasir Ismail</div>
<div style="font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:11px;color:#3ee68a;letter-spacing:1.5px;text-transform:uppercase;">Portfolio</div>
</td>
</tr></table>
</td></tr>
<tr><td style="padding:16px 28px 8px;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;color:#ffffff;line-height:1.35;">
${escapeHtml(title)}
</td></tr>
<tr><td style="padding:4px 28px 28px;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#a8b3c2;">
${bodyHtml}
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #243044;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6b7a90;">
Abdinasir Ismail &middot; Full-Stack Software &amp; Cybersecurity Engineer<br>
<a href="${SITE_URL}" style="color:#3ee68a;text-decoration:none;">nazirfx1.com</a> &middot;
<a href="mailto:info@softlinksolution.org" style="color:#3ee68a;text-decoration:none;">info@softlinksolution.org</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function detailRow(label, valueHtml) {
  return `<tr>
<td style="padding:10px 0;border-bottom:1px solid #243044;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:13px;color:#8fa3bf;width:110px;vertical-align:top;">${escapeHtml(label)}</td>
<td style="padding:10px 0;border-bottom:1px solid #243044;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:14px;color:#ffffff;">${valueHtml}</td>
</tr>`;
}

function detailsTable(rows) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;">${rows.join('')}</table>`;
}

function visitorEmail(data) {
  const subject = 'Your CV from Abdinasir Ismail';
  const bodyHtml = `
<p style="margin:0 0 14px;">Hi ${escapeHtml(data.name)},</p>
<p style="margin:0 0 18px;">Thanks for your interest. As requested, my CV is attached to this email as a PDF.</p>
${detailsTable([
    detailRow('Name', escapeHtml(data.name)),
    data.company ? detailRow('Company', escapeHtml(data.company)) : '',
    detailRow('Title', escapeHtml(data.title)),
    detailRow('Email', escapeHtml(data.email)),
    detailRow('Phone', escapeHtml(data.phone)),
  ].filter(Boolean))}
<p style="margin:18px 0 0;">If anything looks off or you need another format, just reply to this email.</p>
<p style="margin:14px 0 0;color:#8fa3bf;font-size:13px;">— Abdinasir</p>`;
  const text = [
    `Hi ${data.name},`,
    '',
    'Thanks for your interest. As requested, my CV is attached to this email as a PDF (Abdinasir-Ismail-CV.pdf).',
    '',
    `Name: ${data.name}`,
    data.company ? `Company: ${data.company}` : null,
    `Title: ${data.title}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    '',
    'If anything looks off or you need another format, just reply to this email.',
    '',
    '— Abdinasir',
    'Abdinasir Ismail · nazirfx1.com · info@softlinksolution.org',
  ].filter((l) => l !== null).join('\n');
  return { subject, html: emailShell(subject, 'Your CV from Abdinasir Ismail is attached.', bodyHtml), text };
}

function adminMetaRows(meta) {
  if (!meta) {
    return { rows: [], lines: [] };
  }
  const dash = '<span style="color:#6b7a90;">—</span>';
  return {
    rows: [
      detailRow('IP address', meta.ip ? escapeHtml(meta.ip) : dash),
      detailRow('Country', meta.country ? escapeHtml(meta.country) : dash),
    ],
    lines: [
      `IP address: ${meta.ip || '—'}`,
      `Country: ${meta.country || '—'}`,
    ],
  };
}

function adminEmail(data, visitorAccepted, timestamp, meta) {
  const subject = `CV request: ${data.name}${data.company ? ` (${data.company})` : ''}`;
  const status = visitorAccepted
    ? '<span style="color:#3ee68a;">accepted</span>'
    : '<span style="color:#f87171;">FAILED &mdash; visitor was shown an error</span>';
  const extra = adminMetaRows(meta);
  const bodyHtml = `
<p style="margin:0 0 14px;">A visitor requested your CV through the portfolio site.</p>
${detailsTable([
    detailRow('Full name', escapeHtml(data.name)),
    detailRow('Company', data.company ? escapeHtml(data.company) : '<span style="color:#6b7a90;">—</span>'),
    detailRow('Title', escapeHtml(data.title)),
    detailRow('Email', escapeHtml(data.email)),
    detailRow('Phone', escapeHtml(data.phone)),
    detailRow('Date &amp; time', escapeHtml(timestamp)),
    ...extra.rows,
    detailRow('CV email status', status),
  ])}
<p style="margin:18px 0 0;color:#8fa3bf;font-size:13px;">Reply to this email to reach the visitor directly.</p>`;
  const text = [
    'A visitor requested your CV through the portfolio site.',
    '',
    `Full name: ${data.name}`,
    `Company: ${data.company || '—'}`,
    `Title: ${data.title}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    `Date & time: ${timestamp}`,
    ...extra.lines,
    `CV email status: ${visitorAccepted ? 'accepted' : 'FAILED — visitor was shown an error'}`,
    '',
    'Reply to this email to reach the visitor directly.',
  ].join('\n');
  return { subject, html: emailShell(subject, `CV request from ${data.name}`, bodyHtml), text };
}

module.exports = {
  SITE_URL,
  ADMIN_EMAIL,
  FROM_EMAIL,
  REPLY_TO_EMAIL,
  CV_FILENAME,
  escapeHtml,
  validatePayload,
  rateLimit,
  verifyTurnstile,
  visitorEmail,
  adminEmail,
};

/* ---------- Contact form ---------- */

const CONTACT_FROM_EMAIL = 'Abdinasir Ismail <contact@nazirfx1.com>';

// Titles must match the service-card headings in index.html exactly.
const CONTACT_SERVICES = [
  'Full-Stack & Backend Development',
  'Web, Mobile & API Security',
  'Penetration Testing & Ethical Hacking',
  'Network Security & Infrastructure',
  'Vulnerability Management & Remediation',
  'Server Administration & Hardening',
];

const CONTACT_PROJECTS = [
  { repo: 'HazarusGPT', title: 'HazarusGPT' },
  { repo: 'HAZARUS', title: 'HAZARUS' },
  { repo: 'AXI', title: 'AXI' },
  { repo: 'Hargeisa-HR-Solution', title: 'Hargeisa HR Solution' },
];

function contactProjectTitle(repo) {
  const found = CONTACT_PROJECTS.find((p) => p.repo === repo);
  return found ? found.title : repo;
}

function validateContactPayload(body, projectRepos) {
  const base = validatePayload(body);
  const errors = { ...base.errors };
  const data = {
    ...base.data,
    service: clean(body.service, 120),
    project: clean(body.project, 120),
    message: typeof body.message === 'string' ? body.message.replace(/\u0000/g, '').trim().slice(0, 1000) : '',
  };

  if (data.service && !CONTACT_SERVICES.includes(data.service)) {
    errors.service = 'Please choose a valid service.';
  }
  const allowedProjects = projectRepos && projectRepos.size ? projectRepos : new Set(CONTACT_PROJECTS.map((p) => p.repo));
  if (data.project && !allowedProjects.has(data.project)) {
    errors.project = 'Please choose a valid project.';
  }
  if (data.message.length < 10) {
    errors.message = 'Please enter a message with at least 10 characters.';
  }

  return { data, errors };
}

function contactAdminEmail(data, timestamp, meta) {
  const subject = `Website message from ${data.name}`;
  const extra = adminMetaRows(meta);
  const rows = [
    detailRow('Full name', escapeHtml(data.name)),
    detailRow('Company', data.company ? escapeHtml(data.company) : '<span style="color:#6b7a90;">—</span>'),
    detailRow('Title', escapeHtml(data.title)),
    detailRow('Email', escapeHtml(data.email)),
    detailRow('Phone', escapeHtml(data.phone)),
    detailRow('Service', data.service ? escapeHtml(data.service) : '<span style="color:#6b7a90;">—</span>'),
    detailRow('Related project', data.project ? escapeHtml(contactProjectTitle(data.project)) : '<span style="color:#6b7a90;">—</span>'),
    detailRow('Date &amp; time', escapeHtml(timestamp)),
    ...extra.rows,
  ];
  const bodyHtml = `
<p style="margin:0 0 14px;">A visitor sent a message through the portfolio contact form.</p>
${detailsTable(rows)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;">
<tr><td style="padding:14px 16px;border:1px solid #243044;border-radius:12px;background-color:#0d1119;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#dbe4f0;white-space:pre-wrap;">${escapeHtml(data.message)}</td></tr>
</table>
<p style="margin:18px 0 0;color:#8fa3bf;font-size:13px;">Reply to this email to reach the visitor directly.</p>`;
  const text = [
    'A visitor sent a message through the portfolio contact form.',
    '',
    `Full name: ${data.name}`,
    `Company: ${data.company || '—'}`,
    `Title: ${data.title}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    `Service: ${data.service || '—'}`,
    `Related project: ${data.project ? contactProjectTitle(data.project) : '—'}`,
    `Date & time: ${timestamp}`,
    ...extra.lines,
    '',
    'Message:',
    data.message,
    '',
    'Reply to this email to reach the visitor directly.',
  ].join('\n');
  return { subject, html: emailShell(subject, `Message from ${data.name}`, bodyHtml), text };
}

function contactVisitorEmail(data) {
  const subject = 'Your message to Abdinasir Ismail';
  const summaryRows = [
    data.service ? detailRow('Service', escapeHtml(data.service)) : '',
    data.project ? detailRow('Project', escapeHtml(contactProjectTitle(data.project))) : '',
  ].filter(Boolean);
  const bodyHtml = `
<p style="margin:0 0 14px;">Hi ${escapeHtml(data.name)},</p>
<p style="margin:0 0 18px;">Thanks for reaching out — your message has arrived and I will get back to you soon.</p>
${summaryRows.length ? detailsTable(summaryRows) : ''}
<p style="margin:18px 0 14px;">You can also reach me directly:</p>
<p style="margin:0;font-family:'Segoe UI',Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#a8b3c2;">
Phone: <a href="tel:+252634052826" style="color:#3ee68a;text-decoration:none;">+252 63 4052826</a><br>
Email: <a href="mailto:info@softlinksolution.org" style="color:#3ee68a;text-decoration:none;">info@softlinksolution.org</a><br>
Web: <a href="${SITE_URL}" style="color:#3ee68a;text-decoration:none;">nazirfx1.com</a>
</p>`;
  const text = [
    `Hi ${data.name},`,
    '',
    'Thanks for reaching out — your message has arrived and I will get back to you soon.',
    '',
    data.service ? `Service: ${data.service}` : null,
    data.project ? `Project: ${contactProjectTitle(data.project)}` : null,
    '',
    'You can also reach me directly:',
    'Phone: +252 63 4052826',
    'Email: info@softlinksolution.org',
    'Web: nazirfx1.com',
  ].filter((l) => l !== null).join('\n');
  return { subject, html: emailShell(subject, 'Your message has arrived.', bodyHtml), text };
}

module.exports.CONTACT_FROM_EMAIL = CONTACT_FROM_EMAIL;
module.exports.CONTACT_SERVICES = CONTACT_SERVICES;
module.exports.CONTACT_PROJECTS = CONTACT_PROJECTS;
module.exports.validateContactPayload = validateContactPayload;
module.exports.contactAdminEmail = contactAdminEmail;
module.exports.contactVisitorEmail = contactVisitorEmail;
