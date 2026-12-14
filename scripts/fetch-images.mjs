// Ajoute à chaque fait une image libre de droits venant de Wikimedia Commons,
// avec son crédit et sa licence, plus un lien « Pour aller plus loin » vers Wikipédia.
// Lancé par GitHub Actions (l'API Wikimedia limite certains serveurs partagés).
// Usage : node scripts/fetch-images.mjs [--force] [--only=id1,id2]
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const FACTS = new URL('../data/facts.json', import.meta.url);
const IMG_DIR = new URL('../images/', import.meta.url);
const UA = 'NinaDesignFacts/1.0 (static educational app; https://github.com/contactthomasroberto-design/Nina)';
const WIDTH = 900;
const force = process.argv.includes('--force');
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, asJson = true, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } });
    if (res.status === 429 || res.status >= 500) {
      const wait = (+res.headers.get('retry-after') || 5 * (i + 1)) * 1000;
      console.warn(`  ${res.status}, nouvelle tentative dans ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    return asJson ? res.json() : Buffer.from(await res.arrayBuffer());
  }
  throw new Error(`Abandon après ${tries} essais : ${url}`);
}
const strip = (s = '') => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();

// Trouve l'article Wikipédia (anglais puis français), son image principale libre et son équivalent français.
// « wiki » peut être un titre ou une liste de titres essayés dans l'ordre.
async function lookup(titles) {
  for (const title of [].concat(titles)) {
    const page = await lookupOne(title);
    if (page) return page;
  }
  return null;
}

async function lookupOne(title) {
  for (const lang of ['en', 'fr']) {
    const q = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    Object.entries({ action: 'query', format: 'json', formatversion: '2', redirects: '1', titles: title, prop: 'pageimages|langlinks|info', piprop: 'name', pilicense: 'free', lllang: lang === 'en' ? 'fr' : 'en', inprop: 'url' })
      .forEach(([k, v]) => q.searchParams.set(k, v));
    const data = await get(q);
    await sleep(700);
    const page = data.query?.pages?.[0];
    if (!page || page.missing) continue;
    const fr = lang === 'fr' ? page.fullurl : page.langlinks?.[0] ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(page.langlinks[0].title.replace(/ /g, '_'))}` : null;
    return { lang, url: page.fullurl, frUrl: fr, file: page.pageimage || null };
  }
  return null;
}

// « No machine-readable author provided. X assumed (…) » → « X »
const cleanCredit = (c) => (c.match(/^No machine-readable author provided\.\s*(.+?) assumed/)?.[1] || c).replace('~commonswiki', '').trim().slice(0, 120);

async function commonsInfo(file) {
  const q = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', formatversion: '2', titles: `File:${file}`, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: String(WIDTH) })
    .forEach(([k, v]) => q.searchParams.set(k, v));
  const data = await get(q);
  await sleep(700);
  const page = data.query?.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!info || page.missing) return null; // image locale (non libre) ou introuvable sur Commons
  const m = info.extmetadata || {};
  const license = strip(m.LicenseShortName?.value);
  if (/fair use|non-free/i.test(license)) return null;
  return {
    thumb: info.thumburl || info.url,
    credit: cleanCredit(strip(m.Artist?.value)) || 'Wikimedia Commons',
    license,
    source: info.descriptionurl,
  };
}

const facts = JSON.parse(await readFile(FACTS, 'utf8'));
await mkdir(IMG_DIR, { recursive: true });
let added = 0, missing = [];
for (const f of facts) {
  if (only.length && !only.includes(f.id)) continue;
  if (!f.wiki) continue;
  // image === null : pas d'image libre ou image écartée à la relecture (relancer avec --force pour réessayer)
  if (f.image !== undefined && f.links && !force) continue;
  try {
    console.log(`→ ${f.id} (${f.wiki})`);
    const page = await lookup(f.wiki);
    if (!page) { missing.push(f.id); continue; }
    f.links = [{ label: 'Wikipédia', url: page.frUrl || page.url }];
    if (page.file && (!f.image || force)) {
      const img = await commonsInfo(page.file);
      if (img) {
        const ext = (img.thumb.match(/\.(jpe?g|png|webp|gif)(?:$|\?)/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');
        const name = `${f.id}.${ext}`;
        await writeFile(new URL(name, IMG_DIR), await get(img.thumb, false));
        await sleep(700);
        f.image = { src: `images/${name}`, credit: img.credit, license: img.license, source: img.source };
        added++;
      }
    }
    if (!f.image) { f.image = null; missing.push(f.id); }
  } catch (e) {
    console.warn(`  ⚠️ ${e.message}`);
    missing.push(f.id);
  }
}
await writeFile(FACTS, JSON.stringify(facts, null, 1) + '\n');
console.log(`\nImages ajoutées : ${added}. Sans image : ${missing.length}${missing.length ? ' (' + missing.join(', ') + ')' : ''}`);
