# Abdinasir Ismail Portfolio

A fast, accessible, single-page portfolio built with plain HTML5, CSS3, and vanilla JavaScript. It is deployable on Vercel with no configuration.

## Local development

```bash
npm install
npm run assets
npm run dev
```

Open the URL printed by `serve` (usually `http://localhost:3000`).

## Project structure

```text
index.html
css/styles.css
js/main.js
assets/
  cv/cv.pdf
  fonts/*.woff2
  icons/*
  img/*
  src/*        # ignored source assets used by the optimization script
scripts/
  optimize-assets.js
vercel.json
```

`assets/src/` is intentionally ignored by Git. It contains the original profile/reference images used to generate the optimized WebP/JPEG assets in `assets/img/`.

## Contact form

The contact form validates locally. Until a Formspree endpoint is configured, submitting the form opens a prefilled `mailto:` message to `nazirfxone@gmail.com`.

To enable Formspree:

1. Create a form at <https://formspree.io>.
2. Open `js/main.js`.
3. Replace the empty `FORMSPREE_ENDPOINT` value with your endpoint, for example:

```js
const FORMSPREE_ENDPOINT = 'https://formspree.io/f/YOUR_FORM_ID';
```

## Verification commands

```bash
npm run assets      # regenerate optimized images
npm run screenshots # desktop/mobile screenshots and animation stills
npm run record      # record a short animation video
npm run lighthouse  # run Lighthouse against the local server
```

Screenshots, recordings, and Lighthouse reports are written to `reports/`, which is ignored by Git.

## Deployment

The repository is static and can be imported directly into Vercel. `vercel.json` supplies security headers; no build step is required.
