// Récupère les dernières actus déco / architecture intérieure depuis des flux RSS
// et écrit data/news.json. Lancé chaque jour par GitHub Actions avant la publication.
import { writeFile } from 'node:fs/promises';

const FEEDS = [
  { source: 'Milk Decoration', url: 'https://www.milkdecoration.com/feed/', lang: 'fr' },
  { source: 'Journal du Design', url: 'https://www.journal-du-design.fr/feed/', lang: 'fr' },
  { source: 'Dezeen', url: 'https://www.dezeen.com/interiors/feed/', lang: 'en' },
  { source: 'Yellowtrace', url: 'https://www.yellowtrace.com.au/feed/', lang: 'en' },
  { source: 'The Spaces', url: 'https://thespaces.com/feed/', lang: 'en' },
  { source: 'Remodelista', url: 'https://www.remodelista.com/feed/', lang: 'en' },
  { source: 'ArchDaily', url: 'https://feeds.feedburner.com/Archdaily', lang: 'en', onlyCategory: /interior/i },
];
const PER_FEED = 12;
const MAX_AGE_DAYS = 21;

const decode = (s = '') =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&#8217;/g, '’')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, ' ').trim();
const tag = (xml, name) => (xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')) || [])[1] || '';
const attr = (xml, name, a) => (xml.match(new RegExp(`<${name}[^>]*\\s${a}="([^"]+)"`, 'i')) || [])[1] || '';

function clip(s, n = 220) {
  if (s.length <= n) return s;
  return s.slice(0, s.lastIndexOf(' ', n)) + '…';
}

async function readFeed(feed) {
  const res = await fetch(feed.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NinaDesignNews/1.0)' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${feed.source}: HTTP ${res.status}`);
  const xml = await res.text();
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) || [];
  const out = [];
  for (const it of items) {
    const categories = [...it.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((m) => decode(m[1]));
    if (feed.onlyCategory && !categories.some((c) => feed.onlyCategory.test(c))) continue;
    const link = decode(tag(it, 'link'));
    const title = decode(tag(it, 'title'));
    if (!link || !title) continue;
    const date = new Date(decode(tag(it, 'pubDate')));
    let image = attr(it, 'media:thumbnail', 'url') || attr(it, 'media:content', 'url') || attr(it, 'enclosure', 'url');
    if (!image) image = (it.match(/<img[^>]+src="(https:[^"]+)"/) || [])[1] || '';
    out.push({
      title,
      link,
      source: feed.source,
      lang: feed.lang,
      date: isNaN(date) ? null : date.toISOString(),
      image: image.replace(/&amp;/g, '&') || null,
      summary: clip(decode(tag(it, 'description'))),
    });
    if (out.length >= PER_FEED) break;
  }
  return out;
}

const results = await Promise.allSettled(FEEDS.map(readFeed));
let items = [];
results.forEach((r, i) => {
  if (r.status === 'fulfilled') { items.push(...r.value); console.log(`${FEEDS[i].source}: ${r.value.length} articles`); }
  else console.warn(`⚠️ ${r.reason.message}`);
});
const minDate = Date.now() - MAX_AGE_DAYS * 86400000;
items = items
  .filter((x) => !x.date || Date.parse(x.date) >= minDate)
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

if (!items.length) {
  console.error('Aucune actu récupérée : on garde le fichier existant.');
  process.exit(0);
}
await writeFile(new URL('../data/news.json', import.meta.url), JSON.stringify({ updated: new Date().toISOString(), items }, null, 1));
console.log(`news.json : ${items.length} articles`);
