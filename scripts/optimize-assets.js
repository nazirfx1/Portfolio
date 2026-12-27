const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const src = path.join(root, 'assets', 'src');
const img = path.join(root, 'assets', 'img');

async function main() {
  const profile = path.join(src, 'profile.png');

  await sharp(profile)
    .resize({ width: 640, withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(path.join(img, 'profile-640.webp'));

  await sharp(profile)
    .resize({ width: 1024, withoutEnlargement: true })
    .webp({ quality: 84, alphaQuality: 92, effort: 6 })
    .toFile(path.join(img, 'profile-1024.webp'));

  const aboutSection = path.join(src, 'about-section.png');
  if (fs.existsSync(aboutSection)) {
    await sharp(aboutSection)
      .resize({ width: 900, withoutEnlargement: true })
      .webp({ quality: 88, alphaQuality: 92, effort: 6 })
      .toFile(path.join(img, 'about-portrait.webp'));
  }

  const ogSvg = Buffer.from(`
    <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
      <rect width="1200" height="630" fill="#121826"/>
      <g stroke="#22c55e" stroke-opacity="0.16" stroke-width="1">
        ${Array.from({ length: 13 }, (_, i) => `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="630"/>`).join('')}
        ${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${i * 90}" x2="1200" y2="${i * 90}"/>`).join('')}
      </g>
      <rect x="72" y="72" width="8" height="486" fill="#22c55e"/>
      <text x="116" y="178" fill="#ffffff" font-family="Arial, sans-serif" font-size="58" font-weight="700">ABDINASIR ISMAIL</text>
      <text x="116" y="252" fill="#22c55e" font-family="Arial, sans-serif" font-size="34" font-weight="700">FULL-STACK SOFTWARE &amp; CYBERSECURITY ENGINEER</text>
      <text x="116" y="326" fill="#a8b3c2" font-family="Arial, sans-serif" font-size="24">Secure software, practical security, resilient infrastructure.</text>
      <g fill="none" stroke="#22c55e" stroke-width="3" opacity="0.9">
        <path d="M920 110l70 40v82c0 72-58 124-70 132-12-8-70-60-70-132v-82l70-40z"/>
        <path d="M920 190l28 16v42c0 42-35 73-28 79 7-6 28-37 28-79v-42l-28-16z" fill="#22c55e" opacity="0.16"/>
      </g>
      <text x="920" y="560" fill="#a8b3c2" font-family="Arial, sans-serif" font-size="20" text-anchor="middle">Hargeisa, Somalia</text>
    </svg>
  `);

  await sharp(ogSvg)
    .composite([{
      input: await sharp(profile)
        .resize({ width: 360, withoutEnlargement: true })
        .png()
        .toBuffer(),
      left: 735,
      top: 135,
    }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path.join(img, 'og.jpg'));

  const srcProjects = path.join(src, 'projects');
  const imgProjects = path.join(img, 'projects');
  fs.mkdirSync(imgProjects, { recursive: true });

  if (fs.existsSync(srcProjects)) {
    for (const file of fs.readdirSync(srcProjects)) {
      if (!/\.(png|jpe?g|webp)$/i.test(file)) {
        continue;
      }
      const name = path.parse(file).name;
      await sharp(path.join(srcProjects, file))
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 84, effort: 6 })
        .toFile(path.join(imgProjects, `${name}.webp`));
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
