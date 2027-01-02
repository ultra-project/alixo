/* ============================================================
   Alixo Admin — version téléphone (≤ 760 px) : ce que la feuille mobile.css ne peut pas faire seule.
   Ne dépend que de la page : admin.js garde la main sur les données et les écrans, ce fichier observe et clique.
   1. éléments propres au téléphone (logo, retour, compte connecté, apparence, voile) ;
   2. hauteur réellement visible quand le clavier est ouvert (--vvh, --vvt, body.m-kbd) ;
   3. bouton et geste « retour » : un niveau d'historique par écran ou feuille ouvert ;
   4. poignée des feuilles, page figée derrière, couleur de la barre d'état ;
   5. textes : insécables, compteurs en clair, libellés des dépôts ;
   6. iPhone installé : e-mail d'abord, aide si la fenêtre de Google ne répond pas.
   Au-dessus de 760 px, rien n'est ajouté et rien n'agit.
   ============================================================ */
'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const body = document.body, root = document.documentElement;
  const phone = matchMedia('(max-width: 760px)'), dark = matchMedia('(prefers-color-scheme: dark)');
  const modal = $('#modal'), card = $('#modal-card'), umenu = $('#umenu'), gsearch = $('#gsearch'), me = $('#me'), side = $('#side');
  const TABS = ['dash', 'users', 'msg', 'ann'];
  const view = () => { const v = $('.view:not([hidden])'); return v ? v.id.slice(2) : 'dash'; };
  const shellOn = () => !$('#shell').hidden;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.appendChild(u); return s; };

  /* ---------------- 1. éléments ajoutés ---------------- */
  let added = [], account = null, themeVal = null;
  function build() {
    if (added.length) return;
    const put = (node, where, pos) => { where.insertAdjacentElement(pos, node); added.push(node); return node; };
    /* barre du haut : logo (onglets) ou retour (écrans ouverts depuis « Plus ») */
    const brand = el('span', 'm-brand'), logo = el('img'); logo.src = 'icons/icon-192.png'; logo.alt = ''; logo.width = logo.height = 32;
    const name = el('span', 'm-brand-t', 'Alixo '); name.appendChild(el('b', '', 'Admin')); brand.append(logo, name);
    put(brand, $('#top'), 'afterbegin');
    const back = el('button', 'm-back'); back.type = 'button'; back.setAttribute('aria-label', 'Retour'); back.addEventListener('click', goUp);
    put(back, $('#top'), 'afterbegin');
    /* écran « Plus » : titre, compte connecté, apparence, mention sous la déconnexion */
    const head = $('#side .side-head');
    account = el('div', 'm-account'); account.append(el('span', 'avatar'), el('span', 'm-who')); account.lastChild.append(el('b'), el('span'));
    put(account, head, 'afterend'); put(el('h2', 'm-h1', 'Plus'), head, 'afterend');
    const theme = el('button', 'm-row'); theme.type = 'button'; theme.append(icon('moon'), el('span', '', 'Apparence'), themeVal = el('em'));
    theme.addEventListener('click', () => $('#theme-btn').click());
    put(theme, $('#side-logout'), 'beforebegin');
    put(el('p', 'm-note', 'Alixo utilise le même compte : vous y serez aussi déconnecté dans ce navigateur.'), $('#side-logout'), 'afterend');
    /* voile du menu « ⋯ » : le toucher y meurt, il n'ouvre pas la ligne qui se trouve dessous */
    put(el('div', 'm-veil'), umenu, 'afterend');
    me.setAttribute('role', 'button'); me.tabIndex = 0; me.setAttribute('aria-label', 'Compte et réglages');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
  }
  function teardown() {
    added.forEach(n => n.remove()); added = []; account = themeVal = null;
    for (const a of ['role', 'tabindex', 'aria-label']) me.removeAttribute(a);
    for (const c of counts) if (c.e.textContent === c.out) c.e.textContent = c.raw;
    counts = []; document.querySelectorAll('.m-add').forEach(n => n.remove());
    card.removeAttribute('role'); card.removeAttribute('aria-modal');
    body.classList.remove('m-kbd', 'm-scrolled', 'm-ios'); root.classList.remove('m-lock'); delete body.dataset.mview;
    $('#main').inert = false; for (const v of ['--vvh', '--vvt']) root.style.removeProperty(v);
  }
  const openMore = () => { if (phone.matches) $('#tab-more').click(); };
  me.addEventListener('click', openMore);
  me.addEventListener('keydown', e => { if (phone.matches && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openMore(); } });

  /* ---------------- 2. clavier ---------------- */
  const vv = window.visualViewport;
  const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || (a.tagName === 'INPUT' && !/^(checkbox|radio|button)$/.test(a.type))); };
  function fit() {
    if (!phone.matches || !vv || vv.scale > 1.05) return;   // page agrandie aux doigts : la hauteur visible ne dit plus rien du clavier
    root.style.setProperty('--vvh', vv.height + 'px'); root.style.setProperty('--vvt', vv.offsetTop + 'px');
    const open = typing() && innerHeight - vv.height > 120, was = body.classList.contains('m-kbd');
    body.classList.toggle('m-kbd', open);
    if (open && !was && card.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'center' });
  }
  if (vv) for (const t of ['resize', 'scroll']) vv.addEventListener(t, fit);
  for (const t of ['focusin', 'focusout']) document.addEventListener(t, () => setTimeout(fit, 60));

  /* ---------------- 3. retour ---------------- */
  let viaMore = false;   // écran choisi dans « Plus » : le retour y repasse avant l'accueil
  const open = n => !n.hidden;
  const tab = name => $(`#tabbar [data-view="${name}"]`).click();
  /* du plus haut au plus bas : n() = nombre de niveaux ouverts, close() ferme le dernier. Les collections de la Base n'en
     sont pas : y revenir relirait Firestore, qui facture chaque lecture. */
  const LEVELS = [
    { n: () => (open(umenu) ? 1 : 0), close: () => body.click() },
    { n: () => (open(modal) ? 1 : 0), close: () => (card.querySelector('[data-close]') || modal).click() },
    { n: () => (body.classList.contains('searching') ? 1 : 0), close: () => gsearch.blur() },
    { n: () => (body.classList.contains('drawer') ? 1 : 0), close: () => $('#scrim').click() },
    { n: () => (view() === 'dash' ? 0 : viaMore ? 2 : 1), close() { const more = viaMore; tab('dash'); if (more) $('#tab-more').click(); } }
  ];
  const depth = () => LEVELS.reduce((s, l) => s + l.n(), 0);
  function closeTop() { const l = LEVELS.find(x => x.n() > 0); if (!l) return false; l.close(); return true; }

  let pushed = +(history.state && history.state.mNav) || 0;
  const touched = () => !navigator.userActivation || navigator.userActivation.isActive;
  function track() {
    if (!phone.matches || !shellOn() || !touched()) return;
    const d = depth();
    while (pushed < d) {
      try { history.pushState(Object.assign({}, history.state, { mNav: pushed + 1 }), ''); } catch { return; }
      pushed++;
    }
  }
  /* après chaque toucher réel (jamais après les clics simulés du retour) : tout de suite, puis pour ce qui s'ouvre plus tard */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#nav [data-view]');
    if (b) viaMore = !TABS.includes(b.dataset.view);
    if (e.isTrusted) for (const t of [0, 120, 500]) setTimeout(track, t);
  }, true);
  window.addEventListener('popstate', () => {
    const n = +(history.state && history.state.mNav) || 0;
    if (n >= pushed) { pushed = n; return; }   // retour en avant
    pushed = n;
    if (!phone.matches || !shellOn()) return;
    if (!closeTop()) history.back();   // niveau déjà fermé à l'écran : on continue
  });
  function goUp() { if (pushed > 0) history.back(); else closeTop(); }

  /* ---------------- 4. feuilles, état de la page ---------------- */
  /* poignée : tirer la feuille vers le bas la ferme */
  let pull = null;
  document.addEventListener('touchstart', e => {
    pull = null; if (!phone.matches || e.touches.length !== 1) return;
    const s = e.target.closest('#modal-card, #umenu'), y = e.touches[0].clientY;
    if (s && s.scrollTop === 0 && y - s.getBoundingClientRect().top < 44) pull = { s, y, d: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => { if (!pull) return; pull.d = Math.max(0, e.touches[0].clientY - pull.y); pull.s.style.transition = 'none'; pull.s.style.translate = `0 ${pull.d}px`; }, { passive: true });
  for (const k of ['touchend', 'touchcancel']) document.addEventListener(k, () => {
    if (!pull) return; const { s, d } = pull; pull = null; s.style.transition = s.style.translate = '';
    if (k === 'touchend' && d > 70) LEVELS[s === umenu ? 0 : 1].close();
  }, { passive: true });

  const themeMeta = $('meta[name="theme-color"]'), themeDesktop = themeMeta.content;
  function paint() {
    if (!phone.matches) { themeMeta.content = themeDesktop; return; }
    const band = shellOn() ? null : $('.auth:not([hidden]) .login-logo');   // connexion, refus : bandeau teinté en haut
    themeMeta.content = getComputedStyle(band || body).backgroundColor;
    if (themeVal) themeVal.textContent = (root.dataset.theme || (dark.matches ? 'dark' : 'light')) === 'dark' ? 'Sombre' : 'Clair';
  }
  function sync() {
    if (!phone.matches) return;
    const v = view(), more = body.classList.contains('drawer');
    if (TABS.includes(v)) viaMore = false;
    if (body.dataset.mview !== v) { body.dataset.mview = v; tidy($('#v-' + v)); }
    body.classList.toggle('m-sub', !TABS.includes(v));
    root.classList.toggle('m-lock', shellOn() && (more || open(modal) || open(umenu)));
    $('#main').inert = more; paint();
    if (account) {
      const a = account.firstChild, src = $('#me-av'); a.textContent = src.textContent; a.style.background = src.style.background;
      account.lastChild.firstChild.textContent = $('#me-name').textContent; account.lastChild.lastChild.textContent = $('#me-mail').textContent;
    }
  }
  const obs = new MutationObserver(sync);
  for (const n of [body, modal, umenu, $('#shell'), $('#login'), $('#denied'), ...document.querySelectorAll('.view')]) obs.observe(n, { attributes: true, attributeFilter: ['hidden', 'class'] });
  obs.observe($('#me-mail'), { childList: true });
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  dark.addEventListener('change', paint);
  /* le grand titre parti en haut, son nom prend place dans la barre */
  window.addEventListener('scroll', () => { if (phone.matches) body.classList.toggle('m-scrolled', scrollY > 56); }, { passive: true });

  /* ---------------- 5. textes ----------------
     admin.js réécrit ses listes toutes les 30 s : seuls les nœuds ajoutés à l'écran affiché sont relus (un écran masqué l'est à son
     ouverture). Les lignes d'Utilisateurs et de la Base tiennent sur une seule ligne : rien à y faire. */
  const MONTHS = '(?:janv\\.?|févr\\.?|mars|avr\\.?|mai|juin|juil\\.?|août|sept\\.?|oct\\.?|nov\\.?|déc\\.?|janvier|février|avril|juillet|septembre|octobre|novembre|décembre)';
  const TYPO = [
    [/ (?=[:;?!»›%€$](?:[\s.,)]|$))/g, '\u00a0'], [/« /g, '«\u00a0'], [/\bil y a (?=\d)/g, 'il\u00a0y\u00a0a\u00a0'],
    [new RegExp('(\\d|1er) (?=' + MONTHS + '(?!\\p{L}))', 'gu'), '$1\u00a0'], [new RegExp('(?<!\\p{L})(' + MONTHS + ') (?=\\d)', 'gu'), '$1\u00a0'],
    [/(\d) (?=(?:h|min|j|s|o|Ko|Mo|Go|mois)(?![\p{L}\d]))/gu, '$1\u00a0'], [/× (?=\d)/g, '×\u00a0']
  ];
  const typo = v => TYPO.reduce((t, [re, to]) => t.replace(re, to), v);
  /* « 16 / 16 » → « 16 comptes » ; « 3 / 16 » → « 3 sur 16 comptes » ; « 5 · 3 disponibles » → « 5 clés, 3 disponibles » */
  const COUNTS = { 'users-count': 'compte', 'orgs-count': 'entreprise', 'codes-count': 'clé', 'ws-count': 'dépôt', 'msg-count': '' };
  let counts = [];
  function count(e) {
    const t = e.firstChild, raw = t ? t.nodeValue : '', m = /^(\d+)(?: \/ (\d+)| · (\d+ .+))?$/.exec(raw);
    if (!m) return;
    const word = COUNTS[e.id], name = n => n + (word ? '\u00a0' + word + (+n > 1 ? 's' : '') : '');
    const out = m[2] && m[1] !== m[2] ? m[1] + ' sur ' + name(m[2]) : name(m[1]) + (m[3] ? ', ' + m[3].replace(' ', '\u00a0') : '');
    counts = counts.filter(c => c.e !== e).concat({ e, raw, out }); t.nodeValue = out;
  }
  /* fiches du Workspace : le document porte des clés (docs, economie, superieur), l'application affiche ces noms */
  const LABELS = { docs: 'Séance', slide: 'Présentation', sheet: 'Tableur', planche: 'Planche', quiz: 'Quiz', droit: 'Droit', economie: 'Économie', medecine: 'Médecine', pharmacie: 'Pharmacie', odontologie: 'Odontologie', maieutique: 'Maïeutique', kine: 'Kinésithérapie', gestion: 'Gestion', sciencepo: 'Science politique', maths: 'Maths', finance: 'Finance', histgeo: 'Histoire-Géographie', lettres: 'Lettres', langues: 'Langues', sciences: 'Sciences', info: 'Informatique', commerce: 'Commerce', staps: 'STAPS', agriculture: 'Agriculture', autre: 'Autre', college: 'Collège', lycee: 'Lycée', superieur: 'Études supérieures', pro: 'Milieu professionnel' };
  const label = k => (Object.hasOwn(LABELS, k) ? LABELS[k] : k);
  const all = (n, sel) => [...(n.matches(sel) ? [n] : []), ...n.querySelectorAll(sel)];
  const extra = (td, text) => { if (td && text && !td.querySelector('.m-add')) td.appendChild(el('span', 'm-add', text)); };
  function tidy(n) {
    if (!phone.matches || !n.isConnected || n.closest('.view[hidden], svg, .m-add')) return;
    for (const e of all(n, '.count[id]')) if (e.id in COUNTS) count(e);
    for (const c of all(n, '.chip.brand')) if (c.textContent.trim() === 'Alixo+') c.classList.add('m-plus');
    for (const tr of all(n, '#ws-tbl tr[data-wid]:not(.ws-detail)')) {
      const k = tr.querySelector('.u-sub'); if (k && k.firstChild) k.firstChild.nodeValue = k.textContent.split(' · ').map(label).join(' · ');
      extra(tr.children[1], tr.children[6] && ' · ' + tr.children[6].textContent.split(',')[0]);
    }
    for (const tr of all(n, '#msg-tbl tr[data-mid]')) { const by = tr.querySelector('.muted.small'); extra(tr.children[0], by && by.textContent.replace(/^par $/, '')); }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) {
      const t = w.currentNode; if (!/[ ]/.test(t.nodeValue) || t.parentElement.closest('textarea, pre, code, option, script, style, #users-tbl, #db-tbl')) continue;
      const v = typo(t.nodeValue); if (v !== t.nodeValue) t.nodeValue = v;
    }
  }
  new MutationObserver(list => {
    if (!phone.matches) return;
    const todo = new Set(); for (const m of list) for (const n of m.addedNodes) { const e = n.nodeType === 3 ? n.parentElement : n.nodeType === 1 ? n : null; if (e) todo.add(e); }
    todo.forEach(tidy);
  }).observe(body, { childList: true, subtree: true });

  /* ---------------- 6. iPhone installé ---------------- */
  const ios = navigator.standalone === true;   // n'existe que sur iPhone et iPad, vrai depuis l'écran d'accueil
  let slow = 0;
  const HINT = 'La fenêtre de Google ne répond pas ? Connectez-vous avec votre e-mail et votre mot de passe, ou ouvrez cette page dans Safari.', loginErr = $('#login-err');
  const hint = () => { if (!$('#login').hidden && loginErr.hidden) { loginErr.textContent = HINT; loginErr.classList.add('m-hint'); loginErr.hidden = false; } };
  new MutationObserver(() => { if (!loginErr.textContent.startsWith('La fenêtre de Google')) loginErr.classList.remove('m-hint'); }).observe(loginErr, { childList: true });   // une vraie erreur reprend sa couleur
  $('#google').addEventListener('click', () => { clearTimeout(slow); if (ios) slow = setTimeout(hint, 25000); });

  function apply() {
    if (phone.matches) { build(); body.classList.toggle('m-ios', ios); sync(); fit(); } else if (added.length) { teardown(); body.classList.remove('m-sub'); }
    paint();
  }
  phone.addEventListener('change', apply);
  apply();
})();
