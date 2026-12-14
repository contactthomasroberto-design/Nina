import { unlockedFacts } from './daily.js';
import { NTFY_SERVER, NTFY_TOPIC, SITE_URL } from './config.js';

const CATEGORIES = {
  histoire: 'Histoire',
  culture: 'Culture',
  technique: 'Technique',
  astuce: 'Astuce de pro',
  conseil: 'Conseil',
  citation: 'Paroles de designers',
  actualite: 'Agenda & tendances',
};
const FILTERS = [
  ['all', 'Tout'],
  ['histoire', 'Histoire'],
  ['culture', 'Culture'],
  ['technique', 'Technique'],
  ['astuce', 'Astuces'],
  ['conseil', 'Conseils'],
  ['citation', 'Citations'],
  ['actualite', 'Agenda'],
  ['fav', '♥ Favoris'],
];

const $ = (id) => document.getElementById(id);
const state = { unlocked: [], byId: new Map(), tomorrow: null, today: null, total: 0, filter: 'all', list: [], current: null, view: 'facts', news: null };
const favs = new Set(JSON.parse(localStorage.getItem('nina-favs') || '[]'));
const saveFavs = () => localStorage.setItem('nina-favs', JSON.stringify([...favs]));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const color = (cat) => `var(--c-${cat})`;
const safeUrl = (u) => (/^https:\/\//.test(u || '') ? u : null);

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Données ---------- */
async function load() {
  const res = await fetch('data/facts.json');
  const facts = await res.json();
  const { list, tomorrow, total, order } = unlockedFacts(facts);
  state.unlocked = list; // aujourd'hui d'abord, puis les jours précédents
  state.today = list[0].id;
  state.tomorrow = tomorrow;
  state.total = total;
  state.byId = new Map(facts.map((f) => [f.id, f]));
  state.number = new Map(order.map((f, i) => [f.id, i + 1]));
}

/* ---------- Paquet de cartes ---------- */
function renderChips() {
  $('chips').innerHTML = FILTERS.map(
    ([key, label]) => `<button class="chip" data-f="${key}" aria-pressed="${state.filter === key}">${label}</button>`
  ).join('');
}

function computeList() {
  const f = state.filter;
  state.list = state.unlocked.filter((x) => (f === 'all' ? true : f === 'fav' ? favs.has(x.id) : x.category === f));
}

function cardHTML(f) {
  const isToday = f.id === state.today;
  const cit = f.category === 'citation';
  return `
    <button class="card ${cit ? 'is-citation' : ''} ${f.image ? 'has-img' : ''}" data-id="${f.id}" style="--c:${cit ? '#e2b48f' : color(f.category)}">
      ${f.image ? `<div class="card-img"><img src="${esc(f.image.src)}" alt="" loading="lazy" decoding="async"></div>` : ''}
      <div class="card-in">
        <div class="card-top">
          <span class="card-cat">${CATEGORIES[f.category]}</span>
          <span class="card-num">${isToday ? '<span class="card-today">Aujourd’hui</span>' : `N° ${state.number.get(f.id)}`}</span>
        </div>
        <h3>${esc(f.title)}</h3>
        <p>${esc(f.teaser)}</p>
        <span class="card-more">Lire la suite →</span>
      </div>
      ${favs.has(f.id) ? '<span class="card-fav" aria-label="Favori">♥</span>' : ''}
    </button>`;
}

function lockedHTML() {
  const t = state.tomorrow;
  return `
    <div class="card is-locked" style="--c:${color(t.category)}" aria-label="Fait de demain, encore caché">
      <div class="card-in">
        <div class="card-top"><span class="card-cat">Demain</span><span class="card-num">🔒</span></div>
        <h3>Un fait ${CATEGORIES[t.category].toLowerCase()} t’attend demain matin</h3>
        <p>Il se débloque avec la notification de demain. ${state.unlocked.length} faits débloqués sur ${state.total}.</p>
      </div>
    </div>`;
}

function renderDeck() {
  computeList();
  const deck = $('deck');
  if (!state.list.length) {
    deck.innerHTML = `<div class="empty">${state.filter === 'fav' ? 'Pas encore de favoris.<br>Touche ♥ dans un fait pour le garder ici.' : 'Pas encore de fait débloqué dans cette catégorie.<br>Reviens demain !'}</div>`;
  } else {
    const cards = state.list.map(cardHTML);
    if (state.filter === 'all' && state.unlocked.length < state.total) cards.splice(1, 0, lockedHTML());
    deck.innerHTML = cards.join('');
  }
  deck.scrollLeft = 0;
  updateCounter();
}

function cardWidth() {
  const c = $('deck').querySelector('.card');
  return c ? c.getBoundingClientRect().width + 14 : 1;
}
function deckSize() {
  return $('deck').querySelectorAll('.card').length;
}
function currentIndex() {
  return Math.round($('deck').scrollLeft / cardWidth());
}
function updateCounter() {
  const n = deckSize();
  $('counter').textContent = n ? `${Math.min(currentIndex() + 1, n)} / ${n}` : '';
}
function scrollToIndex(i, smooth = true) {
  $('deck').scrollTo({ left: i * cardWidth(), behavior: smooth ? 'smooth' : 'auto' });
}

/* ---------- Détail ---------- */
function openFact(id, { push = true } = {}) {
  const f = state.byId.get(id);
  if (!f) return;
  state.current = f;
  const sheet = $('sheet');
  sheet.style.setProperty('--c', f.category === 'citation' ? 'var(--c-histoire)' : color(f.category));

  const fig = $('d-figure');
  if (f.image) {
    $('d-img').src = f.image.src;
    const src = safeUrl(f.image.source);
    $('d-credit').innerHTML = `Photo : ${esc(f.image.credit)} · ${esc(f.image.license)}${src ? ` · <a href="${esc(src)}" target="_blank" rel="noopener">source</a>` : ''}`;
    fig.hidden = false;
  } else {
    fig.hidden = true;
    $('d-img').removeAttribute('src');
  }

  $('d-cat').textContent = `${CATEGORIES[f.category]} · N° ${state.number.get(f.id)}`;
  $('d-title').textContent = f.title;
  $('d-author').textContent = f.author || '';
  $('d-author').hidden = !f.author;
  $('d-teaser').textContent = f.teaser;
  $('d-text').innerHTML = f.body.split('\n\n').map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  $('d-take-text').textContent = f.takeaway || '';
  $('d-take').hidden = !f.takeaway;

  const links = (f.links || []).filter((l) => safeUrl(l.url));
  $('d-links').hidden = !links.length;
  $('d-links-list').innerHTML = links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a></li>`).join('');

  $('fav-btn').setAttribute('aria-pressed', favs.has(f.id));
  sheet.hidden = false;
  sheet.scrollTop = 0;
  document.body.classList.add('locked');
  if (push && location.hash !== `#/fait/${f.id}`) history.pushState(null, '', `#/fait/${f.id}`);
  document.title = `${f.title} · Nina`;
}

function closeFact({ push = true } = {}) {
  const sheet = $('sheet');
  if (sheet.hidden) return;
  sheet.hidden = true;
  document.body.classList.remove('locked');
  document.title = 'Nina · Carnet de design';
  const card = $('deck').querySelector(`[data-id="${state.current?.id}"]`);
  if (card) scrollToIndex([...$('deck').children].indexOf(card), false);
  if (push) history.pushState(null, '', location.pathname + location.search);
}

function stepFact(dir) {
  const list = state.list.some((x) => x.id === state.current?.id) ? state.list : state.unlocked;
  const i = Math.max(0, list.findIndex((x) => x.id === state.current.id));
  const next = list[(i + dir + list.length) % list.length];
  openFact(next.id, { push: false });
  history.replaceState(null, '', `#/fait/${next.id}`);
}

/* ---------- Actus ---------- */
const fmtDate = (iso) => (iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date(iso)) : '');

async function renderNews() {
  const box = $('news');
  if (!state.news) {
    box.innerHTML = '<p class="empty">Chargement des actus…</p>';
    try {
      const res = await fetch('data/news.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error();
      state.news = await res.json();
    } catch {
      box.innerHTML = '<p class="empty">Les actus ne sont pas disponibles pour le moment.<br>Réessaie plus tard.</p>';
      return;
    }
  }
  const { items, updated } = state.news;
  box.innerHTML =
    `<p class="news-meta">Sélection mise à jour le ${fmtDate(updated)} · articles en ${[...new Set(items.map((x) => (x.lang === 'fr' ? 'français' : 'anglais')))].join(' et ')}</p>` +
    items.map((n) => {
      const link = safeUrl(n.link);
      if (!link) return '';
      const img = safeUrl(n.image);
      return `
      <a class="news-item" href="${esc(link)}" target="_blank" rel="noopener">
        ${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
        <div>
          <span class="news-src">${esc(n.source)}${n.lang === 'en' ? ' · EN' : ''} · ${fmtDate(n.date)}</span>
          <h3>${esc(n.title)}</h3>
          ${n.summary ? `<p>${esc(n.summary)}</p>` : ''}
        </div>
      </a>`;
    }).join('');
}

function setView(view) {
  state.view = view;
  document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.view === view));
  $('facts-view').hidden = view !== 'facts';
  $('news-view').hidden = view !== 'news';
  if (view === 'news') renderNews();
}

/* ---------- Notifications ---------- */
function openNotif() {
  $('topic-name').textContent = NTFY_TOPIC;
  $('notif').hidden = false;
  document.body.classList.add('locked');
}
function closeNotif() {
  $('notif').hidden = true;
  document.body.classList.remove('locked');
}
async function sendTest() {
  const f = state.byId.get(state.today);
  $('test-status').textContent = 'Envoi…';
  try {
    const res = await fetch(NTFY_SERVER, {
      method: 'POST',
      body: JSON.stringify({
        topic: NTFY_TOPIC,
        title: `✨ Test · ${f.title}`,
        message: f.teaser,
        click: `${SITE_URL}#/fait/${f.id}`,
        tags: ['house'],
      }),
    });
    if (!res.ok) throw new Error(res.status);
    $('test-status').textContent = 'Envoyée ! Elle devrait arriver dans quelques secondes.';
  } catch {
    $('test-status').textContent = "Échec de l'envoi. Vérifie ta connexion et réessaie.";
  }
}

/* ---------- Routage ---------- */
function route() {
  const m = location.hash.match(/^#\/fait\/([\w-]+)/);
  if (m) openFact(m[1], { push: false });
  else closeFact({ push: false });
}

/* ---------- Démarrage ---------- */
function bind() {
  $('tabs').addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (t) setView(t.dataset.view);
  });
  $('chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.filter = b.dataset.f;
    renderChips();
    renderDeck();
  });
  $('deck').addEventListener('click', (e) => {
    const c = e.target.closest('.card[data-id]');
    if (c) openFact(c.dataset.id);
  });
  let raf;
  $('deck').addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(updateCounter);
  });
  $('prev').addEventListener('click', () => scrollToIndex(Math.max(0, currentIndex() - 1)));
  $('next').addEventListener('click', () => scrollToIndex(Math.min(deckSize() - 1, currentIndex() + 1)));

  $('close-sheet').addEventListener('click', () => closeFact());
  $('d-prev').addEventListener('click', () => stepFact(-1));
  $('d-next').addEventListener('click', () => stepFact(1));
  $('fav-btn').addEventListener('click', () => {
    const id = state.current.id;
    favs.has(id) ? favs.delete(id) : favs.add(id);
    saveFavs();
    $('fav-btn').setAttribute('aria-pressed', favs.has(id));
    toast(favs.has(id) ? 'Ajouté aux favoris ♥' : 'Retiré des favoris');
    renderDeck();
  });
  $('share-btn').addEventListener('click', async () => {
    const f = state.current;
    const url = `${SITE_URL}#/fait/${f.id}`;
    try {
      if (navigator.share) await navigator.share({ title: f.title, text: f.teaser, url });
      else { await navigator.clipboard.writeText(url); toast('Lien copié'); }
    } catch { /* partage annulé */ }
  });

  // Glisser à gauche / droite dans le détail pour changer de fait.
  let sx = 0, sy = 0;
  $('sheet-body').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $('sheet-body').addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) stepFact(dx < 0 ? 1 : -1);
  });

  $('open-notif').addEventListener('click', openNotif);
  $('close-notif').addEventListener('click', closeNotif);
  $('copy-topic').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(NTFY_TOPIC); toast('Nom du sujet copié'); }
    catch { toast(NTFY_TOPIC); }
  });
  $('test-notif').addEventListener('click', sendTest);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeNotif(); closeFact(); }
    if (!$('sheet').hidden && e.key === 'ArrowRight') stepFact(1);
    if (!$('sheet').hidden && e.key === 'ArrowLeft') stepFact(-1);
  });
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);
}

async function init() {
  const label = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date());
  $('today-label').textContent = label;
  await load();
  renderChips();
  renderDeck();
  bind();
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

init();
