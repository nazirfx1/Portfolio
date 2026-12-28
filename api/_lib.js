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

const EMAIL_BG = '#F4F6F8';
const EMAIL_INK = '#111827';
const EMAIL_MUTED = '#4B5563';
const EMAIL_LINE = '#E5E7EB';
const EMAIL_GREEN = '#15803D';
const EMAIL_FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const JOB_TITLE = 'Full-Stack Software & Cybersecurity Engineer';
const ADMIN_TZ = 'Africa/Mogadishu';

function emailButton(href, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="border-radius:10px;background-color:${EMAIL_GREEN};">
<a href="${href}" style="display:inline-block;padding:12px 22px;font-family:${EMAIL_FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

function emailButtons(buttons) {
  const cells = buttons
    .map((b) => `<td style="padding-right:10px;">${emailButton(b.href, b.label)}</td>`)
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 4px;"><tr>${cells}</tr></table>`;
}

function emailSignature() {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;"><tr>
<td style="border-left:3px solid ${EMAIL_GREEN};padding-left:12px;">
<div style="font-family:${EMAIL_FONT};font-size:14px;font-weight:700;color:${EMAIL_INK};">Abdinasir Ismail</div>
<div style="font-family:${EMAIL_FONT};font-size:13px;color:${EMAIL_MUTED};margin-top:1px;">${JOB_TITLE}</div>
<div style="font-family:${EMAIL_FONT};font-size:13px;line-height:1.8;margin-top:4px;">
<a href="tel:+252634052826" style="color:${EMAIL_GREEN};text-decoration:none;">+252 63 4052826</a> &nbsp;&middot;&nbsp;
<a href="mailto:info@softlinksolution.org" style="color:${EMAIL_GREEN};text-decoration:none;">info@softlinksolution.org</a> &nbsp;&middot;&nbsp;
<a href="${SITE_URL}" style="color:${EMAIL_GREEN};text-decoration:none;">nazirfx1.com</a>
</div>
</td></tr></table>`;
}

function emailFooter(automated) {
  const inner = automated
    ? 'Automated notification from the <a href="' + SITE_URL + '" style="color:' + EMAIL_MUTED + ';">nazirfx1.com</a> portfolio.'
    : 'Abdinasir Ismail &middot; ' + JOB_TITLE + '<br>' +
      '<a href="tel:+252634052826" style="color:' + EMAIL_GREEN + ';text-decoration:none;">+252 63 4052826</a> &middot; ' +
      '<a href="mailto:info@softlinksolution.org" style="color:' + EMAIL_GREEN + ';text-decoration:none;">info@softlinksolution.org</a> &middot; ' +
      '<a href="' + SITE_URL + '" style="color:' + EMAIL_GREEN + ';text-decoration:none;">nazirfx1.com</a>';
  return `<tr><td class="em-pad" style="padding:18px 32px;border-top:1px solid ${EMAIL_LINE};font-family:${EMAIL_FONT};font-size:12px;line-height:1.6;color:#9CA3AF;">
${inner}
</td></tr>`;
}

function emailShell({ title, preheader, bodyHtml, automated = false }) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${escapeHtml(title)}</title>
<style>@media only screen and (max-width:480px){.em-pad{padding-left:20px!important;padding-right:20px!important;}}</style>
</head>
<body style="margin:0;padding:0;background-color:${EMAIL_BG};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${EMAIL_BG};">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border:1px solid ${EMAIL_LINE};border-radius:12px;">
<tr><td style="height:4px;line-height:4px;font-size:0;background-color:${EMAIL_GREEN};border-radius:12px 12px 0 0;">&nbsp;</td></tr>
<tr><td class="em-pad" style="padding:24px 32px 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="width:44px;height:44px;">
<img src="${LOGO_URL}" width="44" height="44" alt="Abdinasir Ismail logo" style="display:block;border:0;border-radius:10px;">
</td>
<td style="padding-left:12px;vertical-align:middle;">
<div style="font-family:${EMAIL_FONT};font-size:16px;font-weight:700;color:${EMAIL_INK};line-height:1.3;">Abdinasir Ismail</div>
<div style="font-family:${EMAIL_FONT};font-size:13px;color:${EMAIL_MUTED};line-height:1.4;">${JOB_TITLE}</div>
</td>
</tr></table>
</td></tr>
<tr><td class="em-pad" style="padding:20px 32px 32px;font-family:${EMAIL_FONT};font-size:16px;line-height:1.6;color:${EMAIL_INK};">
${bodyHtml}
</td></tr>
${emailFooter(automated)}
</table>
</td></tr>
</table>
</body>
</html>`;
}

function detailRow(label, valueHtml) {
  return `<tr>
<td style="padding:9px 0;border-bottom:1px solid ${EMAIL_LINE};font-family:${EMAIL_FONT};font-size:13px;color:${EMAIL_MUTED};width:120px;vertical-align:top;">${escapeHtml(label)}</td>
<td style="padding:9px 0;border-bottom:1px solid ${EMAIL_LINE};font-family:${EMAIL_FONT};font-size:15px;color:${EMAIL_INK};">${valueHtml}</td>
</tr>`;
}

function detailsTable(rows) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 8px;">${rows.join('')}</table>`;
}

function formatAdminWhen(timestamp) {
  try {
    const when = new Intl.DateTimeFormat('en-GB', {
      timeZone: ADMIN_TZ,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(timestamp));
    return `${when} &middot; ${ADMIN_TZ}`;
  } catch {
    return escapeHtml(timestamp);
  }
}

function adminBadge(label, timestamp) {
  return `<div style="margin-bottom:16px;">
<span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#E7F4EC;color:${EMAIL_GREEN};font-family:${EMAIL_FONT};font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">${escapeHtml(label)}</span>
<div style="font-family:${EMAIL_FONT};font-size:13px;color:${EMAIL_MUTED};margin-top:6px;">${formatAdminWhen(timestamp)}</div>
</div>`;
}

function adminSenderBlock(data) {
  const subtitle = [data.title, data.company].filter(Boolean).join(' \u00b7 ');
  return `<div style="margin-bottom:4px;">
<div style="font-family:${EMAIL_FONT};font-size:19px;font-weight:700;color:${EMAIL_INK};line-height:1.3;">${escapeHtml(data.name)}</div>
${subtitle ? `<div style="font-family:${EMAIL_FONT};font-size:14px;color:${EMAIL_MUTED};margin-top:2px;">${escapeHtml(subtitle)}</div>` : ''}
</div>`;
}

function adminMetaRows(meta) {
  if (!meta) {
    return { rows: [], lines: [] };
  }
  const dash = '<span style="color:#9CA3AF;">&mdash;</span>';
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

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) {
    return '';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function visitorEmail(data, attachment) {
  const subject = 'Your CV from Abdinasir Ismail';
  const fileName = attachment?.filename || CV_FILENAME;
  const sizeLabel = formatBytes(attachment?.size);
  const attachmentBox = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;">
<tr><td style="padding:14px 16px;border:1px solid ${EMAIL_LINE};border-radius:12px;background-color:#ffffff;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="width:40px;height:40px;border-radius:9px;background-color:#E7F4EC;text-align:center;vertical-align:middle;font-family:${EMAIL_FONT};font-size:11px;font-weight:700;color:${EMAIL_GREEN};letter-spacing:0.5px;">PDF</td>
<td style="padding-left:12px;vertical-align:middle;">
<div style="font-family:${EMAIL_FONT};font-size:14px;font-weight:600;color:${EMAIL_INK};">${escapeHtml(fileName)}</div>
<div style="font-family:${EMAIL_FONT};font-size:13px;color:${EMAIL_MUTED};margin-top:1px;">PDF document${sizeLabel ? ` &middot; ${escapeHtml(sizeLabel)}` : ''} &middot; attached to this email</div>
</td>
</tr></table>
</td></tr></table>`;
  const bodyHtml = `
<p style="margin:0 0 12px;">Hi ${escapeHtml(data.name)},</p>
<p style="margin:0;">Thanks for your interest — as requested, my CV is attached to this email as a PDF.</p>
${attachmentBox}
${emailButtons([{ href: SITE_URL, label: 'View my portfolio' }])}
${emailSignature()}`;
  const text = [
    `Hi ${data.name},`,
    '',
    'Thanks for your interest — as requested, my CV is attached to this email as a PDF.',
    '',
    `Attachment: ${fileName}${sizeLabel ? ` (${sizeLabel})` : ''}`,
    `Portfolio: ${SITE_URL}`,
    '',
    'Abdinasir Ismail',
    JOB_TITLE,
    'Phone: +252 63 4052826',
    'Email: info@softlinksolution.org',
    'Web: nazirfx1.com',
  ].join('\n');
  return { subject, html: emailShell({ title: subject, preheader: 'Your CV from Abdinasir Ismail is attached.', bodyHtml }), text };
}

function adminEmail(data, visitorAccepted, timestamp, meta) {
  const subject = `CV request: ${data.name}${data.company ? ` (${data.company})` : ''}`;
  const status = visitorAccepted
    ? '<span style="color:' + EMAIL_GREEN + ';font-weight:600;">accepted</span>'
    : '<span style="color:#DC2626;font-weight:600;">FAILED &mdash; visitor was shown an error</span>';
  const extra = adminMetaRows(meta);
  const bodyHtml = `
${adminBadge('CV request', timestamp)}
${adminSenderBlock(data)}
${emailButtons([
    { href: `mailto:${data.email}`, label: 'Reply by email' },
    { href: 'tel:+252634052826', label: 'Call' },
  ])}
${detailsTable([
    detailRow('Full name', escapeHtml(data.name)),
    detailRow('Company', data.company ? escapeHtml(data.company) : '<span style="color:#9CA3AF;">&mdash;</span>'),
    detailRow('Title', escapeHtml(data.title)),
    detailRow('Email', escapeHtml(data.email)),
    detailRow('Phone', escapeHtml(data.phone)),
    ...extra.rows,
    detailRow('CV email status', status),
  ])}`;
  const text = [
    'CV REQUEST',
    formatAdminWhen(timestamp).replace(/ &middot; /g, ' · '),
    '',
    `Name: ${data.name}`,
    `Title: ${data.title}`,
    data.company ? `Company: ${data.company}` : null,
    '',
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    ...extra.lines,
    `CV email status: ${visitorAccepted ? 'accepted' : 'FAILED — visitor was shown an error'}`,
    '',
    `Reply: mailto:${data.email}`,
  ].filter((l) => l !== null).join('\n');
  return { subject, html: emailShell({ title: subject, preheader: `New CV request — ${data.name}`, bodyHtml, automated: true }), text };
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
    detailRow('Company', data.company ? escapeHtml(data.company) : '<span style="color:#9CA3AF;">&mdash;</span>'),
    detailRow('Title', escapeHtml(data.title)),
    detailRow('Email', escapeHtml(data.email)),
    detailRow('Phone', escapeHtml(data.phone)),
    detailRow('Service', data.service ? escapeHtml(data.service) : '<span style="color:#9CA3AF;">&mdash;</span>'),
    detailRow('Related project', data.project ? escapeHtml(contactProjectTitle(data.project)) : '<span style="color:#9CA3AF;">&mdash;</span>'),
    ...extra.rows,
  ];
  const bodyHtml = `
${adminBadge('New message', timestamp)}
${adminSenderBlock(data)}
${emailButtons([
    { href: `mailto:${data.email}`, label: 'Reply by email' },
    { href: 'tel:+252634052826', label: 'Call' },
  ])}
${detailsTable(rows)}
<div style="margin:18px 0 4px;padding:14px 16px;border:1px solid ${EMAIL_LINE};border-radius:12px;background-color:#F9FAFB;font-family:${EMAIL_FONT};font-size:15px;line-height:1.6;color:${EMAIL_INK};white-space:pre-wrap;">${escapeHtml(data.message)}</div>`;
  const text = [
    'NEW MESSAGE',
    formatAdminWhen(timestamp).replace(/ &middot; /g, ' · '),
    '',
    `Name: ${data.name}`,
    `Title: ${data.title}`,
    data.company ? `Company: ${data.company}` : null,
    '',
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    `Service: ${data.service || '—'}`,
    `Related project: ${data.project ? contactProjectTitle(data.project) : '—'}`,
    ...extra.lines,
    '',
    'Message:',
    data.message,
    '',
    `Reply: mailto:${data.email}`,
  ].filter((l) => l !== null).join('\n');
  return { subject, html: emailShell({ title: subject, preheader: `New message — ${data.service || 'General inquiry'}`, bodyHtml, automated: true }), text };
}

function contactVisitorEmail(data) {
  const subject = 'Your message to Abdinasir Ismail';
  const summaryRows = [
    data.service ? detailRow('Service', escapeHtml(data.service)) : '',
    data.project ? detailRow('Project', escapeHtml(contactProjectTitle(data.project))) : '',
  ].filter(Boolean);
  const summaryBox = summaryRows.length
    ? `<div style="margin:18px 0;padding:2px 16px;border:1px solid ${EMAIL_LINE};border-radius:12px;background-color:#ffffff;">
${detailsTable(summaryRows)}
</div>`
    : '';
  const bodyHtml = `
<p style="margin:0 0 12px;">Hi ${escapeHtml(data.name)},</p>
<p style="margin:0;">Thanks for reaching out — your message has arrived loud and clear.</p>
${summaryBox}
<p style="margin:22px 0 0;font-size:14px;color:${EMAIL_MUTED};"><strong style="color:${EMAIL_INK};">What happens next</strong><br>I read every message personally and will reply from my work email with next steps.</p>
${emailSignature()}`;
  const text = [
    `Hi ${data.name},`,
    '',
    'Thanks for reaching out — your message has arrived loud and clear.',
    '',
    data.service ? `Service: ${data.service}` : null,
    data.project ? `Project: ${contactProjectTitle(data.project)}` : null,
    '',
    'What happens next',
    'I read every message personally and will reply from my work email with next steps.',
    '',
    'Abdinasir Ismail',
    JOB_TITLE,
    'Phone: +252 63 4052826',
    'Email: info@softlinksolution.org',
    'Web: nazirfx1.com',
  ].filter((l) => l !== null).join('\n');
  return { subject, html: emailShell({ title: subject, preheader: 'Your message has arrived — Abdinasir Ismail', bodyHtml }), text };
}

module.exports.CONTACT_FROM_EMAIL = CONTACT_FROM_EMAIL;
module.exports.CONTACT_SERVICES = CONTACT_SERVICES;
module.exports.CONTACT_PROJECTS = CONTACT_PROJECTS;
module.exports.validateContactPayload = validateContactPayload;
module.exports.contactAdminEmail = contactAdminEmail;
module.exports.contactVisitorEmail = contactVisitorEmail;
