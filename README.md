<div align="center">

# ABDINASIR ISMAIL

### Full-Stack Software & Cybersecurity Engineer

Secure software development, authorized security testing, and resilient infrastructure — presented through a fast, accessible, single-page portfolio.

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=111)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![Lighthouse](https://img.shields.io/badge/Lighthouse-100%25-22c55e)](reports/lighthouse.json)

</div>

---

## Overview

This repository contains the production source for a static one-page portfolio. It uses plain HTML5, CSS3, and vanilla JavaScript — no frontend framework, no backend, and no runtime dependencies.

The design follows a dark cybersecurity visual system with a green accent, self-hosted fonts, scroll-driven motion, accessible navigation, and security-focused content taken from the CV.

## Highlights

- **Semantic, responsive layout** — tested at 360px, 768px, 1024px, and 1440px with no horizontal overflow.
- **Motion with restraint** — preloader, staggered reveals, counters, language meters, timeline draw, floating security icons, and reduced-motion support.
- **Accessibility** — skip link, keyboard navigation, visible focus states, ARIA labels, semantic landmarks, and WCAG-conscious contrast.
- **Security headers** — CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame protection, and COOP via `vercel.json`.
- **GitHub-backed portfolio** — the Projects section reads public repository metadata from the GitHub REST API with a saved fallback, caching, and rate-limit handling.
- **Performance budget** — self-hosted WOFF2 fonts, optimized WebP/JPEG assets, lazy-loaded project media, and Lighthouse 100 across all categories in the latest run.

## Sections

| Section | Content |
| --- | --- |
| Header | Sticky translucent navigation, active-section highlighting, mobile drawer, and "Let's Talk" CTA. |
| Hero | Three-line title, secure-software positioning, CV download, and floating security icons. |
| About | Supplied portrait on a glowing base, feature cards, and a collapsible long biography. |
| Counters | Professional roles, university degrees, languages, and core skill domains. |
| Services | Six service cards arranged around a central portrait with staggered hover glow. |
| Why Choose Me | Security-built-in narrative with an original animated SVG shield. |
| Experience | Animated vertical timeline across Softlink Solution, IBS Bank, government contract work, and volunteer training. |
| Skills | Seven core skill-domain cards. |
| Portfolio | Four public repositories with language filters, hover overlays, and live metadata. |
| Education | Master's and Bachelor's degree cards with coursework. |
| Languages | Animated circular meters for Somali, English, Arabic, and Bengali. |
| Contact | Validated form with service/project dropdowns; emails via `/api/contact` (Resend). On mobile it opens as a centred modal card. |

## Portfolio data

The Projects section uses only these public repositories:

- `nazirfx1/HazarusGPT` — noted on the card as **Built on Open WebUI**.
- `nazirfx1/HAZARUS` — modular cybersecurity assessment framework.
- `nazirfx1/AXI` — noted on the card as a community continuation of `Autumn-27/AXI`.
- `nazirfx1/Hargeisa-HR-Solution` — bilingual corporate website and PWA.

At runtime the page:

1. Loads the static fallback from `assets/data/projects.json`.
2. Checks `https://api.github.com/rate_limit` before calling repository endpoints.
3. Fetches `/repos/nazirfx1/{repo}` for live name, description, language, topics, stars, update time, link, and homepage.
4. Caches successful responses in `localStorage` for six hours.
5. Falls back to saved data when GitHub is unavailable, rate-limited, or returns unusable fields.

The CSP allows only the required GitHub hosts: `connect-src` includes `https://api.github.com`, and `img-src` includes `https://raw.githubusercontent.com`. No token or secret is used.

## Project structure

```text
index.html
css/styles.css
js/main.js
assets/
  cv/cv.pdf
  data/projects.json
  fonts/*.woff2
  icons/*
  img/*
  img/projects/*
  src/*                 # ignored source assets used by the optimization script
scripts/
  chrome-path.js
  server-utils.js
  optimize-assets.js
  capture-screenshots.js
  record-animation.js
  run-lighthouse.js
  check-revision.js
reports/                # ignored verification output
vercel.json
.vercelignore
```

`assets/src/` and `reports/` are ignored by Git and excluded from Vercel uploads by `.vercelignore`.

## Local development

```bash
npm install
npm run assets
npm run dev
```

Open the URL printed by `serve` (usually `http://localhost:3000`).

## Verification commands

```bash
npm run assets        # regenerate optimized images from assets/src
npm run screenshots   # capture desktop/tablet/mobile screenshots
npm run record        # record a short animation video
npm run lighthouse    # run Lighthouse against the local server
npm run test:layout   # check hero line count, icon color, and cache headers
```

Verification output is written to `reports/`, which is ignored by Git.

## Contact form

The "Write a message" form collects name, company (optional), title, email, phone (with country code), service and related project (optional dropdowns built from the site's Services cards and Projects data), plus a required message (max 1000 characters). On mobile it opens in a centred modal card; on desktop it stays inline. Shared field/dropdown behaviour lives in `js/formkit.js` and submission in `js/contact-request.js`.

Submitting posts JSON to `api/contact.js`, a Vercel serverless function that validates every field server-side (including that the service and project exist in the allowlists), checks the honeypot and Turnstile token, rate-limits per IP and per recipient email, then sends two branded Resend emails:

- **Admin** (`info@softlinksolution.org`): all fields, timestamp and the message text; reply-to is the visitor's email. The request only counts as successful once Resend accepts this email.
- **Visitor**: a confirmation with the selected service/project summary and Abdinasir's contact details — the message text is never echoed back; reply-to is `info@softlinksolution.org`. If this email fails the visitor still sees success and the failure is logged.

Sender is `Abdinasir Ismail <contact@nazirfx1.com>`; `nazirfx1.com` must be a verified Resend domain. Uses the same `RESEND_API_KEY` / `TURNSTILE_SECRET_KEY` env vars as the CV form. The Turnstile site key can be set via `window.CONTACT_TURNSTILE_SITE_KEY` (or reuse `window.CV_TURNSTILE_SITE_KEY`) before `js/contact-request.js` loads. Rate limits are per instance — see the CV section note.

Run the API tests with `npm run test:contact-api` and the UI checks with `node scripts/test-contact-modal.js`.

## CV request form

Every "Download CV" button opens a modal that collects the visitor's details and emails the CV via Resend. The CV file lives in `private/cv.pdf`, which is bundled into the `api/request-cv.js` serverless function (`includeFiles` in `vercel.json`) and is not publicly reachable — `/private/*` redirects to `/`.

Required environment variables (Vercel → Project → Settings → Environment Variables, or `.env` locally):

- `RESEND_API_KEY` — Resend API key (server only).
- `TURNSTILE_SECRET_KEY` — Cloudflare Turnstile secret (server only). When unset, verification is skipped (local dev).

The Turnstile **site key** is public by design: set `window.CV_TURNSTILE_SITE_KEY` before `js/cv-request.js` loads, or edit the `TURNSTILE_SITE_KEY` constant in that file. When empty, no widget renders and the server skips verification.

Rate limits are per serverless instance (5 requests/hour per IP, 3/hour per recipient email) plus a honeypot field — enough for this traffic level; move to Upstash/Redis if it grows.

Run the API tests with `npm run test:cv-api`.

## Deployment

The repository is static and can be imported directly into Vercel with no build step. `vercel.json` supplies security headers and cache revalidation for CSS/JS; `.vercelignore` keeps local-only originals and reports out of the deployment.

## Contact

- Phone: +252 63 4052826
- Email: nazirfxone@gmail.com
- Location: Hargeisa, Somalia
- Website: <https://www.nazirfx1.com/>
