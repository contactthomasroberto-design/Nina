// Logique partagée entre l'app (navigateur) et le script de notification (Node).
// Le « fait du jour » est le même partout : ordre mélangé de façon déterministe,
// puis un fait par jour (fuseau Europe/Paris).

// Les faits se débloquent un par un, un par jour, depuis cette date.
export const START_DATE = '2026-11-30';
export const TIME_ZONE = 'Europe/Paris';

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ordre stable : mélange de Fisher-Yates avec une graine fixe.
export function dailyOrder(facts) {
  const ids = facts.map((f) => f.id).sort();
  const rand = mulberry32(1987);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const byId = new Map(facts.map((f) => [f.id, f]));
  return ids.map((id) => byId.get(id));
}

// Date du jour (AAAA-MM-JJ) dans le fuseau de Paris.
export function parisDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function dayIndex(now = new Date()) {
  const a = Date.UTC(...START_DATE.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
  const [y, m, d] = parisDate(now).split('-').map(Number);
  const b = Date.UTC(y, m - 1, d);
  return Math.round((b - a) / 86400000);
}

export function factOfTheDay(facts, now = new Date()) {
  const order = dailyOrder(facts);
  const n = ((dayIndex(now) % order.length) + order.length) % order.length;
  return { fact: order[n], position: n, order };
}

// Faits déjà débloqués, du plus récent (aujourd'hui) au plus ancien,
// et le fait de demain (encore caché).
export function unlockedFacts(facts, now = new Date()) {
  const order = dailyOrder(facts);
  const n = order.length;
  const day = dayIndex(now);
  const count = Math.min(Math.max(day + 1, 1), n);
  const list = [];
  for (let k = 0; k < count; k++) list.push(order[(((day - k) % n) + n) % n]);
  return { list, tomorrow: order[(((day + 1) % n) + n) % n], total: n, order };
}
