// Envoie le fait du jour sur le téléphone de Nina via ntfy.
// Lancé chaque matin par GitHub Actions (.github/workflows/daily-notification.yml).
import { readFile } from 'node:fs/promises';
import { factOfTheDay } from '../daily.js';
import { NTFY_SERVER, NTFY_TOPIC, SITE_URL } from '../config.js';

const facts = JSON.parse(await readFile(new URL('../data/facts.json', import.meta.url), 'utf8'));
const { fact } = factOfTheDay(facts);
const topic = process.env.NTFY_TOPIC || NTFY_TOPIC;

const EMOJI = { histoire: '🏛️', culture: '🎨', technique: '📐', astuce: '💡', conseil: '🪴', citation: '💬', actualite: '🗓️' };

const payload = {
  topic,
  title: `${EMOJI[fact.category] || '✨'} ${fact.title}`,
  message: fact.teaser,
  click: `${SITE_URL}#/fait/${fact.id}`,
  actions: [{ action: 'view', label: 'Lire la suite', url: `${SITE_URL}#/fait/${fact.id}` }],
};

if (process.argv.includes('--dry-run')) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

const res = await fetch(NTFY_SERVER, { method: 'POST', body: JSON.stringify(payload) });
if (!res.ok) {
  console.error(`Échec ntfy : ${res.status} ${await res.text()}`);
  process.exit(1);
}
console.log(`Envoyé : ${fact.id}`);
