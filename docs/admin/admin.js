/* ============================================================
   Alixo — panneau d'administration (page statique)
   Firestore :
   - admins/{uid}            → { email, addedAt, addedBy }           (qui peut entrer ici)
   - profiles/{uid}          → écrit par l'application : email, name, pseudo, lastSeen, version, platform, nDocs,
                                specialites, storage (tailles, 1.26), ageGroup (1.26), plusConsent (1.26) ; + disabled, disabledReason (posés ici).
                                Lisible par le titulaire et les administrateurs seulement (1.26).
   - audit/{id}              → 1.26 : journal des actions d'administration { ts, by, byEmail, action, target, details } — écrit par
                                l'administrateur qui agit, jamais modifié ni effacé ; le contenu des cours (users/{uid}/**) n'est
                                plus lisible depuis le panneau
   - config/aikeys           → { keys: [{ id, key, label, provider, endpoint, model, enabled, addedAt }] }  (réservoir, admins seulement ;
                                1.28 : provider / endpoint / model = où tourne Qwen3.8-27B — OpenRouter, Model Studio, serveur propre)
   - keys/{uid}              → { ai, provider, endpoint, model, keyId, note, force, assignedAt }  (lisible par l'utilisateur seul ;
                                1.28 : `ai` + serveur remplacent `grok` (1.27) et `gemini`)
   - config/public           → { announcements: [{ id, title, text, url, audience, ts, until, silent }],
                                 latestVersion, latestNote, downloadUrl, minVersion (1.18 : en dessous, l'application se bloque
                                 jusqu'à la mise à jour) }  (lisible par tout compte connecté)
   - inbox/{uid}/msgs/{id}   → { title, text, url, ts, by, popup, deliveredAt, deliveredOn, readAt }  (messages directs, 1.12)
   - config/msglog           → { items: [{ id, uid, email, title, ts, by, popup }] }  (journal des envois, admins)
   - profiles/{uid}          → présence écrite par l'application (1.12) : online, activity, activeAt, lastSeen
   - plans/{uid}             → Alixo+ (1.16) : { plus, until (0 = sans fin), since, by, note }  (posé ici, lu par l'utilisateur ;
                                depuis 1.19 aussi écrit par l'utilisateur lui-même avec une clé d'activation)
   - codes/{code}            → clés d'activation Alixo+ (1.19) : { kind: 'plus', months, label, createdAt, by, usedBy, usedAt, usedEmail, applied }
   - config/public           → + plusPrice, plusUrl, plusNote : l'offre Alixo+ affichée dans l'application (1.16) ; billingApi : serveur de paiement Stripe (1.30) ; mcpApi : serveur MCP (1.56.0)
   Règles : SETUP-COMPTES.md § 6.
   ============================================================ */
'use strict';

(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /* Fiches écrites par les applications (profils, entreprises, membres, dépôts, clés…) : leurs champs peuvent être n'importe quoi.
     Elles sont remises en forme dès la lecture : textes en texte, nombres en nombres (sinon retirés), et l'identifiant est TOUJOURS
     celui du document (un champ « uid » glissé dans une fiche ferait agir sur le compte d'un autre). Une fiche mal formée
     s'affiche ainsi comme les autres, sans jamais empêcher leur rendu. */
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const asNum = v => { if (v && typeof v.toMillis === 'function') v = v.toMillis(); const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN; return Number.isFinite(n) && Math.abs(n) <= 8.64e15 ? n : undefined; };
  const asTxt = v => (typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : undefined);
  function tidy(data, nums, texts, ids) {
    const o = Object.assign({}, isObj(data) ? data : {});
    const set = (k, v) => { if (v === undefined) delete o[k]; else o[k] = v; };
    for (const k of nums) if (k in o) set(k, asNum(o[k]));
    for (const k of texts) if (k in o) set(k, asTxt(o[k]));
    return Object.assign(o, ids);
  }
  const NUMS = ['lastSeen', 'deliveredAt', 'readAt', 'activeAt', 'createdAt', 'updatedAt', 'joinedAt', 'addedAt', 'disabledAt', 'usedAt', 'ts'];
  const TEXTS = ['email', 'emailLower', 'name', 'nameLower', 'pseudo', 'label', 'note', 'by', 'title', 'text', 'kind', 'reason', 'role'];
  function tidyProfile(id, data) {
    const p = tidy(data, [...NUMS, 'nDocs'], [...TEXTS, 'version', 'platform', 'activity', 'disabledReason', 'disabledRule', 'disabledOrigin'], { uid: id });
    p.specialites = Array.isArray(p.specialites) ? p.specialites.filter(x => typeof x === 'string' && x).slice(0, 30) : [];
    p.storage = isObj(p.storage) ? tidy(p.storage, ['total', 'docs', 'imgs', 'files', 'nDocs', 'nFiles', 'at'], [], {}) : null;
    return p;
  }
  const tidyPlan = data => { const p = tidy(data, [...NUMS, 'until', 'since', 'endedAt'], [...TEXTS, 'orgId'], {}); p.stripe = isObj(p.stripe) ? tidy(p.stripe, [], ['status', 'customerId', 'subscriptionId'], {}) : null; return p; };
  const tidyOrg = (id, data) => { const o = tidy(data, [...NUMS, 'seats', 'plusSeats', 'codeAt', 'chatAt'], [...TEXTS, 'code', 'ownerUid', 'ownerEmail', 'ownerName', 'plan'], { id }); o.stripe = isObj(o.stripe) ? tidy(o.stripe, [], ['status', 'customerId', 'subscriptionId'], {}) : null; return o; };
  const tidyWork = (id, data) => tidy(data, [...NUMS, 'reports', 'downloads', 'stars', 'comments'], [...TEXTS, 'uid', 'subject', 'level'], { id });
  /* CSV : texte qu'un tableur prendrait pour une formule, précédé d'une apostrophe ; un nombre, même négatif, est laissé tel quel
     (même règle dans app/js/sheets.js) */
  const csvText = t => ((/^[\s\u00a0\u3000]*[=+\-@\uff1d\uff0b\uff0d\uff20]/.test(t) || /^[\t\r\n]/.test(t)) && !/^-?\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?(?:[ \u00a0\u202f]?[€%])?$/.test(t) ? "'" + t : t);
  const csvCell = v => `"${csvText(String(v ?? '')).replace(/"/g, '""')}"`;
  /* 1.69.1 : code tiré par le générateur sûr de la plateforme (crypto), sans biais (octets hors du dernier multiple rejetés) — Math.random est prévisible */
  const draw = (al, n) => { const max = 256 - 256 % al.length; let out = ''; while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < max && out.length < n) out += al[b % al.length]; return out; };
  const uid8 = () => Math.random().toString(36).slice(2, 10);
  const when = ts => ts ? new Date(ts).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  const ago = ts => { if (!ts) return 'jamais'; const d = Date.now() - ts; if (d < 3600000) return `il y a ${Math.max(1, Math.round(d / 60000))} min`; if (d < 86400000) return `il y a ${Math.round(d / 3600000)} h`; if (d < 30 * 86400000) return `il y a ${Math.round(d / 86400000)} j`; return new Date(ts).toLocaleDateString('fr-FR'); };
  const fmtBytes = n => { if (!(n >= 0)) return '—'; if (n < 1024) return n + ' o'; if (n < 1048576) return Math.round(n / 1024) + ' Ko'; if (n < 1073741824) return (n / 1048576).toFixed(1).replace(/\.0$/, '').replace('.', ',') + ' Mo'; return (n / 1073741824).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + ' Go'; };
  const SPECS = { droit: 'Droit', economie: 'Économie', medecine: 'Médecine', pharmacie: 'Pharmacie', odontologie: 'Odontologie', maieutique: 'Maïeutique', kine: 'Kiné', gestion: 'Gestion', sciencepo: 'Science po', maths: 'Maths', finance: 'Finance', histgeo: 'Hist-géo', lettres: 'Lettres', langues: 'Langues', sciences: 'Sciences', info: 'Info', commerce: 'Commerce', staps: 'STAPS', autre: 'Autre' };
  const HEALTH = ['medecine', 'pharmacie', 'odontologie', 'maieutique', 'kine'];
  const cmpVer = (a, b) => { const x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  /* refonte 2026 : pastilles d'initiales colorées (couleur stable par compte) */
  const initials = s => { s = String(s || '?').split('@')[0].replace(/[._-]+/g, ' ').trim(); const w = s.split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : (w[0] || '')[1] || '')).toUpperCase(); };
  const avColor = id => { let h = 0; for (const ch of String(id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ['#e5322d', '#2f6fa8', '#c98316', '#2e8b6a', '#8a4b9c', '#3d4250'][h % 6]; };
  const avatar = (p, cls = '') => { const pr = presence(p); return `<span class="av-wrap"><span class="avatar ${cls}" style="background:${avColor(p.uid)}">${esc(initials(p.name || p.pseudo || p.email || p.uid))}</span><i class="pres-dot ${pr.cls}"></i></span>`; };
  let toastTm = null;
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTm); toastTm = setTimeout(() => { t.hidden = true; }, ms || 2600); }
  function modal(html, onMount) {
    const m = $('#modal'), c = $('#modal-card'); c.className = 'card modal-card'; c.innerHTML = html; m.hidden = false;
    const close = () => { m.hidden = true; c.innerHTML = ''; };
    m.onclick = e => { if (e.target === m) close(); };
    c.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
    if (onMount) onMount(c, close);
    const first = c.querySelector('input, textarea'); if (first) setTimeout(() => first.focus(), 30);
  }
  const confirmBox = (title, text, ok = 'Confirmer', danger = false) => new Promise(res => modal(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn ${danger ? 'danger ghost' : ''}" id="cf-ok">${esc(ok)}</button></div>`, (c, close) => { c.querySelector('#cf-ok').onclick = () => { close(); res(true); }; c.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => res(false))); }));

  /* ---------------- Firebase ---------------- */
  const CONFIG = window.ALIXO_FIREBASE_CONFIG;
  if (!CONFIG) { $('#login-err').hidden = false; $('#login-err').textContent = 'firebase-config.js introuvable : copiez app/firebase-config.js à côté de cette page.'; return; }
  if (typeof firebase === 'undefined' || !firebase.auth || !firebase.firestore) { $('#login-err').hidden = false; $('#login-err').textContent = 'SDK Firebase non chargé (dossier vendor/ manquant ?) — republiez le panneau avec le workflow GitHub Pages.'; return; }
  firebase.initializeApp(CONFIG);
  const auth = firebase.auth(); auth.languageCode = 'fr';
  const db = firebase.firestore();
  const FV = firebase.firestore.FieldValue;
  let me = null;
  const state = { profiles: [], keysDoc: { keys: [] }, assigned: new Map(), pub: {}, admins: [], msglog: [], plans: new Map(), codes: [] };
  /* Alixo+ (1.16) */
  const planOf = uid => state.plans.get(uid) || null;
  const planActive = pl => !!(pl && pl.plus && (!pl.until || +pl.until > Date.now()));
  const planLabel = pl => !planActive(pl) ? '' : (pl.until ? 'jusqu’au ' + new Date(+pl.until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : 'sans fin');
  const unsubs = [];
  /* 1.26 : journal des actions d'administration (collection audit, lecture seule pour tous, jamais effacée) */
  const audit = (action, target, details) => {
    if (!me) return Promise.resolve();
    return db.collection('audit').add({ ts: Date.now(), by: me.uid, byEmail: me.email || '', action, target: String(target || ''), details: details || null }).catch(err => console.warn('Audit :', err.message));
  };

  /* ---------------- connexion ---------------- */
  $('#google').addEventListener('click', async () => {
    $('#login-err').hidden = true;
    try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); }
    catch (e) { $('#login-err').hidden = false; $('#login-err').textContent = e.code === 'auth/unauthorized-domain' ? `Domaine non autorisé : ajoutez « ${location.hostname} » dans Firebase › Authentication › Settings › Authorized domains.` : (e.message || 'Connexion impossible'); }
  });
  $('#pwform').addEventListener('submit', async e => {
    e.preventDefault(); $('#login-err').hidden = true;
    try { await auth.signInWithEmailAndPassword($('#pw-mail').value.trim(), $('#pw-pass').value); }
    catch (err) { $('#login-err').hidden = false; $('#login-err').textContent = ({ 'auth/invalid-credential': 'E-mail ou mot de passe incorrect.', 'auth/user-not-found': 'Aucun compte avec cet e-mail.', 'auth/wrong-password': 'Mot de passe incorrect.' })[err.code] || err.message; }
  });
  $('#logout').addEventListener('click', () => auth.signOut());
  $('#den-reload').addEventListener('click', () => location.reload());
  $('#den-out').addEventListener('click', () => auth.signOut());

  auth.onAuthStateChanged(async user => {
    unsubs.splice(0).forEach(u => { try { u(); } catch { /* déjà arrêté */ } });
    me = user || null;
    $('#login').hidden = !!user; $('#denied').hidden = true; $('#panel').hidden = true; $('#shell').hidden = true; $('#me').hidden = !user;
    if (!user) return;
    $('#me-mail').textContent = user.email || user.uid;
    $('#me-name').textContent = user.displayName || (user.email || '').split('@')[0] || 'Administrateur';
    $('#me-av').textContent = initials(user.displayName || user.email || '?');
    $('#me-av').style.background = avColor(user.uid);
    let ok = false;
    try { const s = await db.collection('admins').doc(user.uid).get(); ok = s.exists; } catch { ok = false; }
    if (!ok) { $('#denied').hidden = false; $('#den-mail').textContent = user.email || ''; $('#den-uid').textContent = user.uid; return; }
    $('#panel').hidden = false; $('#shell').hidden = false;
    const first = (user.displayName || '').split(' ')[0];
    $('#dash-hello').textContent = `${first ? 'Bonjour ' + first + ' — v' : 'V'}oici un aperçu de l’activité sur Alixo.`;
    start();
  });

  /* ---------------- navigation ----------------
     refonte 2026 : barre latérale (tiroir sur tablette / téléphone) + barre d'onglets en bas sur téléphone ; les deux portent data-view */
  const TITLES = { dash: 'Tableau de bord', users: 'Utilisateurs', msg: 'Messages', ann: 'Annonces et version', codes: 'Clés Alixo+', orgs: 'Entreprises', workspace: 'Workspace', keys: 'IA', db: 'Base de données', admins: 'Administrateurs' };
  function showView(name) {
    $$('[data-view]').forEach(x => x.classList.toggle('on', x.dataset.view === name));
    /* « Plus » (téléphone) reste allumé pour les vues qui ne sont pas dans la barre d'onglets */
    $('#tab-more').classList.toggle('on', !$(`#tabbar [data-view="${name}"]`));
    $$('.view').forEach(v => { v.hidden = v.id !== 'v-' + name; });
    $('#top-title').textContent = TITLES[name] || '';
    drawer(false); window.scrollTo(0, 0);
    if (name === 'db' && typeof dbEnsure === 'function') dbEnsure();
    if (name === 'msg' && typeof msgEnsure === 'function') msgEnsure();
    if (name === 'keys' && typeof aiEnsure === 'function') aiEnsure();
    /* retour au tableau de bord : la carte AlixoAI reflète le dernier état lu dans la vue « IA » (arrêt, mode) */
    if (name === 'dash' && me && typeof renderDash === 'function') renderDash();
  }
  const drawer = open => { document.body.classList.toggle('drawer', !!open); $('#scrim').hidden = !open; };
  $('#nav').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) showView(b.dataset.view); });
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) showView(b.dataset.view); else if (e.target.closest('#tab-more')) drawer(true); });
  $('#menu-btn').addEventListener('click', () => drawer(true));
  $('#side-close').addEventListener('click', () => drawer(false));
  $('#scrim').addEventListener('click', () => drawer(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { drawer(false); document.body.classList.remove('searching'); if (!$('#modal').hidden) { $('#modal').hidden = true; $('#modal-card').innerHTML = ''; } } });
  $('#side-logout').addEventListener('click', () => auth.signOut());
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-goto]'); if (a) { e.preventDefault(); showView(a.dataset.goto); return; }
    const d = e.target.closest('[data-dbopen]'); if (d) { e.preventDefault(); const ready = dbs.ready; dbs.start = d.dataset.dbopen; showView('db'); if (ready) dbOpen(d.dataset.dbopen); }
  });
  /* recherche globale : renvoie vers Utilisateurs avec le texte saisi */
  const goSearch = q => { $('#users-q').value = q; showView('users'); renderUsers(); };
  $('#gsearch').addEventListener('input', () => goSearch($('#gsearch').value));
  $('#gsearch').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); document.body.classList.remove('searching'); } });
  $('#gsearch').addEventListener('blur', () => setTimeout(() => document.body.classList.remove('searching'), 120));
  $('#search-btn').addEventListener('click', () => { document.body.classList.add('searching'); $('#gsearch').value = $('#users-q').value; $('#gsearch').focus(); });
  $('#online-btn').addEventListener('click', () => { $('#users-q').value = ''; $('#users-f').value = 'online'; showView('users'); renderUsers(); });
  /* thème : auto → sombre → clair (mémorisé sur cet appareil) */
  const themeNow = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const themeIcon = () => { $('#theme-btn use').setAttribute('href', themeNow() === 'dark' ? '#i-sun' : '#i-moon'); };
  $('#theme-btn').addEventListener('click', () => {
    const t = themeNow() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; try { localStorage.setItem('alixo.admin.theme', t); } catch { /* stockage indisponible */ }
    themeIcon(); renderDash();
  });
  themeIcon();
  /* petits écrans : chaque cellule de tableau porte le titre de sa colonne (affiché en carte, voir admin.css) */
  const labelize = tbl => { const heads = [...tbl.querySelectorAll('thead th')].map(th => th.textContent.trim()); tbl.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (!td.hasAttribute('data-label')) td.setAttribute('data-label', td.colSpan > 1 ? '' : heads[i] || ''); })); };
  $$('table.rtable').forEach(t => { new MutationObserver(() => labelize(t)).observe(t.querySelector('tbody'), { childList: true }); });

  /* ---------------- données (temps réel) ---------------- */
  function start() {
    unsubs.push(db.collection('profiles').onSnapshot(s => { state.profiles = s.docs.map(d => tidyProfile(d.id, d.data())); renderAll(); }, err => toast('Profils : ' + err.message)));
    unsubs.push(db.collection('keys').onSnapshot(s => { state.assigned = new Map(s.docs.map(d => [d.id, d.data()])); renderAll(); }, err => toast('Clés attribuées : ' + err.message)));
    unsubs.push(db.collection('plans').onSnapshot(s => { state.plans = new Map(s.docs.map(d => [d.id, tidyPlan(d.data())])); renderAll(); }, err => toast('Alixo+ : ' + err.message + ' (règles Firestore à redéployer : collection plans)')));
    unsubs.push(db.collection('config').doc('aikeys').onSnapshot(s => { state.keysDoc = s.exists ? s.data() : { keys: [] }; if (!Array.isArray(state.keysDoc.keys)) state.keysDoc.keys = []; renderKeys(); renderUsers(); renderDash(); }, err => toast('Réservoir de clés : ' + err.message)));
    unsubs.push(db.collection('config').doc('public').onSnapshot(s => { state.pub = s.exists ? s.data() : {}; renderAnn(); renderDash(); aiPubChanged(); }, err => toast('Config publique : ' + err.message)));
    unsubs.push(db.collection('codes').onSnapshot(s => { state.codes = s.docs.map(d => tidy(d.data(), [...NUMS, 'months'], [...TEXTS, 'usedBy', 'usedEmail'], { code: d.id })); renderCodes(); renderDash(); }, err => toast('Clés Alixo+ : ' + err.message + ' (règles Firestore à redéployer ?)')));
    unsubs.push(db.collection('admins').onSnapshot(s => { state.admins = s.docs.map(d => tidy(d.data(), NUMS, [...TEXTS, 'addedBy'], { uid: d.id })); renderAdmins(); renderDash(); }, err => toast('Administrateurs : ' + err.message)));
    /* 1.32 : entreprises Alixo Business + tous leurs membres (requête de groupe de collections) */
    unsubs.push(db.collection('orgs').onSnapshot(s => { state.orgs = s.docs.map(d => tidyOrg(d.id, d.data())); renderOrgs(); }, err => toast('Entreprises : ' + err.message + ' (règles Firestore à redéployer : npm run rules)')));
    unsubs.push(db.collectionGroup('members').onSnapshot(s => { state.orgMembers = s.docs.map(d => tidy(d.data(), NUMS, TEXTS, { uid: d.id, orgId: d.ref.parent.parent.id })); renderOrgs(); }, err => console.warn('Membres des entreprises :', err.message)));
    /* 1.53 : dépôts du Workspace, les plus signalés d'abord */
    unsubs.push(db.collection('workspace').orderBy('reports', 'desc').limit(300).onSnapshot(s => { state.workspace = s.docs.map(d => tidyWork(d.id, d.data())); renderWorkspace(); }, err => console.warn('Workspace :', err.message)));
    /* 1.53.0 : les signalements (dépôts et commentaires) — groupe de collections `reports`, lisible par les administrateurs ;
       le chemin du parent dit s'il s'agit d'une fiche (workspace/{wid}) ou d'un commentaire (workspace/{wid}/comments/{cid}) */
    unsubs.push(db.collectionGroup('reports').onSnapshot(s => {
      state.wsReports = s.docs.map(d => { const p = d.ref.parent.parent; const seg = p ? p.path.split('/') : []; return tidy(d.data(), NUMS, TEXTS, { by: d.id, wid: seg[0] === 'workspace' ? seg[1] : '', cid: seg[2] === 'comments' ? seg[3] : '' }); }).filter(r => r.wid);
      renderWorkspace();
    }, err => console.warn('Signalements :', err.message)));
    unsubs.push(db.collection('audit').orderBy('ts', 'desc').limit(7).onSnapshot(s => renderAudit(s.docs.map(d => tidy(d.data(), NUMS, [...TEXTS, 'byEmail', 'action', 'target'], {}))), err => { $('#dash-audit').innerHTML = `<div class="empty">Journal illisible : ${esc(err.message)}</div>`; }));
    unsubs.push(db.collection('config').doc('msglog').onSnapshot(s => { const d = s.exists ? s.data() : {}; state.msglog = Array.isArray(d.items) ? d.items : []; renderMsgLog(); }, err => toast('Journal des messages : ' + err.message)));
    /* les durées relatives (« il y a 3 min », présence) se rafraîchissent d'elles-mêmes */
    clearInterval(tickTm); tickTm = setInterval(() => { if (!$('#v-users').hidden) renderUsers(); if (!$('#v-dash').hidden) renderDash(); }, 30000);
  }
  let tickTm = null;
  function renderAll() { renderDash(); renderUsers(); renderKeys(); }
  const keyById = id => state.keysDoc.keys.find(k => k.id === id) || null;
  /* 1.28 : une attribution ne compte que si elle porte une clé `ai` (ou un serveur sans clé) ; un ancien document `grok` (xAI, 1.27)
     ou `gemini` (Google) vaut « sans clé » */
  const hasKey = uid => { const a = state.assigned.get(uid); return !!(a && ((typeof a.ai === 'string' && a.ai) || (a.endpoint && a.ai !== undefined))); };
  /* préréglages de serveurs compatibles OpenAI servant Qwen3.8-27B (mêmes valeurs que app/js/corr.js) */
  const PROVIDERS = {
    openrouter: { label: 'OpenRouter', endpoint: 'https://openrouter.ai/api/v1', model: 'qwen/qwen3.8-27b', keysUrl: 'https://openrouter.ai/keys', prefix: 'sk-or-' },
    alibaba: { label: 'Alibaba Cloud Model Studio', endpoint: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', model: 'qwen3.8-27b', keysUrl: 'https://modelstudio.console.alibabacloud.com/', prefix: 'sk-' },
    custom: { label: 'Autre serveur compatible OpenAI (vLLM, établissement…)', endpoint: '', model: 'qwen3.8-27b', keysUrl: '', prefix: '' }
  };
  const provOf = k => PROVIDERS[k && k.provider] || PROVIDERS.custom;
  const provLabel = k => k && k.provider === 'custom' && k.endpoint ? k.endpoint.replace(/^https?:\/\//, '').split('/')[0] : provOf(k).label;
  const assignDoc = (k, extra) => Object.assign({ ai: k.key || '', provider: k.provider || 'openrouter', endpoint: k.endpoint || provOf(k).endpoint, model: k.model || provOf(k).model }, extra);
  const keyLabel = k => k ? (k.label || ('Clé …' + String(k.key || '').slice(-4))) : '';
  const mask = k => k ? k.slice(0, 6) + '…' + k.slice(-4) : '';

  /* ---------------- tableau de bord ----------------
     refonte 2026 : indicateurs, courbe d'activité (dernière ouverture par jour), anneau de répartition, derniers actifs,
     fil des actions d'administration (audit), chiffres secondaires et versions en usage */
  const DAY = 86400000;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const nf = n => Number(n || 0).toLocaleString('fr-FR');
  const dashUI = { range: 30, mode: 'spec' };
  function renderDash() {
    const P = state.profiles, now = Date.now();
    const act7 = P.filter(p => p.lastSeen && now - p.lastSeen < 7 * DAY).length;
    const act30 = P.filter(p => p.lastSeen && now - p.lastSeen < 30 * DAY).length;
    const online = P.filter(p => presence(p).on).length;
    const plus = P.filter(p => planActive(planOf(p.uid))).length;
    const docs = P.reduce((n, p) => n + (+p.nDocs || 0), 0), writers = P.filter(p => +p.nDocs > 0).length;
    const today = new Date().setHours(0, 0, 0, 0), actToday = P.filter(p => p.lastSeen && p.lastSeen >= today).length;
    const kpi = (tone, ic, label, val, bar, foot, go) => `<button class="card kpi tone-${tone}" data-kgo="${go}"><div class="kpi-top"><span class="kpi-ic"><svg class="ic"><use href="#i-${ic}"/></svg></span><span>${label}</span></div><div class="kpi-val">${nf(val)}</div><div class="kpi-bar"><i style="width:${Math.min(100, bar)}%"></i></div><div class="kpi-foot">${foot}</div></button>`;
    $('#dash-kpis').innerHTML =
      kpi('red', 'users', 'Comptes', P.length, pct(act30, P.length), `<b class="up">${nf(act30)}</b> actifs sur 30 j`, '') +
      kpi('green', 'pulse', 'Connectés maintenant', online, pct(online, act7), `sur <b>${nf(act7)}</b> actifs cette semaine`, 'online') +
      kpi('amber', 'crown', 'Abonnés Alixo+', plus, pct(plus, P.length), `<b>${pct(plus, P.length)} %</b> des comptes`, 'plus') +
      kpi('blue', 'doc', 'Séances déclarées', docs, pct(writers, P.length), `<b>${writers ? (docs / writers).toFixed(1).replace('.', ',') : 0}</b> par compte qui écrit`, 'active');
    const online0 = online ? String(online) : '';
    $('#nav-online').textContent = online0; $('#nav-online').hidden = !online;
    $('#online-badge').textContent = online0; $('#online-badge').hidden = !online;
    renderActivity(); renderRepart(); renderStorage();
    /* derniers utilisateurs actifs */
    const recent = P.filter(p => p.lastSeen).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 6);
    $('#dash-recent').innerHTML = recent.length ? `<div class="ulist">${recent.map(p => { const pr = presence(p); return `<div class="urow" data-ugo="${esc(p.email || p.uid)}">${avatar(p, 'sm')}<div class="who"><b>${esc(userLabel(p))}</b><span>${esc(p.email || p.uid)}</span></div><div class="when">${p.version ? `<span class="chip dim">${esc(p.version)} · ${p.platform === 'desktop' ? 'PC' : 'web'}</span><br>` : ''}${pr.on ? `<span class="up">${esc(pr.label.replace('Connecté · ', ''))}</span>` : ago(p.lastSeen)}</div></div>`; }).join('')}</div>` : '<div class="empty">Aucune activité remontée pour l’instant (les applications 1.11+ signalent leur dernière ouverture).</div>';
    /* chiffres secondaires */
    const anns = (state.pub.announcements || []).filter(a => !a.until || a.until > now).length;
    const freeCodes = state.codes.filter(c => !c.usedBy).length;
    const mini = (tone, ic, v, l, go) => `<div class="card mini-t" ${go}><span class="tl-ic t-${tone}"><svg class="ic"><use href="#i-${ic}"/></svg></span><div><b>${v}</b><span>${l}</span></div></div>`;
    $('#dash-tiles').innerHTML = mini('blue', 'clock', nf(actToday), 'actifs aujourd’hui', '') + mini('green', 'users', nf(act7), 'actifs sur 7 jours', '') + mini('red', 'ban', nf(P.filter(p => p.disabled).length), 'suspendus', '') +
      mini('amber', 'mega', nf(anns), 'annonces actives', '') + mini('violet', 'ticket', nf(freeCodes), 'clés Alixo+ libres', '') + mini('gray', 'shield', nf(state.admins.length), 'admins', '') + aiDashTile(mini);
    /* versions */
    const vers = Object.create(null); P.forEach(p => { if (p.version) vers[p.version] = (vers[p.version] || 0) + 1; });
    const top = Object.entries(vers).sort((a, b) => b[1] - a[1]).slice(0, 6), max = top.length ? top[0][1] : 1, latest = state.pub.latestVersion || '';
    const plat = k => P.filter(p => p.platform === k).length;
    $('#dash-version').innerHTML = `<div class="vstat"><span>Plateformes</span><span><span class="chip dim">PC × ${plat('desktop')}</span><span class="chip dim">web × ${plat('web')}</span></span></div>
      <div class="vbars">${top.map(([v, n]) => `<div class="vbar"><span>${esc(v)}</span><span class="tr"><i class="${v === latest ? 'cur' : ''}" style="width:${pct(n, max)}%"></i></span><span>${n}</span></div>`).join('') || '<span class="muted small">Aucune version remontée.</span>'}</div>`;
  }
  $('#dash-kpis').addEventListener('click', e => { const b = e.target.closest('[data-kgo]'); if (!b) return; $('#users-q').value = ''; $('#users-f').value = b.dataset.kgo; showView('users'); renderUsers(); });
  $('#dash-recent').addEventListener('click', e => { const r = e.target.closest('[data-ugo]'); if (r) { $('#users-f').value = ''; goSearch(r.dataset.ugo); } });
  $('#act-range').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; dashUI.range = +b.dataset.r; $$('#act-range button').forEach(x => x.classList.toggle('on', x === b)); renderActivity(); });
  $('#rep-mode').addEventListener('change', e => { dashUI.mode = e.target.value; renderRepart(); });

  /* 1.66 : jauge « Stockage de la base » — somme des tailles DÉCLARÉES par les applications (profiles/{uid}.storage =
     { total, docs, imgs, files, nDocs, nFiles, at }) comparée au quota du forfait. Tout le contenu (séances, images, fichiers
     découpés en morceaux de 700 Ko) vit dans Cloud Firestore — pas de Cloud Storage ni de R2 : une seule jauge. Quota par
     défaut : 1 Gio, le stockage Firestore gratuit (forfait Spark, et franchise incluse du forfait Blaze). Réglable ici,
     mémorisé dans ce navigateur (localStorage) : aucun document de réglages d'administration n'existe, et config/{doc} ne
     gagne rien à en porter un. Firebase n'expose pas l'usage réel au client : estimation seulement (sans index, métadonnées,
     partages ni journaux), le chiffre exact est dans la console. Les tailles venant des applications, chacune est convertie
     en nombre ≥ 0 avant calcul ; le top 5 n'affiche que le pseudo (ou l'uid), jamais l'e-mail. */
  const GIB = 1073741824, MIB = 1048576;
  const DB_QUOTA_LS = 'alixo.admin.dbQuota', DB_QUOTA_DEF = GIB;
  const dbQuota = () => { let v = 0; try { v = +localStorage.getItem(DB_QUOTA_LS); } catch { /* stockage indisponible */ } return Number.isFinite(v) && v >= MIB && v <= 1e6 * GIB ? v : DB_QUOTA_DEF; };
  const stN = v => (Number.isFinite(+v) && +v >= 0 ? +v : 0);
  const stTotal = st => (st && typeof st === 'object' ? stN(st.total) || stN(st.docs) + stN(st.imgs) + stN(st.files) : 0);
  const fmtQuota = n => (n >= GIB ? (n / GIB).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' Go' : fmtBytes(n));
  const consoleUsageUrl = () => { const id = CONFIG && /^[a-z0-9-]{4,40}$/.test(String(CONFIG.projectId || '')) ? CONFIG.projectId : ''; return id ? `https://console.firebase.google.com/project/${id}/firestore/usage` : 'https://console.firebase.google.com/'; };
  function renderStorage() {
    const box = $('#dash-storage'); if (!box) return;
    const P = state.profiles, quota = dbQuota();
    const measured = P.filter(p => p.storage && typeof p.storage === 'object' && stTotal(p.storage) > 0);
    const sum = k => measured.reduce((n, p) => n + stN(p.storage[k]), 0);
    const used = measured.reduce((n, p) => n + stTotal(p.storage), 0);
    const ratio = used / quota, pc = Math.round(ratio * 1000) / 10;
    const tone = ratio < 0.7 ? 'ok' : ratio < 0.9 ? 'warn' : 'bad';
    const left = quota - used;
    const ats = measured.map(p => stN(p.storage.at)).filter(Boolean).sort((a, b) => a - b);
    const day = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    const span = !ats.length ? 'dates de mesure inconnues' : day(ats[0]) === day(ats[ats.length - 1]) ? `mesures du ${day(ats[0])}` : `mesures du ${day(ats[0])} au ${day(ats[ats.length - 1])}`;
    const missing = P.length - measured.length;
    const top = measured.slice().sort((a, b) => stTotal(b.storage) - stTotal(a.storage)).slice(0, 5), topMax = top.length ? stTotal(top[0].storage) : 1;
    const who = p => (p.pseudo ? '@' + p.pseudo : 'uid ' + String(p.uid).slice(0, 10) + (String(p.uid).length > 10 ? '…' : ''));
    const parts = [['Séances', sum('docs'), 'c2'], ['Images', sum('imgs'), 'c5'], ['Fichiers', sum('files'), 'c6']];
    /* Part non ventilée (total déclaré sans détail, ou supérieur à la somme des parts) : segment gris « Autre ». */
    const rest = used - parts.reduce((n, x) => n + x[1], 0);
    if (rest > used * 0.005) parts.push(['Autre', rest, 'c-other']);
    let room = 100;
    const segs = parts.map(([l, v, c]) => { const w = Math.min(room, Math.max(v > 0 ? 0.6 : 0, v / quota * 100)); room -= w; return w > 0 ? `<i style="width:${+w.toFixed(3)}%;background:var(--${c})" title="${l} : ${esc(fmtBytes(v))}"></i>` : ''; }).join('');
    box.innerHTML = `<div class="chead"><div class="ctitle"><span class="cic"><svg class="ic"><use href="#i-db"/></svg></span><h3>Stockage de la base</h3><span class="chip dim">Firestore</span></div>
        <button class="btn ghost small" id="st-quota" type="button" title="Régler le quota de référence">Quota : ${esc(fmtQuota(quota))}</button></div>
      <div class="st-grid"><div class="st-main">
        <div class="hero-num"><b>${esc(fmtBytes(used))}</b><span class="st-of">sur ${esc(fmtQuota(quota))}</span><span class="pill st-${tone}">${esc(String(pc).replace('.', ','))} %</span></div>
        <p class="st-left st-${tone}">${left >= 0 ? `<b>${esc(fmtBytes(left))}</b> restants` : `Quota dépassé de <b>${esc(fmtBytes(-left))}</b>`}</p>
        <div class="st-bar" role="meter" aria-label="Stockage de la base utilisé (estimation)" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, pc)}" aria-valuetext="${esc(fmtBytes(used))} sur ${esc(fmtQuota(quota))}, ${esc(String(pc).replace('.', ','))} %">${segs}<span class="st-tick" style="left:70%"></span><span class="st-tick" style="left:90%"></span></div>
        <div class="st-legend">${parts.map(([l, v, c]) => `<span><i style="background:var(--${c})"></i>${l} <b>${esc(fmtBytes(v))}</b></span>`).join('')}</div>
        <p class="muted small st-meta">${nf(measured.length)} compte${measured.length > 1 ? 's' : ''} mesuré${measured.length > 1 ? 's' : ''}${missing > 0 ? ` · ${nf(missing)} sans mesure (non comptés)` : ''} · ${esc(span)}</p>
      </div><div class="st-top">
        <div class="st-top-h">Comptes les plus lourds</div>
        ${top.length ? `<div class="st-rows">${top.map((p, i) => `<button class="st-row" type="button" data-stuid="${esc(p.uid)}" title="Détail du stockage"><span class="st-rk">${i + 1}</span><span class="st-who">${esc(who(p))}</span><span class="st-mini"><i style="width:${pct(stTotal(p.storage), topMax)}%"></i></span><span class="st-sz">${esc(fmtBytes(stTotal(p.storage)))}</span></button>`).join('')}</div>` : '<div class="empty">Aucune mesure remontée pour l’instant (applications 1.26+).</div>'}
      </div></div>
      <p class="sr-only" id="st-live" role="status" aria-live="polite"></p>
      <p class="muted small st-note">Estimation : somme des tailles déclarées par les applications (Paramètres › Compte), pas l’usage réel. Firebase ne le communique pas au navigateur ; les index, métadonnées, partages et journaux n’y figurent pas, le vrai chiffre est donc plus élevé. Usage exact : <a href="${esc(consoleUsageUrl())}" target="_blank" rel="noopener noreferrer">console Firebase › Firestore › Utilisation</a>.</p>`;
  }
  $('#dash-storage').addEventListener('click', e => {
    const r = e.target.closest('[data-stuid]');
    if (r) { const p = state.profiles.find(x => x.uid === r.dataset.stuid); if (p) openStorageModal(p); return; }
    if (!e.target.closest('#st-quota')) return;
    const q = dbQuota(), inGo = q >= GIB;
    modal(`<h3>Quota de stockage de la base</h3>
      <p class="muted">Référence de la jauge du tableau de bord. Forfait Spark (gratuit) : <b>1 Go</b> stocké dans Firestore (1 Gio). Avec le forfait Blaze, ce même 1 Gio est gratuit, puis facturé : indiquez le plafond que vous vous fixez. Réglage gardé dans ce navigateur seulement.</p>
      <div class="st-qrow"><label class="field">Quota<input id="stq-v" type="number" min="1" max="1000000" step="any" inputmode="decimal" value="${+(q / (inGo ? GIB : MIB)).toFixed(2)}"></label>
      <label class="field">Unité<select id="stq-u"><option value="mo"${inGo ? '' : ' selected'}>Mo</option><option value="go"${inGo ? ' selected' : ''}>Go</option></select></label></div>
      <div class="modal-foot"><button class="btn ghost" id="stq-def" type="button">Rétablir 1 Go</button><button class="btn ghost" data-close>Annuler</button><button class="btn" id="stq-ok">Enregistrer</button></div>`, (c, close) => {
      const save = v => { try { if (v === null) localStorage.removeItem(DB_QUOTA_LS); else localStorage.setItem(DB_QUOTA_LS, String(v)); } catch { toast('Réglage impossible à enregistrer dans ce navigateur'); return; } close(); renderStorage();
        /* Confirmation sur place (bouton mis en évidence + annonce lecteur d'écran) plutôt qu'un toast, qui cachait la note en 390 px. */
        const b = $('#st-quota'), live = $('#st-live');
        if (b) { b.classList.add('st-saved'); b.focus(); }
        if (live) setTimeout(() => { live.textContent = `Quota de référence enregistré : ${fmtQuota(dbQuota())}`; }, 60); };
      c.querySelector('#stq-def').onclick = () => save(null);
      c.querySelector('#stq-ok').onclick = () => {
        const n = parseFloat(String(c.querySelector('#stq-v').value).replace(',', '.')), u = c.querySelector('#stq-u').value === 'go' ? GIB : MIB;
        const v = Math.round(n * u);
        if (!Number.isFinite(n) || v < MIB || v > 1e6 * GIB) { toast('Indiquez un quota entre 1 Mo et 1 000 000 Go'); return; }
        save(v);
      };
    });
  });

  /* courbe : nombre de comptes dont la dernière ouverture tombe sur chaque jour de la période */
  function renderActivity() {
    const R = dashUI.range, t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const start = t0.getTime() - (R - 1) * DAY;
    const bins = new Array(R).fill(0);
    for (const p of state.profiles) { if (!p.lastSeen || p.lastSeen < start) continue; const i = Math.min(R - 1, Math.floor((p.lastSeen - start) / DAY)); bins[i]++; }
    const total = bins.reduce((a, b) => a + b, 0);
    $('#act-total').textContent = nf(total);
    $('#act-pill').textContent = state.profiles.length ? `${pct(total, state.profiles.length)} % des comptes` : '';
    const el = $('#act-chart'); const W = Math.max(280, el.clientWidth || 600), H = el.clientHeight || 240;
    const padL = 34, padR = 10, padT = 10, padB = 26, iw = W - padL - padR, ih = H - padT - padB;
    const top = Math.max(4, ...bins); const step = Math.max(1, Math.ceil(top / 4)); const ymax = step * 4;
    const x = i => padL + (R === 1 ? iw / 2 : i / (R - 1) * iw), y = v => padT + ih - v / ymax * ih;
    const pts = bins.map((v, i) => [x(i), y(v)]);
    /* lissage léger (courbe de Catmull-Rom bornée) */
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2; const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = Math.min(padT + ih, p1[1] + (p2[1] - p0[1]) / 6), c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = Math.min(padT + ih, p2[1] - (p3[1] - p1[1]) / 6); d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`; }
    const area = `${d} L${pts[pts.length - 1][0]},${padT + ih} L${pts[0][0]},${padT + ih} Z`;
    const dayLbl = i => new Date(start + i * DAY).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '');
    const nT = W < 420 ? 4 : 6; const ticks = [...new Set(Array.from({ length: nT }, (_, k) => Math.round(k * (R - 1) / (nT - 1))))];
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Comptes par jour de dernière ouverture, ${R} derniers jours">
      <defs><linearGradient id="act-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".28"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
      <g class="grid">${[0, 1, 2, 3, 4].map(k => `<line x1="${padL}" x2="${W - padR}" y1="${y(k * step)}" y2="${y(k * step)}"/>`).join('')}</g>
      <g class="axis">${[0, 1, 2, 3, 4].map(k => `<text x="${padL - 8}" y="${y(k * step) + 4}" text-anchor="end">${k * step}</text>`).join('')}${ticks.map(i => `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === R - 1 ? 'end' : 'middle'}">${dayLbl(i)}</text>`).join('')}</g>
      <path class="area" d="${area}"/><path class="line" d="${d}"/>
      <line class="cross" y1="${padT}" y2="${padT + ih}" x1="-10" x2="-10" visibility="hidden"/><circle class="dot" r="5" cx="-10" cy="-10" visibility="hidden"/>
    </svg><div class="tip" hidden></div>`;
    const svg = el.querySelector('svg'), cross = svg.querySelector('.cross'), dot = svg.querySelector('.dot'), tip = el.querySelector('.tip');
    const move = ev => {
      const r = svg.getBoundingClientRect(); const px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left; const sx = px * W / r.width;
      const i = Math.max(0, Math.min(R - 1, Math.round((sx - padL) / iw * (R - 1))));
      const [cx, cy] = pts[i];
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('visibility', 'visible');
      tip.hidden = false; tip.style.left = Math.max(60, Math.min(r.width - 60, cx * r.width / W)) + 'px'; tip.style.top = (cy * r.height / H) + 'px';
      tip.innerHTML = `<b>${bins[i]} compte${bins[i] > 1 ? 's' : ''}</b>${new Date(start + i * DAY).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}`;
    };
    const leave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', leave);
  }
  let actRsz = null; window.addEventListener('resize', () => { clearTimeout(actRsz); actRsz = setTimeout(() => { if (!$('#v-dash').hidden && state.profiles) renderActivity(); }, 150); });

  /* anneau : répartition des comptes (couleurs dans un ordre fixe, « Autres » en gris) */
  function renderRepart() {
    const P = state.profiles, mode = dashUI.mode;
    let cats;
    if (mode === 'spec') {
      const grp = p => { const s = Array.isArray(p.specialites) ? p.specialites[0] : ''; if (!s) return 'Non renseignée'; if (s === 'droit') return 'Droit'; if (s === 'economie') return 'Économie'; if (HEALTH.includes(s)) return 'Santé'; if (s === 'commerce') return 'Commerce'; if (s === 'staps') return 'STAPS'; return 'Autres'; };
      const c = {}; P.forEach(p => { const g = grp(p); c[g] = (c[g] || 0) + 1; });
      cats = ['Droit', 'Économie', 'Santé', 'Commerce', 'STAPS'].map(k => [k, c[k] || 0]).concat([['Autres', (c.Autres || 0) + (c['Non renseignée'] || 0)]]);
    } else if (mode === 'plan') {
      const n = P.filter(p => planActive(planOf(p.uid))).length;
      cats = [['Alixo+', n], ['Gratuit', P.length - n]];
    } else if (mode === 'plat') {
      const d = P.filter(p => p.platform === 'desktop').length, w = P.filter(p => p.platform === 'web').length;
      cats = [['Version PC', d], ['Version web', w], ['Inconnue', P.length - d - w]];
    } else {
      const v = Object.create(null); P.forEach(p => { const k = p.version || '?'; v[k] = (v[k] || 0) + 1; });
      const top = Object.entries(v).filter(([k]) => k !== '?').sort((a, b) => b[1] - a[1]).slice(0, 4);
      cats = top.concat([['Autres', P.length - top.reduce((n, [, c]) => n + c, 0)]]);
    }
    const gray = new Set(['Autres', 'Inconnue', 'Gratuit']);
    let ci = 0; cats = cats.map(([l, n]) => ({ l, n, col: gray.has(l) ? 'var(--c-other)' : `var(--c${Math.min(5, ++ci)})` }));
    const total = P.length, C = 2 * Math.PI * 36, gap = cats.filter(c => c.n).length > 1 ? 1.2 : 0;
    let off = 0;
    const arcs = cats.filter(c => c.n).map(c => { const len = c.n / Math.max(1, total) * C; const s = `<circle class="seg-arc" r="36" cx="50" cy="50" stroke="${c.col}" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-off}" pathLength="${C}"><title>${esc(c.l)} : ${c.n} (${pct(c.n, total)} %)</title></circle>`; off += len; return s; }).join('');
    $('#rep-donut').innerHTML = `<svg viewBox="0 0 100 100"><circle r="36" cx="50" cy="50" fill="none" stroke="var(--surface-3)" stroke-width="${total ? 0 : 22}"/>${arcs}</svg><div class="donut-mid"><b>${nf(total)}</b><span>comptes</span></div>`;
    $('#rep-legend').innerHTML = `<thead><tr><th></th><th>%</th><th>Total</th></tr></thead><tbody>${cats.map(c => `<tr><td><span class="sw" style="background:${c.col}"></span>${esc(c.l)}</td><td>${pct(c.n, total)} %</td><td>${nf(c.n)}</td></tr>`).join('')}</tbody>`;
  }

  /* fil des actions d'administration (journal audit, 7 dernières) */
  const AUDIT = {
    'user.suspend': ['ban', 'red', 'Compte suspendu'], 'user.enable': ['users', 'green', 'Compte réactivé'], 'users.csv': ['download', 'gray', 'Export CSV des utilisateurs'],
    'plan.set': ['crown', 'amber', 'Alixo+ activé'], 'plan.remove': ['crown', 'gray', 'Alixo+ retiré'],
    'key.assign': ['spark', 'blue', 'Accès IA attribué'], 'key.remove': ['spark', 'gray', 'Accès IA retiré'], 'key.distribute': ['spark', 'blue', 'Accès IA distribués'], 'key.rebalance': ['spark', 'blue', 'Accès IA rééquilibrés'], 'key.clearAll': ['spark', 'red', 'Tous les accès IA retirés'],
    'code.create': ['ticket', 'violet', 'Clés Alixo+ générées'], 'code.delete': ['ticket', 'gray', 'Clé Alixo+ supprimée'],
    'msg.send': ['chat', 'green', 'Message envoyé'], 'admin.add': ['shield', 'violet', 'Administrateur ajouté'], 'admin.remove': ['shield', 'red', 'Administrateur retiré'],
    'db.list': ['db', 'gray', 'Collection consultée'], 'db.read': ['db', 'gray', 'Document consulté'], 'db.export': ['download', 'gray', 'Export JSON']
  };
  function renderAudit(items) {
    $('#dash-audit').innerHTML = items.length ? items.map(a => {
      const [ic, tone, label] = AUDIT[a.action] || ['clock', 'gray', a.action];
      const u = a.target ? userOf(a.target) : null;
      const det = a.details || {};
      const what = [u ? userLabel(u) : (a.target && !/^[A-Za-z0-9]{20,}$/.test(a.target) ? a.target : ''), det.n ? `${det.n} élément${det.n > 1 ? 's' : ''}` : '', det.title ? `« ${det.title} »` : ''].filter(Boolean).join(' · ');
      return `<div class="tl"><span class="tl-ic t-${tone}"><svg class="ic"><use href="#i-${ic}"/></svg></span><div><b>${esc(label)}</b><p>${esc(what || '—')} · par ${esc((a.byEmail || '').split('@')[0] || '?')}</p></div><time title="${esc(when(a.ts))}">${ago(a.ts)}</time></div>`;
    }).join('') : '<div class="empty">Aucune action enregistrée pour l’instant.</div>';
  }

  /* ---------------- utilisateurs ----------------
     refonte 2026 : lignes compactes (statut + dernière ouverture réunis, spécialités résumées, UID dans la fiche),
     tri par colonne, filtres rapides, actions dans un menu ⋯, fiche complète au clic sur la ligne */
  const usort = { key: 'seen', dir: -1 };
  $('#users-q').addEventListener('input', renderUsers);
  $('#users-f').addEventListener('change', renderUsers);
  $('#users-chips').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; $('#users-f').value = b.dataset.f; renderUsers(); });
  $('#users-tbl thead').addEventListener('click', e => {
    const th = e.target.closest('[data-sort]'); if (!th) return;
    const k = th.dataset.sort; usort.dir = usort.key === k ? -usort.dir : (k === 'name' ? 1 : -1); usort.key = k; renderUsers();
  });
  const userMatches = (p, f, now) => {
    if (f === 'online') return presence(p).on;
    if (f === 'active') return p.lastSeen && now - p.lastSeen < 7 * 86400000;
    if (f === 'key') return hasKey(p.uid);
    if (f === 'nokey') return !hasKey(p.uid);
    if (f === 'disabled') return !!p.disabled;
    if (f === 'plus') return planActive(planOf(p.uid));
    if (f === 'free') return !planActive(planOf(p.uid));
    if (f === 'desktop' || f === 'web') return p.platform === f;
    return true;
  };
  function filteredUsers() {
    const q = $('#users-q').value.trim().toLowerCase(), f = $('#users-f').value, now = Date.now();
    const val = p => usort.key === 'name' ? String(userLabel(p)).toLowerCase() : usort.key === 'docs' ? (+p.nDocs || 0) : usort.key === 'ver' ? String(p.version || '0').split('.').map(n => n.padStart(4, '0')).join('.') : (p.lastSeen || 0);
    return state.profiles.filter(p => {
      if (q && ![p.email, p.pseudo, p.name, p.uid].some(v => String(v || '').toLowerCase().includes(q))) return false;
      return userMatches(p, f, now);
    }).sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * usort.dir || (b.lastSeen || 0) - (a.lastSeen || 0); });
  }
  const keyChip = p => { const a = state.assigned.get(p.uid); const k = a ? keyById(a.keyId) : null; return hasKey(p.uid) ? `<span class="chip ok" title="${esc(mask(a.ai) + ' · ' + (a.model || ''))}">${esc(k ? keyLabel(k) : 'clé hors réservoir')}${a.force ? ' · imposée' : ''}</span>` : a ? '<span class="chip warn" title="Attribution antérieure à 1.28 (clé xAI ou Google) : l’application l’ignore — attribuer un accès Qwen3.8">ancienne clé</span>' : '<span class="muted">—</span>'; };
  const planChip = p => { const pl = planOf(p.uid); return planActive(pl) ? `<span class="chip brand" title="${esc(pl.note || '')}${pl.by ? ' · par ' + esc(pl.by) : ''}"><svg class="ic xs"><use href="#i-crown"/></svg>Alixo+</span><div class="cell-sub">${esc(planLabel(pl))}</div>` : (pl && pl.plus ? '<span class="chip warn" title="Abonnement arrivé à échéance">expiré</span>' : '<span class="muted">Gratuit</span>'); };
  const specChips = (p, max = 2) => { const S = (Array.isArray(p.specialites) ? p.specialites : []).map(s => (Object.hasOwn(SPECS, s) ? SPECS[s] : s)); return S.length ? S.slice(0, max).map(s => `<span class="chip dim">${esc(s)}</span>`).join('') + (S.length > max ? `<span class="chip dim more-chip" title="${esc(S.slice(max).join(', '))}">+${S.length - max}</span>` : '') : '<span class="muted">—</span>'; };
  function renderUsers() {
    const list = filteredUsers(), now = Date.now(), f = $('#users-f').value, latest = state.pub.latestVersion || '';
    $('#users-count').textContent = `${list.length} / ${state.profiles.length}`;
    $$('#users-chips [data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === f); b.querySelector('b').textContent = state.profiles.filter(p => userMatches(p, b.dataset.f, now)).length; });
    $$('#users-tbl th[data-sort]').forEach(th => { th.classList.toggle('sorted', th.dataset.sort === usort.key); th.dataset.dir = usort.dir > 0 ? 'asc' : 'desc'; });
    /* une fiche dont l'affichage échouerait garde une ligne minimale : elle ne prive jamais des autres */
    const line = (p, fn) => { try { return fn(p); } catch (err) { console.warn('Fiche illisible :', p.uid, err); return `<tr data-uid="${esc(p.uid)}"><td colspan="8">${esc(p.uid)} <span class="chip warn">fiche illisible</span></td></tr>`; } };
    $('#users-tbl tbody').innerHTML = list.length ? list.map(u => line(u, p => {
      const isAdm = state.admins.some(x => x.uid === p.uid);
      const pr = presence(p);
      const old = latest && p.version && cmpVer(p.version, latest) < 0;
      return `<tr data-uid="${esc(p.uid)}" class="${p.disabled ? 'off' : ''}">
        <td><div class="u-cell">${avatar(p, 'sm')}<div class="u-txt"><div class="u-main">${esc(userLabel(p) || '—')}${isAdm ? ' <span class="chip brand">admin</span>' : ''}${p.disabled ? ` <span class="chip bad" title="${esc(p.disabledReason || '')}">suspendu</span>` : ''}</div><div class="u-mail">${esc(p.email || p.uid)}</div></div></div></td>
        <td title="${esc(when(p.lastSeen))}"><div class="st-line"><i class="dot ${pr.on ? (pr.cls.includes('idle') ? 'warn' : 'ok') : ''}"></i>${pr.on ? 'En ligne' : (p.lastSeen ? 'Hors ligne' : 'Jamais connecté')}</div><div class="cell-sub">${pr.on ? esc(pr.label.replace('Connecté · ', '')) : ago(p.lastSeen)}</div></td>
        <td><div class="chips">${specChips(p)}</div></td>
        <td>${p.version ? `<span class="chip ${old ? 'warn' : 'dim'}" title="${old ? 'Plus ancienne que la version annoncée ' + esc(latest) : 'À jour'}">${esc(p.version)}</span><div class="cell-sub">${p.platform === 'desktop' ? 'PC' : p.platform === 'web' ? 'Web' : '—'}</div>` : '<span class="muted">—</span>'}</td>
        <td class="num">${esc(p.nDocs ?? '—')}</td>
        <td>${planChip(p)}</td>
        <td>${keyChip(p)}</td>
        <td class="menu-cell"><button class="icon-btn kebab" data-umenu aria-label="Actions" title="Actions"><svg class="ic"><use href="#i-dots"/></svg></button></td></tr>`;
    })).join('') : '<tr><td colspan="8" class="empty">Aucun utilisateur ne correspond.</td></tr>';
    const n = $('#msg-all-n'); if (n) n.textContent = `${list.length} destinataire${list.length > 1 ? 's' : ''}`;
  }

  /* e-mail de service « compte suspendu / réactivé » (serveur billing/, Resend) : le serveur vérifie que l'appelant est
     administrateur, relit profiles/{uid}.disabled et l'adresse du compte, et n'envoie la réactivation que si la suspension
     avait été annoncée par e-mail. → 'sent' (parti ou déjà parti), 'none' (rien à annoncer), 'noserver' (serveur d'e-mails
     non configuré), 'fail' */
  async function notifyAccount(uid) {
    const api = String(state.pub.billingApi || (window.ALIXO_BILLING && window.ALIXO_BILLING.api) || '').trim().replace(/\/+$/, '');
    if (!me || !/^https:\/\//.test(api)) return 'noserver';
    try {
      const res = await fetch(api + '/api/mail/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: await me.getIdToken(), uid }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { console.warn('E-mail de compte :', res.status, j.error || ''); return 'fail'; }
      return j.sent || j.already ? 'sent' : j.skipped === 'no_suspension' ? 'none' : 'fail';
    } catch (err) { console.warn('E-mail de compte :', err && err.message); return 'fail'; }
  }
  /* actions sur un compte (menu ⋯, fiche) */
  async function userAction(act, p) {
    const uid = p.uid;
    if (act === 'card') return openUserCard(p);
    if (act === 'key') return openAssignModal(p);
    if (act === 'plan') return openPlanModal(p);
    if (act === 'storage') return openStorageModal(p);
    if (act === 'msg') return openMsgModal(p);
    if (act === 'copy-mail' || act === 'copy-uid') { try { await navigator.clipboard.writeText(act === 'copy-uid' ? uid : p.email || ''); toast(act === 'copy-uid' ? 'UID copié' : 'E-mail copié'); } catch { /* presse-papiers indisponible */ } return; }
    /* échec de l'e-mail : prévenir l'administrateur assez longtemps pour qu'il écrive lui-même à l'utilisateur */
    const mailFail = (what, r) => toast(r === 'noserver' ? `${what}. Serveur d’e-mails non configuré : prévenez l’utilisateur vous-même (${p.email || p.uid}).` : `${what}. L’e-mail n’a pas pu partir : prévenez l’utilisateur vous-même (${p.email || p.uid}).`, 8000);
    if (act === 'disable') {
      /* exposé des motifs (DSA art. 17) : motif obligatoire, règle concernée et origine de la décision ; l'utilisateur est
         toujours prévenu par e-mail */
      modal(`<h3>Suspendre ${esc(p.email || p.uid)}</h3><p class="muted">L’application affichera « Accès suspendu » à sa prochaine synchronisation ; ses cours restent sur ses appareils. L’utilisateur reçoit un e-mail qui reprend le motif, la règle concernée et l’origine de la décision.</p>
        <label class="field">Motif (obligatoire, affiché à l’utilisateur et repris dans l’e-mail)<textarea id="dis-reason" maxlength="500" required placeholder="Ex. compte partagé entre plusieurs personnes, contactez…"></textarea></label>
        <label class="field">Règle des conditions d’utilisation concernée (facultatif)<input id="dis-rule" maxlength="200" placeholder="Ex. article 4 — un compte par personne"></label>
        <label class="field">Origine de la décision<select id="dis-origin"><option value="team">Vérification de l’équipe</option><option value="report">Signalement</option></select></label>
        <p class="note bad" id="dis-err" hidden>Indiquez le motif de la suspension.</p>
        <div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn danger ghost" id="dis-ok">Suspendre et prévenir par e-mail</button></div>`, (c, close) => {
        const ok = c.querySelector('#dis-ok');
        ok.onclick = async () => {
          const reason = c.querySelector('#dis-reason').value.trim(), rule = c.querySelector('#dis-rule').value.trim(), origin = c.querySelector('#dis-origin').value === 'report' ? 'report' : 'team';
          if (!reason) { c.querySelector('#dis-err').hidden = false; c.querySelector('#dis-reason').focus(); return; }
          ok.disabled = true;
          try { await db.collection('profiles').doc(uid).set({ disabled: true, disabledReason: reason, disabledRule: rule || FV.delete(), disabledOrigin: origin, disabledAt: Date.now() }, { merge: true }); }
          catch (err) { ok.disabled = false; toast('Suspension impossible : ' + err.message, 8000); return; }
          audit('user.suspend', uid, { reason, rule, origin }); close();
          toast('Compte suspendu — envoi de l’e-mail…', 8000);
          const r = await notifyAccount(uid);
          if (r === 'sent') toast('Compte suspendu, utilisateur prévenu par e-mail'); else mailFail('Compte suspendu', r);
        };
      });
      return;
    }
    if (act === 'enable') {
      await db.collection('profiles').doc(uid).set({ disabled: false, disabledReason: FV.delete(), disabledAt: FV.delete(), disabledRule: FV.delete(), disabledOrigin: FV.delete() }, { merge: true }); audit('user.enable', uid);
      /* e-mail de réactivation par défaut (envoyé seulement si la suspension avait été annoncée) */
      const r = await notifyAccount(uid);
      if (r === 'sent') toast('Compte réactivé, utilisateur prévenu par e-mail'); else if (r === 'none') toast('Compte réactivé'); else mailFail('Compte réactivé', r);
    }
  }
  const menuItems = p => [
    ['card', 'user', 'Ouvrir la fiche'], ['msg', 'chat', 'Envoyer un message'], null,
    ['plan', 'crown', planActive(planOf(p.uid)) ? 'Prolonger ou retirer Alixo+' : 'Activer Alixo+'], ['key', 'spark', 'Accès IA…'], ['storage', 'hdd', 'Stockage'], null,
    ['copy-mail', 'copy', 'Copier l’e-mail'], ['copy-uid', 'copy', 'Copier l’UID'], null,
    p.disabled ? ['enable', 'check', 'Réactiver le compte'] : ['disable', 'ban', 'Suspendre le compte', 'danger']
  ];
  let menuFor = null;
  function closeMenu() { $('#umenu').hidden = true; menuFor = null; $$('.kebab.open').forEach(b => b.classList.remove('open')); }
  function openMenu(btn, p) {
    if (menuFor === p.uid) return closeMenu();
    closeMenu(); menuFor = p.uid; btn.classList.add('open');
    const m = $('#umenu');
    m.innerHTML = `<div class="dmenu-head">${avatar(p, 'sm')}<div><b>${esc(userLabel(p))}</b><span>${esc(p.email || p.uid)}</span></div></div>` + menuItems(p).map(it => it ? `<button role="menuitem" data-mact="${it[0]}" class="${it[3] || ''}"><svg class="ic"><use href="#i-${it[1]}"/></svg>${esc(it[2])}</button>` : '<hr>').join('');
    m.hidden = false;
    if (matchMedia('(max-width: 760px)').matches) { m.style.left = m.style.top = ''; return; }   /* téléphone : feuille en bas (admin.css) */
    const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
    m.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  }
  $('#umenu').addEventListener('click', e => { const b = e.target.closest('[data-mact]'); if (!b) return; const p = state.profiles.find(x => x.uid === menuFor); closeMenu(); if (p) userAction(b.dataset.mact, p); });
  document.addEventListener('click', e => { if (!$('#umenu').hidden && !e.target.closest('#umenu, [data-umenu]')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('scroll', () => {
    /* le focus posé sur un bouton « ⋯ » du tableau d'usage peut faire défiler sa carte de quelques pixels : ce défilement-là ne ferme pas le menu qui vient de s'ouvrir */
    if (performance.now() - (aiOpenMenu.at || 0) < 250) return;
    if (!matchMedia('(max-width: 760px)').matches) closeMenu();
  }, true);
  window.addEventListener('resize', closeMenu);
  $('#users-tbl').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-uid]'); if (!tr) return;
    const p = state.profiles.find(x => x.uid === tr.dataset.uid); if (!p) return;
    const k = e.target.closest('[data-umenu]'); if (k) { e.stopPropagation(); return openMenu(k, p); }
    if (e.target.closest('a, button, .chip[title]') && !e.target.closest('td:first-child')) return;
    if (getSelection && String(getSelection())) return;   /* sélection de texte : pas d'ouverture */
    openUserCard(p);
  });

  /* fiche utilisateur : tout ce qu'on sait du compte + les actions */
  function openUserCard(p) {
    const pr = presence(p), pl = planOf(p.uid), a = state.assigned.get(p.uid), st = p.storage || null;
    const isAdm = state.admins.some(x => x.uid === p.uid);
    const row = (l, v) => `<div class="kv"><span>${l}</span><div>${v}</div></div>`;
    modal(`<div class="ucard-head">${avatar(p)}<div class="u-txt"><h3>${esc(userLabel(p) || '—')}</h3><div class="u-mail">${esc(p.email || '')}${p.pseudo ? ' · @' + esc(p.pseudo) : ''}</div><div class="chips">${isAdm ? '<span class="chip brand">admin</span>' : ''}${p.disabled ? '<span class="chip bad">suspendu</span>' : '<span class="chip ok">actif</span>'}${planActive(pl) ? '<span class="chip brand">Alixo+</span>' : ''}</div></div></div>
      ${p.disabled && p.disabledReason ? `<p class="note bad">Motif de suspension : ${esc(p.disabledReason)}</p>` : ''}
      <div class="kvs">
        ${row('Statut', `<span class="st-line"><i class="dot ${pr.on ? (pr.cls.includes('idle') ? 'warn' : 'ok') : ''}"></i>${esc(pr.label)}</span>`)}
        ${row('Dernière ouverture', esc(when(p.lastSeen)))}
        ${row('Version', p.version ? `${esc(p.version)} · ${p.platform === 'desktop' ? 'PC' : p.platform === 'web' ? 'web' : '?'}` : '—')}
        ${row('Spécialités', `<div class="chips">${specChips(p, 99)}</div>`)}
        ${row('Séances', esc(p.nDocs ?? '—'))}
        ${row('Stockage', st ? `${fmtBytes(st.total)} <span class="muted small">(${esc(st.nFiles ?? 0)} fichier${(st.nFiles || 0) > 1 ? 's' : ''})</span>` : '<span class="muted">non mesuré</span>')}
        ${row('Formule', (planActive(pl) ? `Alixo+ · ${esc(planLabel(pl))}${pl.note ? `<div class="cell-sub">${esc(pl.note)}</div>` : ''}` : pl && pl.plus ? 'Alixo+ expiré' : 'Gratuite') + (pl && pl.stripe && pl.stripe.customerId ? `<div class="cell-sub">Stripe : ${esc(pl.stripe.status || '')}${pl.stripe.cancelAtPeriodEnd ? ', résiliation programmée' : ''} · <a href="https://dashboard.stripe.com/customers/${esc(pl.stripe.customerId)}" target="_blank" rel="noopener">fiche client</a></div>` : ''))}
        ${row('Accès IA', keyChip(p) + (a && a.note ? `<div class="cell-sub">${esc(a.note)}</div>` : ''))}
        ${row('UID', `<code class="key-mask" data-copy-uid>${esc(p.uid)}</code>`)}
      </div>
      <div class="ucard-acts"><button class="btn" data-cact="msg"><svg class="ic"><use href="#i-chat"/></svg>Message</button><button class="btn ghost" data-cact="plan"><svg class="ic"><use href="#i-crown"/></svg>Alixo+</button><button class="btn ghost" data-cact="key"><svg class="ic"><use href="#i-spark"/></svg>Accès IA</button>${p.disabled ? '<button class="btn ghost" data-cact="enable"><svg class="ic"><use href="#i-check"/></svg>Réactiver</button>' : '<button class="btn ghost danger" data-cact="disable"><svg class="ic"><use href="#i-ban"/></svg>Suspendre</button>'}</div>
      <div class="modal-foot"><button class="btn ghost" data-close>Fermer</button></div>`, (c, close) => {
      c.classList.add('ucard');
      c.querySelector('[data-copy-uid]').onclick = () => userAction('copy-uid', p);
      c.querySelectorAll('[data-cact]').forEach(b => b.onclick = () => { const act = b.dataset.cact; if (act === 'enable') close(); userAction(act, p); });
    });
  }
  $('#users-csv').addEventListener('click', () => {
    const rows = [['uid', 'email', 'nom', 'pseudo', 'specialites', 'statut', 'derniere_ouverture', 'version', 'plateforme', 'seances', 'cle_ia', 'alixo_plus', 'alixo_plus_fin', 'suspendu']].concat(filteredUsers().map(p => { const pl = planOf(p.uid); return [p.uid, p.email || '', p.name || '', p.pseudo || '', p.specialites.join('|'), presence(p).label, p.lastSeen ? new Date(p.lastSeen).toISOString() : '', p.version || '', p.platform || '', p.nDocs ?? '', state.assigned.has(p.uid) ? 'oui' : 'non', planActive(pl) ? 'oui' : 'non', planActive(pl) && pl.until ? new Date(+pl.until).toISOString() : '', p.disabled ? 'oui' : 'non']; }));
    const csv = rows.map(r => r.map(csvCell).join(';')).join('\n');
    audit('users.csv', '', { n: rows.length - 1 });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = `alixo-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  });
  /* ---------------- Alixo+ (1.16) : activer / prolonger / retirer ---------------- */
  function openPlanModal(p) {
    const cur = planOf(p.uid);
    const on = planActive(cur);
    const base = on && cur.until ? +cur.until : Date.now();
    modal(`<h3>Alixo+ de ${esc(p.email || p.uid)}</h3>
      ${cur && cur.by === 'stripe' ? `<p class="muted"><b>Abonnement Stripe</b> (${esc(cur.note || '')}${cur.stripe && cur.stripe.status ? ', ' + esc(cur.stripe.status) : ''}) : il se gère dans <a href="https://dashboard.stripe.com/${cur.stripe && cur.stripe.subscriptionId ? 'subscriptions/' + esc(cur.stripe.subscriptionId) : 'subscriptions'}" target="_blank" rel="noopener">Stripe</a> (remboursement, résiliation). Une durée posée ici sera remplacée au prochain événement Stripe ; « Retirer » n’arrête pas le prélèvement.</p>` : ''}
      <p class="muted">${on ? `Alixo+ est actif (${esc(planLabel(cur))}${cur.since ? ', depuis le ' + when(cur.since) : ''}). Une nouvelle durée <b>prolonge</b> à partir de la fin actuelle.` : 'Ouvre tous les thèmes, l’IA, les tâches et le stockage au-delà de 1 Go sur ce compte, sur tous ses appareils, dès sa prochaine synchronisation.'}</p>
      <label class="field">Durée<select id="pl-dur"><option value="1">1 mois</option><option value="3">3 mois</option><option value="6">6 mois</option><option value="12" selected>12 mois</option><option value="0">Sans fin</option><option value="custom">Jusqu’à une date…</option></select></label>
      <label class="field" id="pl-until-w" hidden>Fin<input id="pl-until" type="date" value="${on && cur.until ? new Date(+cur.until).toISOString().slice(0, 10) : ''}"></label>
      <label class="field">Note (montrée à l’utilisateur)<input id="pl-note" maxlength="140" placeholder="Ex. Merci pour votre soutien !" value="${esc(cur ? cur.note || '' : '')}"></label>
      <div class="modal-foot">${on || (cur && cur.plus) ? '<button class="btn ghost danger" id="pl-rm">Retirer Alixo+</button>' : ''}<button class="btn ghost" data-close>Annuler</button><button class="btn" id="pl-ok">${on ? 'Prolonger' : 'Activer Alixo+'}</button></div>`, (c, close) => {
      const sel = c.querySelector('#pl-dur'), uw = c.querySelector('#pl-until-w');
      const sync = () => { uw.hidden = sel.value !== 'custom'; }; sel.onchange = sync; sync();
      const rm = c.querySelector('#pl-rm');
      if (rm) rm.onclick = async () => { await db.collection('plans').doc(p.uid).delete(); audit('plan.remove', p.uid); close(); toast('Alixo+ retiré'); };
      c.querySelector('#pl-ok').onclick = async () => {
        let until = 0;
        if (sel.value === 'custom') { const v = c.querySelector('#pl-until').value; if (!v) { toast('Indiquez la date de fin'); return; } until = new Date(v + 'T23:59:59').getTime(); if (until < Date.now()) { toast('La date de fin est déjà passée'); return; } }
        else if (+sel.value > 0) { const d = new Date(base); d.setMonth(d.getMonth() + +sel.value); until = d.getTime(); }
        await db.collection('plans').doc(p.uid).set({ plus: true, until, since: on && cur.since ? cur.since : Date.now(), updatedAt: Date.now(), by: me.email || me.uid, note: c.querySelector('#pl-note').value.trim(), email: p.email || '' });
        audit('plan.set', p.uid, { until });
        close(); toast(until ? `Alixo+ actif jusqu’au ${new Date(until).toLocaleDateString('fr-FR')}` : 'Alixo+ actif sans fin');
      };
    });
  }
  async function openStorageModal(p) {
    /* 1.26 : tailles déclarées par l'application (profiles/{uid}.storage) — le panneau ne lit plus users/{uid} */
    const st = p.storage || null;
    modal(`<h3>Stockage de ${esc(p.email || p.uid)}</h3><div id="st-body" class="storage">${st
      ? `<p><b>${fmtBytes(st.total)}</b> dans la base (${((st.total || 0) / 1073741824).toFixed(3).replace('.', ',')} Go)</p><p>Cours : <b>${esc(st.nDocs ?? '—')}</b> séances · ${fmtBytes(st.docs)}<br>Images : ${fmtBytes(st.imgs)}<br>Fichiers : <b>${esc(st.nFiles ?? '—')}</b> · ${fmtBytes(st.files)}</p><p class="muted small">Tailles calculées par l’application le ${when(st.at)}. Le contenu des cours n’est pas accessible depuis le panneau.</p>`
      : '<p class="muted">Pas encore de mesure : l’application (1.26 ou plus récente) envoie les tailles à sa prochaine ouverture.</p>'}</div><div class="modal-foot"><button class="btn ghost" data-close>Fermer</button></div>`);
  }


  /* ---------------- IA : AlixoAI en ligne (Worker alixo-ai, dossier ai/) ----------------
     Vue « IA » : état du service, mode Claude / IA locale, arrêt d'urgence, plafond, budget du mois (GET /admin/summary),
     usage du jour par compte (GET /admin/usage?day=), comptes bloqués, effacement des données d'usage (POST /admin/erase),
     journal du serveur (GET /admin/audit).
     Réglages : POST /admin/config avec UN seul champ ({ mode } | { halt } | { capUsd } | { spendLimitConfirmed } |
     { unblock }). Les réactivations et l'effacement exigent une connexion de moins de 5 minutes (401 reauth → fenêtre de
     reconnexion puis nouvel essai).
     Le Worker est appelé avec le jeton Firebase de l'administrateur. Son adresse est ÉPINGLÉE dans le code livré :
     AI_HOSTS, liste exacte d'URL, la même que dans app/js/aicloud.js et app/js/cloudconfig.js. config/public.aiApi ne
     sert qu'à choisir une adresse de cette liste : un compte administrateur compromis peut couper le service ou choisir
     une autre adresse de la liste, pas envoyer ce jeton ailleurs. À RENSEIGNER AU DÉPLOIEMENT ; liste vide : vue inactive.
     Développement : un Worker local déclaré dans firebase-config.js (ALIXO_AI.api), seulement quand ce panneau est
     lui-même servi depuis localhost.
     Tout ce qui vient du Worker ou de Firestore est inséré par textContent ; les montants (nano-dollars) sont convertis
     en nombres avant affichage. L'e-mail d'un compte ne s'affiche que sur action (menu « ⋯ »), et la consultation est
     inscrite au journal. Les anciennes collections keys/{uid} et config/aikeys ne servent pas ici. */
  const AI_HOSTS = Object.freeze(['https://alixo-ai.fayzekadox19.workers.dev']);
  const aiS = { summary: null, usage: null, day: '', loading: false, err: '', at: 0, emails: new Set(), month: null, days: new Map(), ready: false, base: '', busy: false, sort: { key: 'spent', dir: -1 }, audit: null, auditErr: '' };
  let aiMenuUid = null;   // compte dont le menu « ⋯ » du tableau d'usage est ouvert
  const aiTidy = u => String(u || '').trim().replace(/\/+$/, '');
  const aiDevApi = () => { const loc = aiTidy(window.ALIXO_AI && window.ALIXO_AI.api); let dev = false; try { dev = /^(localhost|127\.0\.0\.1)$/.test(location.hostname); } catch { /* */ } return dev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(loc) ? loc : ''; };
  const aiBase = () => {
    const pub = aiTidy(state.pub.aiApi);
    if (AI_HOSTS.includes(pub)) return pub;
    const loc = aiTidy(window.ALIXO_AI && window.ALIXO_AI.api);
    return aiDevApi() || (AI_HOSTS.includes(loc) ? loc : AI_HOSTS[0] || '');
  };
  const AI_NO_API = 'Aucune adresse de serveur IA utilisable : elle doit figurer dans la liste AI_HOSTS de l’application et de ce panneau (à renseigner au déploiement). AlixoAI en ligne reste inactive.';
  const AI_ERR = {
    reauth: 'Reconnectez-vous pour confirmer cette action.', admin: 'Réservé aux administrateurs.', origin: 'Ce panneau n’est pas autorisé par le serveur IA (ADMIN_ORIGINS du Worker).',
    rate: 'Trop de demandes : réessayez dans une minute.', auth: 'Session expirée : reconnectez-vous.', spend_limit_unconfirmed: 'Confirmez d’abord la limite de dépense réglée dans la Console Anthropic (case « Avant d’ouvrir Claude »).',
    ai_off: 'Le serveur IA n’est pas prêt (clé Anthropic, registre ou configuration).', bad_request: 'Demande refusée par le serveur IA.', not_found: 'Cette fonction n’existe pas sur le serveur IA déployé (version plus ancienne ?).'
  };
  async function aiCall(method, path, body) {
    const base = aiBase();
    if (!base) { const e = new Error(AI_NO_API); e.code = 'no_api'; throw e; }
    const headers = { authorization: 'Bearer ' + await me.getIdToken() };
    if (body) headers['content-type'] = 'application/json';
    let res;
    try { res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }); }
    catch { const e = new Error('Serveur IA injoignable (hors ligne, ou origine de ce panneau non autorisée par le Worker).'); e.code = 'network'; throw e; }
    let j; try { j = await res.json(); } catch { j = {}; }
    if (!res.ok) { const code = j && typeof j.code === 'string' ? j.code : ''; const e = new Error(AI_ERR[code] || `Le serveur IA a répondu ${res.status}.`); e.code = code; e.status = res.status; throw e; }
    return j && typeof j === 'object' ? j : {};
  }
  /* nombres venus du Worker : toujours convertis (jamais insérés tels quels) */
  const aiN = v => (Number.isFinite(+v) && +v >= 0 ? +v : 0);
  const aiUsd = n => (aiN(n) / 1e9).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: aiN(n) > 0 && aiN(n) < 1e8 ? 4 : 2 }) + ' $';
  const aiPct = (a, b) => (aiN(b) > 0 ? Math.min(999, Math.round(aiN(a) * 1000 / aiN(b)) / 10) : 0);
  const aiPctTxt = v => String(v).replace('.', ',') + ' %';
  const AI_HALT = { admin: 'arrêt décidé par un administrateur', cost_overrun: 'coût réel supérieur à la somme réservée', model_mismatch: 'modèle inattendu dans une réponse', input_too_large: 'entrée de plus de 100 000 tokens', spend_limit: 'limite de dépense atteinte chez Anthropic', billing: 'problème de facturation chez Anthropic', auth: 'clé Anthropic refusée', permission: 'accès refusé par Anthropic', usage_unreadable: 'décompte de tokens illisible dans une réponse (comptée au pire cas)' };
  /* mode « Claude » choisi mais service fermé côté Worker : motif court (l'état en tête de carte ne dit pas « En service »).
     '' : rien ne l'empêche. Un arrêt (halted) est traité à part. */
  const aiDownWhy = s => (!s || s.mode !== 'claude' ? '' : s.kill ? 'arrêt forcé sur le Worker (AI_KILL = 1)' : s.keyReady === false ? 'clé Anthropic absente du Worker' : !(aiN(s.capN) > 0) ? 'plafond du mois à 0 $' : '');
  const aiTone = p => (p >= 95 ? 'danger' : p >= 80 ? 'high' : p >= 50 ? 'warn' : 'ok');
  const aiToday = () => new Date().toISOString().slice(0, 10);
  const aiPut = (sel, t, cls) => { const m = $(sel); m.textContent = t || ''; m.className = m.className.split(' ').filter(c => c && c !== 'ok' && c !== 'err').concat(cls ? [cls] : []).join(' '); };
  const aiSetMsg = (t, cls) => aiPut('#ai-msg', t, cls);
  /* messages du tableau d'usage : sous son en-tête, pas dans la carte « Moteur » */
  const aiUseMsg = (t, cls) => aiPut('#ai-usemsg', t, cls);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  /* dates : « 4 déc. », « 00:02 », jour UTC en toutes lettres, « 1er » */
  const aiFirst = t => String(t).replace(/^(\D*)1 /, '$11er ');
  const aiDayShort = t => aiFirst(new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }));
  const aiHm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const aiUtc = (day, o) => aiFirst(new Date(day + 'T00:00:00Z').toLocaleDateString('fr-FR', Object.assign({ timeZone: 'UTC' }, o)));
  const aiMonthName = m => (/^\d{4}-\d{2}/.test(String(m || '')) ? new Date(String(m).slice(0, 7) + '-01T00:00:00Z').toLocaleDateString('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' }) : '—');
  const aiStamp = at => { const t = typeof at === 'number' ? at : Date.parse(String(at || '')); return Number.isFinite(t) && t > 0 ? t : 0; };

  /* carte du tableau de bord (renderDash) */
  function aiDashTile(mini) {
    const s = aiS.summary;
    if (!s) return mini('gray', 'spark', '—', aiBase() ? 'AlixoAI en ligne : chargement…' : 'AlixoAI en ligne : non configurée', 'data-goto="keys" role="button" tabindex="0"');
    const p = aiPct(aiN(s.spentN) + aiN(s.reservedN), s.capN);
    const down = !s.halted && !!aiDownWhy(s);
    const lab = s.halted ? 'AlixoAI en ligne : arrêtée' : down ? 'AlixoAI en ligne : indisponible' : s.mode === 'claude' ? 'Budget AlixoAI du mois (Claude)' : 'Budget AlixoAI du mois (IA locale)';
    return mini(s.halted || down || p >= 95 ? 'red' : p >= 50 ? 'amber' : 'green', 'spark', aiPctTxt(p), lab, 'data-goto="keys" role="button" tabindex="0"');
  }

  function aiRender() {
    const s = aiS.summary; const base = aiBase();
    const warns = []; const warn = (t, cls) => warns.push([t, cls || '']);
    $('#ai-stamp').textContent = aiS.at ? 'Mis à jour à ' + aiHm(aiS.at) : '';
    if (!base) warn(AI_NO_API);
    else if (aiS.err) warn(aiS.err, 'bad');
    const halted = !!(s && s.halted); const busy = !!aiS.busy;
    const chip = $('#ai-chip');
    /* « Claude » choisi mais rien ne peut partir (AI_KILL, clé absente, plafond à 0 $) : l'état réel, pas « En service » */
    const downWhy = halted ? '' : aiDownWhy(s);
    chip.textContent = !s ? '—' : halted ? 'Arrêtée' : downWhy ? 'Indisponible' : s.mode === 'claude' ? 'Claude' : 'IA locale';
    /* ligne d'état, en tête de la carte « Moteur » */
    const haltAt = s ? aiStamp(s.haltAt) : 0;
    const stTxt = !s ? (base ? (aiS.loading ? 'Chargement…' : '—') : 'Serveur IA non configuré.')
      : halted ? `Arrêt d’urgence actif${haltAt ? ` depuis le ${aiDayShort(haltAt)} à ${aiHm(haltAt)}` : ''} : aucune demande ne part en ligne.`
        : downWhy ? `Indisponible : ${downWhy}. Aucune demande ne part en ligne.`
          : s.mode === 'claude' ? 'En service : les comptes ayant donné leur accord utilisent Claude.' : 'IA locale : aucune demande ne part en ligne.';
    if ($('#ai-statustxt').textContent !== stTxt) $('#ai-statustxt').textContent = stTxt;
    $('#ai-statusdot').className = 'dot' + (!s ? '' : halted || downWhy ? ' bad' : s.mode === 'claude' ? ' ok' : '');
    $('#ai-status').dataset.state = !s ? '' : halted ? 'halted' : downWhy ? 'down' : s.mode === 'claude' ? 'claude' : 'local';
    /* avant d'ouvrir Claude : confirmation de la limite de dépense (remplacée par une ligne une fois faite) */
    const confirmed = !!(s && s.spendLimitConfirmed === true);
    const box = $('#ai-spendok'); if (confirmed) box.checked = true; box.disabled = !s || busy || confirmed;
    $('#ai-prehead').hidden = confirmed; $('#ai-spendlab').hidden = confirmed; $('#ai-spenddone').hidden = !confirmed;
    /* bascule : grisée pendant un arrêt (le mode choisi reste en mémoire, il reprendra à la levée) et pendant un envoi */
    const seg = $('#ai-mode');
    if (halted) seg.title = 'Mode au moment de l’arrêt : ' + (s.mode === 'claude' ? 'Claude' : 'IA locale'); else seg.removeAttribute('title');
    $$('#ai-mode [data-aimode]').forEach(b => {
      const on = !!s && !halted && s.mode === b.dataset.aimode; const locked = b.dataset.aimode === 'claude' && !!s && !confirmed && !on;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      b.disabled = !s || busy || halted || locked;
      if (locked) { b.title = $('#ai-claudewhy').textContent; b.setAttribute('aria-describedby', 'ai-claudewhy'); } else { b.removeAttribute('title'); b.removeAttribute('aria-describedby'); }
    });
    $('#ai-halt').hidden = halted; $('#ai-halt').disabled = !s || busy;
    $('#ai-resume').hidden = !halted; $('#ai-resume').disabled = busy;
    $('#ai-capsave').disabled = !s || busy;
    $('#ai-enginecard').setAttribute('aria-busy', String(busy));
    if (s && document.activeElement !== $('#ai-cap')) $('#ai-cap').value = (aiN(s.capN) / 1e9).toFixed(2);
    if (s) {
      if (halted) warn(`AlixoAI en ligne est arrêtée : ${AI_HALT[s.haltReason] || 'motif inconnu'}${haltAt ? ' (' + when(haltAt) + ')' : ''}. Tant que l’arrêt n’est pas levé, tous les comptes utilisent l’IA sur leur ordinateur.`, 'bad');
      if (s.kill) warn('AI_KILL = 1 dans wrangler.toml : le Worker refuse tout, quel que soit le mode choisi ici.', 'bad');
      if (s.keyReady === false) warn('Clé Anthropic absente du Worker (wrangler secret put ANTHROPIC_API_KEY) : aucune demande ne peut aboutir.', 'bad');
      if (s.configured === false) warn('Service jamais activé : choisissez « Claude » pour l’ouvrir (fermé par défaut).');
      if (!confirmed && s.mode !== 'claude') warn('Avant de choisir « Claude », confirmez la limite de dépense réglée dans la Console Anthropic (case « Avant d’ouvrir Claude »).');
    }
    /* bandeau : réécrit seulement si son contenu change (zone role="alert" : pas de relecture à chaque rafraîchissement) */
    const alert = $('#ai-alert'); const sig = JSON.stringify(warns);
    if (alert.dataset.sig !== sig) {
      alert.dataset.sig = sig; alert.textContent = ''; alert.className = 'ai-alert' + (warns.some(w => w[1] === 'bad') ? ' bad' : ''); alert.hidden = !warns.length;
      for (const w of warns) alert.appendChild(el('p', '', w[0]));
    }
    /* jauge du mois */
    const spent = s ? aiN(s.spentN) : 0, res = s ? aiN(s.reservedN) : 0, pess = s ? Math.min(spent, aiN(s.pessimisticN)) : 0, cap = s ? aiN(s.capN) : 0;
    const p = aiPct(spent + res, cap); const g = $('#ai-gauge');
    g.dataset.tone = aiTone(p);
    const w = v => (cap > 0 ? Math.min(100, v * 100 / cap) : 0);
    g.querySelector('.g-spent').style.width = w(spent - pess) + '%'; g.querySelector('.g-pess').style.width = w(pess) + '%'; g.querySelector('.g-res').style.width = Math.min(100 - w(spent), w(res)) + '%';
    g.setAttribute('aria-label', s ? `Budget du mois : ${aiPctTxt(p)} du plafond engagés` : 'Budget du mois');
    $('#ai-pct').textContent = s ? aiPctTxt(p) : '—'; $('#ai-pct').dataset.tone = aiTone(p);
    $('#ai-spent').textContent = s ? `${aiUsd(spent + res)} engagés sur ${aiUsd(cap)}` : '';
    $('#ai-month').textContent = s ? aiMonthName(s.month) : '—';
    $('#ai-l-spent').textContent = s ? aiUsd(spent) : '—'; $('#ai-l-pess').textContent = s ? aiUsd(pess) : '—'; $('#ai-l-res').textContent = s ? aiUsd(res) : '—';
    const dp = s ? aiPct(s.daySpentN, s.dayCapN) : 0;
    $('#ai-dayv').textContent = s ? `${aiUsd(s.daySpentN)} sur ${aiUsd(s.dayCapN)} (${aiPctTxt(dp)} du plafond quotidien)` : '—';
    $('#ai-daybar').style.width = Math.min(100, dp) + '%'; $('#ai-daybar').dataset.tone = aiTone(dp);
    /* chiffres du mois */
    const st = $('#ai-stats'); st.textContent = '';
    const stat = (label, value, sub, tone) => { const d = el('div', 'ai-stat' + (tone ? ' ' + tone : '')); d.appendChild(el('span', '', label)); d.appendChild(el('b', '', value)); if (sub) d.appendChild(el('small', '', sub)); st.appendChild(d); };
    if (!s) st.appendChild(el('div', 'empty', base ? (aiS.loading ? 'Chargement…' : 'Aucune donnée.') : 'Serveur IA non configuré.'));
    else {
      const hk = s.haiku || {}, sn = s.sonnet || {}; const tot = aiN(hk.spentN) + aiN(sn.spentN);
      const pj = aiPct(s.projectionN, cap);
      stat('Projection de fin de mois', aiUsd(s.projectionN), `${aiPctTxt(pj)} du plafond, au rythme actuel`, pj >= 95 ? 'bad' : pj >= 80 ? 'warn' : '');
      stat('Haiku', aiUsd(hk.spentN), `${nf(aiN(hk.calls))} appels · ${aiPctTxt(aiPct(hk.spentN, tot))} du coût`);
      stat('Sonnet', aiUsd(sn.spentN), `${nf(aiN(sn.calls))} appels · ${aiPctTxt(aiPct(sn.spentN, tot))} du coût`);
      stat('Utilisateurs actifs', nf(aiN(s.activeUsers)), `${nf(aiN(s.calls))} appels ce mois-ci`);
      const ua = aiStamp(s.usersAt); const np = aiN(s.plusCount);
      stat('Comptes pris en compte', nf(aiN(s.users)), `${nf(np)} abonné${np > 1 ? 's' : ''} Alixo+ × 1,3 (marge de prudence) · ${ua ? `décompte du ${aiDayShort(ua)}, ${aiHm(ua)}${s.usersStale ? ' — périmé, valeur prudente appliquée' : ''}` : 'jamais compté : valeur prudente appliquée'}`, s.usersStale || !ua ? 'warn' : '');
      stat('Quota par compte', aiUsd(s.envelopeN) + ' / mois', `${aiUsd(s.dailyN)} par jour`);
      /* part du plafond ouverte aux comptes gratuits : absente d'un Worker antérieur à l'offre gratuite */
      if (typeof s.freeSpentN === 'number' && typeof s.freeCapN === 'number') {
        const fp = aiPct(s.freeSpentN, s.freeCapN);
        const fd = aiPct(s.freeDaySpentN, s.freeDayCapN), ft = Math.max(fp, fd);      // l'alerte suit la part la plus entamée, mois ou jour
        stat('Comptes gratuits', aiUsd(s.freeSpentN), `${aiPctTxt(fp)} de leur part du mois (${aiUsd(s.freeCapN)}) · ${aiPctTxt(fd)} de celle du jour (${aiUsd(s.freeDayCapN)})`, ft >= 95 ? 'bad' : ft >= 80 ? 'warn' : '');
      }
      const an = typeof s.usageAnomalies === 'number' ? s.usageAnomalies : typeof s.anomalies === 'number' ? s.anomalies : s.anomalies && typeof s.anomalies === 'object' ? aiN(s.anomalies.count !== undefined ? s.anomalies.count : s.anomalies.total) : aiN(s.anomalyCount);
      const pr = aiN(s.pendingReservations);
      stat('Anomalies', nf(aiN(an)), s.ledgerUnreadable === true ? 'registre illisible : service refusé par prudence' : pr ? `${nf(pr)} demande${pr > 1 ? 's' : ''} en cours` : 'aucune demande en cours', aiN(an) > 0 || s.ledgerUnreadable === true ? 'bad' : '');
    }
    /* comptes bloqués (liste d'uid ou de { uid, reason, at }) */
    const bl = s && Array.isArray(s.blocked) ? s.blocked : s && Array.isArray(s.blockedUsers) ? s.blockedUsers : [];
    const be = s ? aiN(s.blockedErased) : 0;
    const bc = $('#ai-blocked'); bc.textContent = ''; $('#ai-blockedcard').hidden = !bl.length && !be;
    for (const b of bl.slice(0, 200)) {
      const uid = String(typeof b === 'string' ? b : (b && b.uid) || '').slice(0, 128); if (!uid) continue;
      const row = el('div', 'ai-brow'); const who = el('div', 'who'); who.appendChild(el('b', 'u-sub', uid));
      const why = b && typeof b === 'object' ? [b.reason ? String(b.reason).slice(0, 80) : '', b.at ? when(aiN(b.at)) : ''].filter(Boolean).join(' · ') : '';
      if (why) who.appendChild(el('span', 'muted small', why));
      const un = el('button', 'btn ghost', 'Débloquer'); un.type = 'button'; un.dataset.unblock = uid; un.disabled = busy;
      row.appendChild(who); row.appendChild(un); bc.appendChild(row);
    }
    /* comptes bloqués dont les données d'usage ont été effacées depuis : le serveur garde leur blocage sous une empreinte */
    if (be > 0) bc.appendChild(el('p', 'muted small ai-berased', `${nf(be)} compte${be > 1 ? 's' : ''} bloqué${be > 1 ? 's' : ''} dont les données d’usage ont été effacées : le blocage est conservé.`));
    aiRenderUsage(); aiRenderAudit();
    if (!$('#v-dash').hidden) renderDash();
  }
  /* cumul du mois d'une ligne : fourni par le Worker, sinon calculé ici pour le jour affiché ; null : pas encore calculé */
  const aiMonthOf = r => (r.monthSpentN !== undefined ? aiN(r.monthSpentN) : aiS.month && aiS.month.upTo === aiS.day ? aiN(aiS.month.by.get(String(r.uid || '').slice(0, 128))) : null);
  const AI_SORT = { uid: r => String(r.uid || ''), calls: r => aiN(r.calls), haiku: r => aiN(r.haiku), sonnet: r => aiN(r.sonnet), tok: r => aiN(r.tokIn) + aiN(r.tokOut), spent: r => aiN(r.spentN), pct: r => aiN(r.spentN), month: r => { const m = aiMonthOf(r); return m === null ? -1 : m; }, refused: r => aiN(r.refused) };
  function aiRenderUsage() {
    const tb = $('#ai-usage tbody'); tb.textContent = '';
    const u = aiS.usage; const s = aiS.summary; const day = aiS.day || aiToday();
    /* jour affiché : titre de la carte, date en toutes lettres à côté du champ, début de la journée UTC à Paris */
    $('#ai-usetitle').textContent = 'Usage du ' + aiUtc(day, { day: 'numeric', month: 'long', year: 'numeric' });
    $('#ai-daytxt').textContent = aiUtc(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' (UTC)';
    $('#ai-utcnote').textContent = `La journée UTC commence à ${new Date(day + 'T00:00:00Z').toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })}, heure de Paris.`;
    const d = $('#ai-date'); $('#ai-prevday').disabled = !d.min || day <= d.min; $('#ai-nextday').disabled = !d.max || day >= d.max;
    const f = AI_SORT[aiS.sort.key] || AI_SORT.spent; const dir = aiS.sort.dir;
    const rows = u && Array.isArray(u.rows) ? u.rows.slice().sort((a, b) => { const x = f(a), y = f(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || aiN(b.spentN) - aiN(a.spentN); }) : [];
    /* colonne « Cumul » : masquée tant qu'elle n'est pas calculée (ou fournie par le Worker) */
    const computed = !!(aiS.month && aiS.month.upTo === day);
    const monthShown = computed || rows.some(r => r.monthSpentN !== undefined);
    const mth = $('#ai-monthth'); mth.hidden = !monthShown; mth.textContent = computed ? 'Cumul du 1er au ' + aiUtc(day, { day: 'numeric', month: 'short' }) : 'Cumul du mois';
    $$('#ai-usage th[data-sort]').forEach(th => { const on = th.dataset.sort === aiS.sort.key; th.classList.toggle('sorted', on); th.dataset.dir = dir > 0 ? 'asc' : 'desc'; th.setAttribute('aria-sort', on ? (dir > 0 ? 'ascending' : 'descending') : 'none'); });
    if (!rows.length) { const tr = el('tr'); const td = el('td', 'empty', !aiBase() ? 'Serveur IA non configuré.' : u ? 'Aucun usage ce jour-là.' : aiS.loading ? 'Chargement…' : '—'); td.colSpan = monthShown ? 10 : 9; tr.appendChild(td); tb.appendChild(tr); return; }
    /* cellule chiffrée ; `label` sert à l'affichage en cartes sur téléphone (admin.css : td::before) */
    const num = (tr, label, t) => { const td = el('td', 'num', t); td.dataset.label = label; tr.appendChild(td); return td; };
    for (const r of rows) {
      const uid = String(r.uid || '').slice(0, 128);
      const tr = el('tr'); tr.dataset.uid = uid;
      const who = el('td'); who.dataset.label = 'Compte'; who.appendChild(el('div', 'u-sub', uid));
      if (aiS.emails.has(uid)) { const p = userOf(uid); who.appendChild(el('div', 'ai-mail', p && p.email ? p.email : 'e-mail inconnu (profil absent)')); }
      tr.appendChild(who);
      num(tr, 'Requêtes', nf(aiN(r.calls))); num(tr, 'Requêtes Haiku', nf(aiN(r.haiku))); num(tr, 'Requêtes Sonnet', nf(aiN(r.sonnet)));
      num(tr, 'Tokens entrée / sortie', `${nf(aiN(r.tokIn))} / ${nf(aiN(r.tokOut))}`);
      num(tr, 'Coût', aiUsd(r.spentN));
      num(tr, '% du quota du jour', s && aiN(s.dailyN) > 0 ? aiPctTxt(aiPct(r.spentN, s.dailyN)) : '—');
      if (monthShown) { const mo = aiMonthOf(r); num(tr, mth.textContent, mo === null ? '—' : aiUsd(mo) + (aiS.month && aiS.month.partial && r.monthSpentN === undefined ? ' (partiel)' : '')); }
      num(tr, 'Refus', nf(aiN(r.refused)));
      const act = el('td', 'menu-cell'); act.dataset.label = 'Actions';
      const k = el('button', 'icon-btn kebab'); k.type = 'button'; k.dataset.umenu = ''; k.dataset.aimenu = uid; k.title = 'Actions'; k.setAttribute('aria-haspopup', 'menu');
      k.setAttribute('aria-label', `Actions pour le compte ${uid.slice(0, 8)}…`); k.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-dots"/></svg>';
      if (aiMenuUid === uid && !$('#umenu').hidden) k.classList.add('open');
      act.appendChild(k); tr.appendChild(act);
      tb.appendChild(tr);
    }
  }
  /* journal du serveur IA (GET /admin/audit) : { op, by, at, detail } — 20 dernières entrées */
  const AI_OPS = { config: 'Réglage', erase: 'Effacement des données d’usage', unblock: 'Déblocage', forget: 'Effacement demandé par le titulaire' };
  function aiRenderAudit() {
    const box = $('#ai-audit'); box.textContent = '';
    const a = aiS.audit;
    if (!a) { box.appendChild(el('div', 'empty', !aiBase() ? 'Serveur IA non configuré.' : aiS.auditErr || (aiS.loading ? 'Chargement…' : '—'))); return; }
    if (!a.length) { box.appendChild(el('div', 'empty', 'Aucune action enregistrée.')); return; }
    for (const x of a) {
      const row = el('div', 'ai-arow'); const at = aiStamp(x && x.at);
      row.appendChild(el('span', 'ai-awhen', at ? when(at) : '—'));
      const op = String((x && x.op) || '').slice(0, 40);
      row.appendChild(el('b', '', AI_OPS[op] || op || '—'));
      const d = x && x.detail; const detail = d === undefined || d === null ? '' : String(typeof d === 'object' ? JSON.stringify(d) : d).slice(0, 200);
      if (detail) row.appendChild(el('span', 'ai-adetail', detail));
      row.appendChild(el('span', 'u-sub', 'par ' + String((x && x.by) || '—').slice(0, 128)));
      box.appendChild(row);
    }
  }
  async function aiLoadAudit() {
    try {
      const j = await aiCall('GET', '/admin/audit');
      const list = Array.isArray(j) ? j : Array.isArray(j.entries) ? j.entries : Array.isArray(j.rows) ? j.rows : Array.isArray(j.items) ? j.items : Array.isArray(j.audit) ? j.audit : [];
      aiS.audit = list.filter(x => x && typeof x === 'object').sort((a, b) => aiStamp(b.at) - aiStamp(a.at)).slice(0, 20); aiS.auditErr = '';
    } catch (e) { aiS.audit = null; aiS.auditErr = e.code === 'not_found' ? 'Journal indisponible sur le serveur IA déployé (version plus ancienne ?).' : 'Journal illisible : ' + e.message; }
  }
  async function aiLoad(what) {
    if (!me || !aiBase()) { aiS.summary = null; aiS.usage = null; aiS.audit = null; aiRender(); return; }
    aiS.loading = true; aiS.err = '';
    try {
      if (what !== 'usage') aiS.summary = await aiCall('GET', '/admin/summary');
      if (what !== 'summary') { const day = aiS.day || aiToday(); const u = await aiCall('GET', '/admin/usage?day=' + encodeURIComponent(day)); aiS.usage = u; if (Array.isArray(u.rows)) aiS.days.set(day, u.rows); }
      aiS.at = Date.now();
    } catch (e) { aiS.err = e.message; }
    if (what !== 'usage' && !aiS.err) await aiLoadAudit();
    aiS.loading = false; aiRender();
  }
  /* cumul du mois : somme des jours du 1er au jour affiché (une demande par jour pas encore lu ; s'arrête au premier refus) */
  async function aiMonthSum() {
    const day = aiS.day || aiToday(); const by = new Map(); let partial = false; const last = +day.slice(8);
    const btn = $('#ai-monthsum'); const label = btn.textContent; btn.disabled = true; aiUseMsg('', '');
    for (let d = 1; d <= last; d++) {
      btn.textContent = `Calcul… ${d} / ${last}`;
      const k = day.slice(0, 8) + String(d).padStart(2, '0');
      let rows = aiS.days.get(k);
      if (!rows || k === aiToday()) { try { rows = (await aiCall('GET', '/admin/usage?day=' + k)).rows || []; aiS.days.set(k, rows); } catch (e) { partial = true; aiUseMsg('Cumul du mois incomplet : ' + e.message, 'err'); break; } }
      for (const r of rows) { const id = String(r.uid || '').slice(0, 128); by.set(id, aiN(by.get(id)) + aiN(r.spentN)); }
    }
    btn.textContent = label; btn.disabled = false;
    if ((aiS.day || aiToday()) === day) { aiS.month = { upTo: day, by, partial }; aiRenderUsage(); }
  }
  /* reconnexion (401 reauth) : fenêtre selon le mode de connexion du compte, puis nouveau jeton → Promise<boolean> */
  const AI_REAUTH_ERR = { 'auth/wrong-password': 'Mot de passe incorrect.', 'auth/invalid-credential': 'Mot de passe incorrect.', 'auth/invalid-login-credentials': 'Mot de passe incorrect.', 'auth/missing-password': 'Mot de passe incorrect.', 'auth/popup-closed-by-user': 'Fenêtre de connexion fermée.', 'auth/cancelled-popup-request': 'Fenêtre de connexion fermée.' };
  function aiReauth() {
    const google = (me.providerData || []).some(p => p && p.providerId === 'google.com');
    return new Promise(res => {
      let done = false; const finish = v => { if (!done) { done = true; res(v); } };
      modal(`<h3>Reconnectez-vous pour confirmer</h3><p class="muted">Réactiver AlixoAI en ligne (mode « Claude », levée d’un arrêt, hausse du plafond, déblocage) ou effacer des données d’usage demande une connexion de moins de cinq minutes.</p>${google ? '' : '<label class="field">Mot de passe<input id="ra-pass" type="password" autocomplete="current-password"></label>'}<p class="err" id="ra-err" role="alert" hidden></p><div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="ra-ok">${google ? 'Me reconnecter avec Google' : 'Me reconnecter'}</button></div>`, (c, close) => {
        c.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => finish(false)));
        c.querySelector('#ra-ok').onclick = async () => {
          const err = c.querySelector('#ra-err'); err.hidden = true;
          try {
            if (google) await me.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
            else await me.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(me.email, c.querySelector('#ra-pass').value));
            await me.getIdToken(true);
            close(); finish(true);
          } catch (e) { err.hidden = false; err.textContent = AI_REAUTH_ERR[e && e.code] || 'Reconnexion impossible : ' + ((e && e.message) || 'erreur'); }
        };
      });
    });
  }
  /* un réglage (un seul champ) ; pendant l'envoi, la carte « Moteur » est figée (aria-busy) ; 401 reauth → reconnexion
     puis nouvel essai, une fois */
  async function aiConfig(set, label, again) {
    aiS.busy = true; aiRender(); aiSetMsg('Envoi…', '');
    try {
      const r = await aiCall('POST', '/admin/config', set);
      aiS.busy = false;
      aiSetMsg(label + (r.mirrored === false ? ' — attention : la copie publique du mode (config/public.aiMode) n’a pas pu être écrite, les applications ne le verront pas tout de suite.' : ''), r.mirrored === false ? 'err' : 'ok');
      await aiLoad('summary'); return true;
    } catch (e) {
      aiS.busy = false; aiRender();
      if (e.code === 'reauth' && !again) { aiSetMsg(AI_ERR.reauth, ''); if (await aiReauth()) return aiConfig(set, label, true); aiSetMsg('Action annulée : reconnexion nécessaire.', 'err'); return false; }
      aiSetMsg(e.message, 'err'); return false;
    }
  }
  $('#ai-mode').addEventListener('click', async e => {
    const b = e.target.closest('[data-aimode]'); if (!b || b.disabled || !aiS.summary || aiS.busy) return;
    const mode = b.dataset.aimode === 'claude' ? 'claude' : 'local'; if (aiS.summary.mode === mode) return;
    if (!(await confirmBox(mode === 'claude' ? 'Passer AlixoAI sur Claude ?' : 'Repasser AlixoAI en IA locale ?', mode === 'claude' ? 'Les comptes qui ont donné leur accord enverront leurs demandes à Claude, dans la limite du plafond du mois. Une reconnexion vous sera demandée.' : 'Tous les comptes repassent immédiatement sur l’IA de leur ordinateur ; plus aucune demande ne part vers Claude.', mode === 'claude' ? 'Passer sur Claude' : 'Passer en IA locale'))) return;
    if (await aiConfig({ mode }, mode === 'claude' ? 'AlixoAI est en ligne (Claude).' : 'AlixoAI est repassée en IA locale.')) audit('ai.mode', mode);
  });
  $('#ai-spendok').addEventListener('change', async e => {
    const box = e.target; if (!box.checked) return;
    if (!(await confirmBox('Limite de dépense confirmée ?', 'Vous attestez avoir réglé, dans la Console Anthropic, une limite de dépense mensuelle de 100 $ au plus pour l’espace de travail d’Alixo, et désactivé la recharge automatique.', 'Je confirme'))) { box.checked = false; return; }
    if (await aiConfig({ spendLimitConfirmed: true }, 'Limite de dépense confirmée : « Claude » peut être choisi.')) audit('ai.spendlimit', 'confirmed'); else { box.checked = false; aiRender(); }
  });
  $('#ai-halt').addEventListener('click', async () => {
    if (!(await confirmBox('Arrêter AlixoAI en ligne ?', 'Plus aucune demande ne part vers Claude ; tous les comptes repassent sur l’IA de leur ordinateur. La levée de l’arrêt demandera une reconnexion.', 'Arrêter maintenant', true))) return;
    if (await aiConfig({ halt: true }, 'AlixoAI en ligne est arrêtée.')) audit('ai.halt', 'on');
  });
  $('#ai-resume').addEventListener('click', async () => {
    if (!(await confirmBox('Lever l’arrêt ?', 'Vérifiez d’abord la cause de l’arrêt (Console Anthropic, clé, facturation). AlixoAI en ligne reprendra selon le mode choisi.', 'Lever l’arrêt'))) return;
    if (await aiConfig({ halt: false }, 'Arrêt levé.')) audit('ai.halt', 'off');
  });
  $('#ai-capsave').addEventListener('click', async () => {
    const v = Math.round(parseFloat(String($('#ai-cap').value).replace(',', '.')) * 100) / 100;
    if (!Number.isFinite(v) || v < 0 || v > 95) { aiSetMsg('Plafond attendu : un montant entre 0 et 95 $.', 'err'); return; }
    const capTxt = v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';
    /* plafond sous le montant déjà engagé (dépensé + réservé) : le service s'arrêterait aussitôt — confirmation explicite */
    const s = aiS.summary; const engaged = s ? aiN(s.spentN) + aiN(s.reservedN) : 0;
    if (s && v * 1e9 < engaged && !(await confirmBox('Baisser le plafond sous le montant engagé ?', `Le mois en est à ${aiUsd(engaged)}. Avec un plafond de ${capTxt}, AlixoAI en ligne s’arrête tout de suite pour tous les comptes, jusqu’au mois prochain ou à un relèvement du plafond.`, 'Appliquer ce plafond', true))) return;
    if (await aiConfig({ capUsd: v }, `Plafond du mois : ${capTxt}.`)) audit('ai.cap', String(v));
  });
  $('#ai-blocked').addEventListener('click', async e => {
    const b = e.target.closest('[data-unblock]'); if (!b || b.disabled) return; const uid = b.dataset.unblock;
    if (!(await confirmBox('Débloquer ce compte ?', `Le compte ${uid} pourra de nouveau utiliser AlixoAI en ligne.`, 'Débloquer'))) return;
    if (await aiConfig({ unblock: uid }, 'Compte débloqué.')) audit('ai.unblock', uid);
  });
  /* effacement des données d'usage d'un compte ; 401 reauth → reconnexion puis nouvel essai, une fois */
  async function aiErase(uid, again) {
    if (!again && !(await confirmBox('Effacer les données d’usage ?', `Tous les compteurs d’usage du compte ${uid} (tous les jours conservés) seront effacés du serveur IA. Le quota du mois en cours n’est pas remis à zéro. Cette action ne peut pas être annulée.`, 'Effacer', true))) return;
    aiUseMsg('Envoi…', '');
    try {
      const r = await aiCall('POST', '/admin/erase', { uid });
      audit('ai.erase', uid); aiS.days.clear(); aiS.month = null; aiS.emails.delete(uid);
      /* le cumul du mois calculé avant l'effacement n'est plus juste : la colonne est retirée tout de suite, sans
         attendre la fin du rechargement (sinon elle resterait affichée à côté de « Données d’usage effacées. ») */
      aiRenderUsage();
      aiUseMsg((r && r.deferred === true ? 'Effacement enregistré : il sera terminé dès la fin des demandes en cours de ce compte.' : 'Données d’usage effacées.') + (r && r.stillBlocked === true ? ' Le compte reste bloqué.' : ''), 'ok');
      await aiLoad();
    } catch (err) {
      if (err.code === 'reauth' && !again) { aiUseMsg(AI_ERR.reauth, ''); if (await aiReauth()) return aiErase(uid, true); aiUseMsg('Action annulée : reconnexion nécessaire.', 'err'); return; }
      aiUseMsg('Effacement impossible : ' + err.message, 'err');
    }
  }
  /* menu « ⋯ » d'une ligne du tableau d'usage : le menu des comptes (#umenu, .dmenu) avec deux actions */
  function aiOpenMenu(btn, uid) {
    const was = aiMenuUid === uid && !$('#umenu').hidden;
    closeMenu(); aiMenuUid = null; if (was) return;
    aiMenuUid = uid; btn.classList.add('open');
    aiOpenMenu.at = performance.now();
    const m = $('#umenu'); m.textContent = '';
    const head = el('div', 'dmenu-head'); const hd = el('div'); hd.appendChild(el('b', '', 'Compte')); hd.appendChild(el('span', '', uid)); head.appendChild(hd); m.appendChild(head);
    const item = (act, icon, label, cls, title) => { const b = el('button', cls || ''); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.aiact = act; if (title) b.title = title; b.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg>`; b.appendChild(document.createTextNode(label)); m.appendChild(b); return b; };
    const first = aiS.emails.has(uid) ? item('hide', 'user', 'Masquer') : item('mail', 'user', 'Afficher l’e-mail', '', 'Consultation inscrite au journal des actions');
    m.appendChild(document.createElement('hr'));
    item('erase', 'ban', 'Effacer les données d’usage…', 'danger');
    m.hidden = false;
    if (matchMedia('(max-width: 760px)').matches) { m.style.left = m.style.top = ''; }   /* téléphone : feuille en bas (admin.css) */
    else {
      const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
      m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
      m.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
    }
    try { first.focus({ preventScroll: true }); } catch { /* */ }
  }
  $('#umenu').addEventListener('click', e => {
    const b = e.target.closest('[data-aiact]'); if (!b) return;
    const uid = aiMenuUid; closeMenu(); aiMenuUid = null; if (!uid) return;
    const back = () => { const k = $$('#ai-usage [data-aimenu]').find(x => x.dataset.aimenu === uid); if (k) k.focus(); };
    if (b.dataset.aiact === 'mail') { aiS.emails.add(uid); audit('ai.email.reveal', uid, { day: aiS.day || aiToday() }); aiRenderUsage(); back(); }
    else if (b.dataset.aiact === 'hide') { aiS.emails.delete(uid); aiRenderUsage(); back(); }
    else if (b.dataset.aiact === 'erase') aiErase(uid);
  });
  $('#ai-usage').addEventListener('click', e => {
    const k = e.target.closest('[data-aimenu]'); if (k) { e.stopPropagation(); aiOpenMenu(k, k.dataset.aimenu); return; }
    const th = e.target.closest('th[data-sort]'); if (!th || th.hidden) return;
    const key = th.dataset.sort; aiS.sort = { key, dir: aiS.sort.key === key ? -aiS.sort.dir : (key === 'uid' ? 1 : -1) }; aiRenderUsage();
  });
  function aiSetDay(v) {
    const d = $('#ai-date'); if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || (d.min && v < d.min) || (d.max && v > d.max)) return;
    d.value = v; aiS.day = v; aiS.month = null; aiS.usage = null; aiUseMsg('', ''); aiRenderUsage(); aiLoad('usage');
  }
  const aiShiftDay = n => { const t = Date.parse((aiS.day || aiToday()) + 'T00:00:00Z'); if (Number.isFinite(t)) aiSetDay(new Date(t + n * 86400000).toISOString().slice(0, 10)); };
  $('#ai-date').addEventListener('change', () => aiSetDay($('#ai-date').value));
  $('#ai-prevday').addEventListener('click', () => aiShiftDay(-1));
  $('#ai-nextday').addEventListener('click', () => aiShiftDay(1));
  $('#ai-monthsum').addEventListener('click', aiMonthSum);
  $('#ai-refresh').addEventListener('click', () => aiLoad());
  let aiTm = null;
  function aiEnsure() {
    const d = $('#ai-date'); const today = aiToday();
    d.max = today; d.min = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10); if (!d.value) d.value = today;
    aiS.day = d.value; aiS.ready = true; aiLoad();
    clearInterval(aiTm); aiTm = setInterval(() => { if (!$('#v-keys').hidden && !document.hidden && $('#modal').hidden && !aiS.busy) aiLoad('summary'); }, 60000);
  }
  /* config/public a changé (adresse du serveur, mode recopié par le Worker) : la carte du tableau de bord et la vue suivent */
  function aiPubChanged() {
    const base = aiBase(); const moved = base !== aiS.base; aiS.base = base;
    if (moved) { aiS.summary = null; aiS.usage = null; aiS.audit = null; aiS.days.clear(); aiS.month = null; }
    if (moved || (aiS.summary && state.pub.aiMode && aiS.summary.mode !== state.pub.aiMode && !aiS.summary.halted)) aiLoad(aiS.ready ? undefined : 'summary'); else aiRender();
  }

  /* ---------------- clés API ---------------- */
  async function saveKeys() { await db.collection('config').doc('aikeys').set({ keys: state.keysDoc.keys, updatedAt: Date.now() }); }
  /* test en ligne : GET <endpoint>/models avec la clé ; vérifie aussi que le modèle y figure (quand le serveur liste ses modèles) */
  async function testKey(k) {
    const endpoint = String(k.endpoint || provOf(k).endpoint).replace(/\/+$/, '');
    if (!/^https?:\/\//.test(endpoint)) return { ok: false, msg: 'adresse du serveur manquante' };
    try {
      const headers = {}; if (k.key) headers.Authorization = 'Bearer ' + k.key;
      const r = await fetch(endpoint + '/models', { headers });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, msg: (typeof j.error === 'string' ? j.error : j.error && j.error.message) || ('HTTP ' + r.status) };
      const ids = (Array.isArray(j.data) ? j.data : []).map(m => m && (m.id || m.name)).filter(Boolean);
      const model = k.model || provOf(k).model;
      if (ids.length && !ids.includes(model)) return { ok: false, msg: `clé acceptée mais le modèle « ${model} » n’est pas proposé par ce serveur` };
      return { ok: true };
    } catch (e) { return { ok: false, msg: e.message + ' (serveur injoignable, ou CORS refusé depuis le panneau)' }; }
  }
  const providerFields = (k, idp) => `<label class="field">Serveur<select id="${idp}-prov">${Object.keys(PROVIDERS).map(x => `<option value="${x}" ${(k.provider || 'openrouter') === x ? 'selected' : ''}>${esc(PROVIDERS[x].label)}</option>`).join('')}</select></label>
      <label class="field" id="${idp}-endpoint-w">Adresse de l’API (base, …/v1)<input id="${idp}-endpoint" placeholder="https://…/v1" value="${esc(k.endpoint || '')}" autocomplete="off" spellcheck="false"></label>
      <label class="field">Identifiant du modèle<input id="${idp}-model" placeholder="${esc(provOf(k).model)}" value="${esc(k.model || '')}" autocomplete="off" spellcheck="false"></label>`;
  const bindProvider = (c, idp) => {
    const sel = c.querySelector('#' + idp + '-prov'), ep = c.querySelector('#' + idp + '-endpoint'), mo = c.querySelector('#' + idp + '-model');
    const sync = () => { const P = PROVIDERS[sel.value]; if (sel.value !== 'custom') { ep.value = P.endpoint; mo.placeholder = P.model; if (!mo.value || Object.values(PROVIDERS).some(q => q.model === mo.value)) mo.value = P.model; } else { if (Object.values(PROVIDERS).some(q => q.endpoint === ep.value)) ep.value = ''; } c.querySelector('#' + idp + '-endpoint-w').hidden = sel.value !== 'custom'; };
    sel.onchange = sync; sync();
    return () => ({ provider: sel.value, endpoint: ep.value.trim().replace(/\/+$/, '') || PROVIDERS[sel.value].endpoint, model: mo.value.trim() || PROVIDERS[sel.value].model });
  };
  $('#key-add').addEventListener('click', () => {
    modal(`<h3>Ajouter un accès Qwen3.8-27B</h3><p class="muted small">Le modèle est ouvert (Apache 2.0) : choisissez où il tourne. <b>OpenRouter</b> : clé créée sur <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a> (préfixe <code>sk-or-</code>). <b>Alibaba Cloud Model Studio</b> : clé de la console Model Studio (préfixe <code>sk-</code>). <b>Autre serveur</b> : vLLM, SGLang… de l’association ou de l’établissement (clé facultative). La consommation est facturée au compte qui a créé la clé : plusieurs clés = répartition de la dépense et des limites de débit.</p>
      <label class="field">Libellé<input id="k-label" placeholder="Ex. Compte OpenRouter n° 2"></label>${providerFields({}, 'k')}<label class="field">Clé<input id="k-key" placeholder="sk-or-…" autocomplete="off" spellcheck="false"></label>
      <p id="k-msg" class="muted small"></p><div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn ghost" id="k-test">Tester</button><button class="btn" id="k-ok">Ajouter</button></div>`, (c, close) => {
      const msg = c.querySelector('#k-msg'); const srv = bindProvider(c, 'k');
      const draft = () => Object.assign({ key: c.querySelector('#k-key').value.trim() }, srv());
      c.querySelector('#k-test').onclick = async () => { msg.textContent = 'Test…'; const r = await testKey(draft()); msg.textContent = r.ok ? '✓ Serveur joignable, clé acceptée, modèle présent' : '✕ ' + r.msg; };
      c.querySelector('#k-ok').onclick = async () => {
        const d = draft();
        if (d.provider !== 'custom' && d.key.length < 20) { msg.textContent = 'Clé trop courte.'; return; }
        if (!/^https?:\/\//.test(d.endpoint)) { msg.textContent = 'Adresse du serveur manquante.'; return; }
        if (d.key && state.keysDoc.keys.some(k => k.key === d.key)) { msg.textContent = 'Cette clé est déjà dans le réservoir.'; return; }
        state.keysDoc.keys.push(Object.assign({ id: uid8(), label: c.querySelector('#k-label').value.trim(), enabled: true, addedAt: Date.now(), addedBy: me.email || me.uid }, d));
        await saveKeys(); close(); toast('Clé ajoutée');
      };
    });
  });
  function renderKeys() {
    const K = state.keysDoc.keys;
    const usage = {}; for (const a of state.assigned.values()) usage[a.keyId] = (usage[a.keyId] || 0) + 1;
    $('#keys-tbl tbody').innerHTML = K.length ? K.map(k => `<tr data-kid="${k.id}"><td><b>${esc(keyLabel(k))}</b><div class="u-sub">ajoutée ${when(k.addedAt)}${k.addedBy ? ' par ' + esc(k.addedBy) : ''}</div></td><td><span class="key-mask" title="Cliquer pour copier" data-copy="${esc(k.key)}">${k.key ? esc(mask(k.key)) : '<i>sans clé</i>'}</span><div class="u-sub">${esc(provLabel(k))} · ${esc(k.model || provOf(k).model)}</div></td><td>${usage[k.id] || 0}</td><td>${k.enabled === false ? '<span class="chip bad">désactivée</span>' : '<span class="chip ok">active</span>'}${k.lastTest ? `<div class="u-sub">test ${k.lastTest.ok ? '✓' : '✕'} ${when(k.lastTest.ts)}</div>` : ''}</td><td><div class="acts"><button data-ka="test">Tester</button><button data-ka="toggle">${k.enabled === false ? 'Activer' : 'Désactiver'}</button><button data-ka="rename">Renommer</button><button data-ka="del" class="danger">Retirer</button></div></td></tr>`).join('') : '<tr><td colspan="5" class="empty">Aucune clé. Ajoutez-en une, puis distribuez-la aux utilisateurs.</td></tr>';
  }
  $('#keys-tbl').addEventListener('click', async e => {
    const cp = e.target.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); toast('Clé copiée'); } catch { /* presse-papiers indisponible */ } return; }
    const b = e.target.closest('[data-ka]'); if (!b) return;
    const k = keyById(b.closest('tr').dataset.kid); if (!k) return;
    const act = b.dataset.ka;
    if (act === 'test') { toast('Test en cours…'); const r = await testKey(k); k.lastTest = { ok: r.ok, ts: Date.now(), msg: r.msg || '' }; await saveKeys(); toast(r.ok ? 'Clé valide ✓' : 'Clé refusée : ' + r.msg); }
    else if (act === 'toggle') { k.enabled = k.enabled === false; await saveKeys(); }
    else if (act === 'rename') { const v = prompt('Libellé de la clé', k.label || ''); if (v !== null) { k.label = v.trim(); await saveKeys(); } }
    else if (act === 'del') {
      const n = [...state.assigned.values()].filter(a => a.keyId === k.id).length;
      if (!await confirmBox('Retirer cette clé ?', n ? `${n} utilisateur(s) l’utilisent : leur attribution sera supprimée (ils repasseront sur leur clé personnelle ou sans IA).` : 'Elle sera supprimée du réservoir.', 'Retirer', true)) return;
      const batch = db.batch(); let c = 0;
      for (const [uid, a] of state.assigned) if (a.keyId === k.id) { batch.delete(db.collection('keys').doc(uid)); if (++c >= 400) break; }
      state.keysDoc.keys = state.keysDoc.keys.filter(x => x.id !== k.id);
      batch.set(db.collection('config').doc('aikeys'), { keys: state.keysDoc.keys, updatedAt: Date.now() });
      await batch.commit(); toast('Clé retirée');
    }
  });
  function openAssignModal(p) {
    const cur = state.assigned.get(p.uid);
    const K = state.keysDoc.keys.filter(k => k.enabled !== false);
    modal(`<h3>Clé IA de ${esc(p.email || p.uid)}</h3>
      <label class="field">Clé du réservoir<select id="as-key"><option value="">— Aucune (retirer l’attribution) —</option>${K.map(k => `<option value="${k.id}" ${cur && cur.keyId === k.id ? 'selected' : ''}>${esc(keyLabel(k))} (${esc(mask(k.key))})</option>`).join('')}<option value="__custom" ${cur && !keyById(cur.keyId) ? 'selected' : ''}>Clé spécifique à cet utilisateur…</option></select></label>
      <div id="as-custom-w" hidden>${providerFields(cur && !keyById(cur.keyId) ? cur : {}, 'as')}<label class="field">Clé spécifique<input id="as-custom" placeholder="sk-or-…" value="${esc(cur && !keyById(cur.keyId) ? cur.ai || '' : '')}"></label></div>
      <label class="field">Note (montrée dans la notification)<input id="as-note" placeholder="Ex. Offerte par l’association — merci de ne pas la partager" value="${esc(cur ? cur.note || '' : '')}"></label>
      <label class="chk"><input type="checkbox" id="as-force" ${cur && cur.force ? 'checked' : ''}> Imposer (remplace aussi une clé personnelle)</label>
      <div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="as-ok">Enregistrer</button></div>`, (c, close) => {
      const sel = c.querySelector('#as-key'), cw = c.querySelector('#as-custom-w'); const srv = bindProvider(c, 'as');
      const sync = () => { cw.hidden = sel.value !== '__custom'; }; sel.onchange = sync; sync();
      c.querySelector('#as-ok').onclick = async () => {
        const v = sel.value;
        if (!v) { await db.collection('keys').doc(p.uid).delete(); audit('key.remove', p.uid); close(); toast('Attribution retirée'); return; }
        const k = v === '__custom' ? Object.assign({ key: c.querySelector('#as-custom').value.trim() }, srv()) : keyById(v);
        if (!k || (k.provider !== 'custom' && (!k.key || k.key.length < 20)) || !/^https?:\/\//.test(k.endpoint || provOf(k).endpoint)) { toast('Clé ou serveur invalide'); return; }
        await db.collection('keys').doc(p.uid).set(assignDoc(k, { keyId: v === '__custom' ? 'custom' : v, note: c.querySelector('#as-note').value.trim(), force: c.querySelector('#as-force').checked, assignedAt: Date.now(), assignedBy: me.email || me.uid }));
        audit('key.assign', p.uid, { keyId: v === '__custom' ? 'custom' : v, force: c.querySelector('#as-force').checked });
        close(); toast('Clé attribuée');
      };
    });
  }
  /* distribution : chaque utilisateur reçoit la clé active la moins chargée */
  const log = t => { const l = $('#dist-log'); l.textContent += t + '\n'; l.scrollTop = l.scrollHeight; };
  async function distribute({ onlyMissing, clear }) {
    $('#dist-log').textContent = '';
    const force = $('#dist-force').checked;
    if (clear) {
      if (!await confirmBox('Retirer toutes les clés attribuées ?', `${state.assigned.size} attribution(s) seront supprimées.`, 'Retirer', true)) return;
      let batch = db.batch(), n = 0;
      for (const uid of state.assigned.keys()) { batch.delete(db.collection('keys').doc(uid)); if (++n % 400 === 0) { await batch.commit(); batch = db.batch(); } }
      if (n % 400) await batch.commit();
      audit('key.clearAll', '', { n });
      log(`${n} attribution(s) retirée(s).`); return;
    }
    const K = state.keysDoc.keys.filter(k => k.enabled !== false);
    if (!K.length) { log('Aucune clé active dans le réservoir.'); return; }
    const load = Object.fromEntries(K.map(k => [k.id, 0]));
    if (onlyMissing) for (const [u, a] of state.assigned) if (hasKey(u) && a.keyId in load) load[a.keyId]++;
    const targets = state.profiles.filter(p => !p.disabled && (!onlyMissing || !hasKey(p.uid)));
    if (!targets.length) { log('Personne à servir.'); return; }
    if (!await confirmBox(onlyMissing ? 'Attribuer une clé' : 'Rééquilibrer', `${targets.length} utilisateur(s) recevront une clé parmi ${K.length} clé(s) active(s)${force ? ', imposée même s’ils ont une clé personnelle' : ''}.`, 'Continuer')) return;
    let batch = db.batch(), n = 0;
    for (const p of targets) {
      const k = K.reduce((a, b) => (load[b.id] < load[a.id] ? b : a));
      load[k.id]++;
      batch.set(db.collection('keys').doc(p.uid), assignDoc(k, { keyId: k.id, note: '', force, assignedAt: Date.now(), assignedBy: me.email || me.uid }));
      log(`${p.email || p.uid} ← ${keyLabel(k)}`);
      if (++n % 400 === 0) { await batch.commit(); batch = db.batch(); }
    }
    if (n % 400) await batch.commit();
    audit(onlyMissing ? 'key.distribute' : 'key.rebalance', '', { n, force });
    log(`Terminé : ${n} attribution(s). Charge : ` + K.map(k => `${keyLabel(k)} ${load[k.id]}`).join(' · '));
    toast(`${n} clé(s) attribuée(s)`);
  }
  $('#dist-all').addEventListener('click', () => distribute({ onlyMissing: true }));
  $('#dist-rebalance').addEventListener('click', () => distribute({ onlyMissing: false }));
  $('#dist-clear').addEventListener('click', () => distribute({ clear: true }));

  /* ---------------- clés d'activation Alixo+ (1.19) + versions personnalisées ---------------- */
  const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sans 0/O, 1/I
  const newCode = () => { const g = () => draw(CODE_ALPHA, 4); return `ALXP-${g()}-${g()}-${g()}`; };
  const durLabel = m => (+m ? `${m} mois` : 'sans fin');
  const userOf = uid => state.profiles.find(p => p.uid === uid);
  function renderCodes() {
    const C = state.codes.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const free = C.filter(c => !c.usedBy).length;
    $('#codes-count').textContent = C.length ? `${C.length} · ${free} disponible${free > 1 ? 's' : ''}` : '';
    $('#codes-tbl tbody').innerHTML = C.length ? C.map(c => {
      const u = c.usedBy ? userOf(c.usedBy) : null;
      const st = c.usedBy ? `<span class="chip dim" title="${esc(c.usedBy)}">utilisée par ${esc(c.usedEmail || (u && u.email) || c.usedBy)}${c.usedAt ? ' · ' + when(c.usedAt) : ''}</span>` : '<span class="chip ok">disponible</span>';
      return `<tr data-code="${esc(c.code)}"><td><code class="key-mask" title="Cliquer pour copier" data-copy="${esc(c.code)}">${esc(c.code)}</code></td><td>${durLabel(c.months)}</td><td>${esc(c.label || '')}</td><td>${st}</td><td>${when(c.createdAt)}${c.by ? `<div class="u-sub">par ${esc(c.by)}</div>` : ''}</td><td><div class="acts"><button data-ca="copy">Copier</button>${c.usedBy ? '' : '<button data-ca="del" class="danger">Supprimer</button>'}</div></td></tr>`;
    }).join('') : '<tr><td colspan="6" class="empty">Aucune clé. Cliquez sur « Générer des clés Alixo+ ».</td></tr>';
    const E = Array.isArray(window.ALIXO_EDITIONS) ? window.ALIXO_EDITIONS : [];
    $('#editions-tbl tbody').innerHTML = E.length ? E.map(e => `<tr><td><code class="key-mask" title="Cliquer pour copier" data-copy="${esc(e.code || '')}">${esc(e.code || '')}</code></td><td><b>${esc(e.name || '')}</b></td><td class="muted">${esc(e.note || '')}</td><td>${e.enabled === false ? '<span class="chip bad">désactivée</span>' : '<span class="chip ok">active</span>'}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">Aucune version personnalisée dans app/js/editions.js.</td></tr>';
  }
  $('#codes-gen').addEventListener('click', () => {
    modal(`<h3>Générer des clés Alixo+</h3>
      <div class="row wrap"><label>Nombre<input id="cg-n" type="number" min="1" max="50" value="5" style="width:80px"></label>
      <label>Durée<select id="cg-dur"><option value="1">1 mois</option><option value="3">3 mois</option><option value="6">6 mois</option><option value="12" selected>12 mois</option><option value="0">Sans fin</option></select></label></div>
      <label class="field">Libellé (montré à l’utilisateur, facultatif)<input id="cg-label" maxlength="80" placeholder="Ex. Offre rentrée 2026"></label>
      <div id="cg-out" hidden><p class="muted small">Clés créées — copiez-les maintenant, elles restent visibles dans la liste :</p><textarea id="cg-list" rows="6" readonly style="width:100%; font-family:var(--font-mono)"></textarea></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Fermer</button><button class="btn" id="cg-ok">Générer</button></div>`, (c, close) => {
      c.querySelector('#cg-ok').onclick = async () => {
        const n = Math.max(1, Math.min(50, +c.querySelector('#cg-n').value || 1)), months = +c.querySelector('#cg-dur').value || 0, label = c.querySelector('#cg-label').value.trim();
        const batch = db.batch(); const made = [];
        for (let i = 0; i < n; i++) { const code = newCode(); made.push(code); batch.set(db.collection('codes').doc(code), { kind: 'plus', months, label, createdAt: Date.now(), by: me.email || me.uid, usedBy: null }); }
        try { await batch.commit(); } catch (e) { toast('Création impossible : ' + e.message); return; }
        audit('code.create', '', { n, months, label });
        c.querySelector('#cg-out').hidden = false; c.querySelector('#cg-list').value = made.join('\n'); c.querySelector('#cg-ok').textContent = 'Générer encore';
        toast(`${n} clé${n > 1 ? 's' : ''} créée${n > 1 ? 's' : ''}`);
      };
    });
  });
  $('#v-codes').addEventListener('click', async e => {
    const cp = e.target.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); toast('Clé copiée'); } catch { /* presse-papiers indisponible */ } return; }
    const b = e.target.closest('[data-ca]'); if (!b) return;
    const code = b.closest('tr').dataset.code; const c = state.codes.find(x => x.code === code); if (!c) return;
    if (b.dataset.ca === 'copy') { try { await navigator.clipboard.writeText(code); toast('Clé copiée'); } catch { /* */ } }
    else if (b.dataset.ca === 'del') {
      if (c.usedBy) { toast('Cette clé a été utilisée : elle reste dans l’historique'); return; }
      if (!await confirmBox('Supprimer cette clé ?', `${code} ne pourra plus être activée.`, 'Supprimer', true)) return;
      await db.collection('codes').doc(code).delete(); audit('code.delete', code); toast('Clé supprimée');
    }
  });

  /* ---------------- Workspace (1.53) : modération minimale ----------------
     workspace/{wid} → fiche publique { uid, pseudo, title, kind, reports, downloads, stars, comments, ready, hidden, pub, createdAt… }
     + chunks/{n} (archive). L'administrateur masque (hidden: true, pub: false), réaffiche, ou supprime fiche et morceaux. */
  state.workspace = []; state.wsReports = []; state.wsOpen = new Set(); state.wsComments = Object.create(null); state.wsShowBy = new Set();
  const WS_ID = /^[\w-]{1,64}$/;
  const WS_REASON = { droits: 'Droits d’auteur', inapproprie: 'Contenu inapproprié', perso: 'Données personnelles', autre: 'Autre' };
  /* 1.53.0 : motifs, textes et dates des signalements d'un dépôt et de ses commentaires ; le signaleur n'apparaît qu'à la demande */
  function reportsHTML(w) {
    const reps = state.wsReports.filter(r => r.wid === w.id).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const line = r => `<li><span class="chip ${r.reason === 'droits' ? 'bad' : 'warn'}">${esc(WS_REASON[r.reason] || 'Autre')}</span> <span class="muted">${when(r.ts)}</span>${r.text ? `<div class="ws-rtext">${esc(String(r.text).slice(0, 400))}</div>` : ''}<div class="u-sub">${state.wsShowBy.has(w.id + '/' + r.cid + '/' + r.by) ? `signalé par ${esc(r.by)}${userOf(r.by) ? ' · ' + esc(userOf(r.by).email || '') : ''}` : `<button class="lnk" data-wa="who" data-rk="${esc(w.id + '/' + r.cid + '/' + r.by)}">afficher le signaleur</button>`}</div></li>`;
    const onFiche = reps.filter(r => !r.cid), onComs = reps.filter(r => r.cid);
    const byCom = Object.create(null); onComs.forEach(r => { (byCom[r.cid] = byCom[r.cid] || []).push(r); });
    const coms = state.wsComments[w.id];
    let html = `<div class="ws-reps"><h4>Signalements du dépôt (${onFiche.length})</h4>${onFiche.length ? `<ul>${onFiche.map(line).join('')}</ul>` : '<p class="muted">Aucun.</p>'}`;
    html += `<h4>Commentaires signalés (${Object.keys(byCom).length})</h4>`;
    if (!Object.keys(byCom).length) html += '<p class="muted">Aucun.</p>';
    else html += `<ul>${Object.entries(byCom).map(([cid, rs]) => { const c = coms && coms.find(x => x.id === cid); return `<li class="ws-rcom"><div><b>${c ? esc(String(c.pseudo || '').slice(0, 24)) : 'Commentaire'}</b> ${c && c.hidden ? '<span class="chip bad">masqué</span>' : ''} <span class="muted">${rs.length} signalement${rs.length > 1 ? 's' : ''}</span>${c ? `<div class="ws-rtext">${esc(String(c.text || '').slice(0, 400))}</div>` : coms ? '<div class="muted">commentaire supprimé</div>' : '<div class="muted">chargement…</div>'}</div><ul>${rs.map(line).join('')}</ul>${c ? `<div class="acts">${c.hidden ? `<button data-wa="cshow" data-cid="${esc(cid)}">Réafficher</button>` : `<button data-wa="chide" data-cid="${esc(cid)}">Masquer</button>`}<button data-wa="cdel" data-cid="${esc(cid)}" class="danger">Supprimer</button></div>` : ''}</li>`; }).join('')}</ul>`;
    return html + '</div>';
  }
  async function loadWsComments(wid) {
    try { const qs = await db.collection('workspace').doc(wid).collection('comments').get(); state.wsComments[wid] = qs.docs.map(d => tidy(d.data(), NUMS, TEXTS, { id: d.id })); }
    catch (err) { state.wsComments[wid] = []; console.warn('Commentaires :', err.message); }
    renderWorkspace();
  }
  function renderWorkspace() {
    const W = state.workspace.filter(w => WS_ID.test(w.id)).slice().sort((a, b) => ((b.reports || 0) - (a.reports || 0)) || ((b.createdAt || 0) - (a.createdAt || 0)));
    const nRep = W.filter(w => (w.reports || 0) > 0).length;
    $('#ws-count').textContent = W.length ? `${W.length}${nRep ? ` · ${nRep} signalé${nRep > 1 ? 's' : ''}` : ''}` : '';
    const badge = $('#nav-ws'); if (badge) { badge.hidden = !nRep; badge.textContent = nRep; }
    $('#ws-tbl tbody').innerHTML = W.length ? W.map(w => {
      const u = w.uid ? userOf(w.uid) : null;
      const st = !w.ready ? '<span class="chip dim">incomplet</span>' : w.hidden ? '<span class="chip bad">masqué</span>' : '<span class="chip ok">en ligne</span>';
      const nR = state.wsReports.filter(r => r.wid === w.id).length;
      const open = state.wsOpen.has(w.id);
      return `<tr data-wid="${esc(w.id)}"><td><b>${esc(String(w.title || 'Sans titre').slice(0, 120))}</b><div class="u-sub">${esc(String(w.kind || ''))}${w.subject ? ' · ' + esc(String(w.subject)) : ''}${w.level ? ' · ' + esc(String(w.level)) : ''}</div></td><td>${esc(String(w.pseudo || '').slice(0, 24))}${u ? `<div class="u-sub">${esc(u.email || '')}</div>` : ''}</td><td class="num">${(w.reports || 0) > 0 ? `<b class="bad">${+w.reports || 0}</b>` : '0'}</td><td class="num">${+w.downloads || 0}</td><td class="num">${+w.stars || 0}</td><td>${st}</td><td>${when(w.createdAt)}</td><td><div class="acts">${nR || (w.comments || 0) > 0 ? `<button data-wa="reps" aria-expanded="${open}">${open ? 'Replier' : 'Signalements'}${nR ? ` (${nR})` : ''}</button>` : ''}${w.hidden ? '<button data-wa="show">Réafficher</button>' : '<button data-wa="hide">Masquer</button>'}<button data-wa="del" class="danger">Supprimer</button></div></td></tr>${open ? `<tr class="ws-detail" data-wid="${esc(w.id)}"><td colspan="8">${reportsHTML(w)}</td></tr>` : ''}`;
    }).join('') : '<tr><td colspan="8" class="empty">Aucun dépôt dans le Workspace (ou règles Firestore à redéployer).</td></tr>';
  }
  /* efface tous les documents d'une collection par lots de 200 */
  async function purgeCol(col) {
    const qs = await col.get();
    let batch = db.batch(), n = 0;
    for (const c of qs.docs) { batch.delete(c.ref); if (++n >= 200) { await batch.commit(); batch = db.batch(); n = 0; } }
    if (n) await batch.commit();
    return qs.docs;
  }
  $('#v-workspace').addEventListener('click', async e => {
    const b = e.target.closest('[data-wa]'); if (!b) return;
    const wid = b.closest('tr').dataset.wid; const w = state.workspace.find(x => x.id === wid); if (!w || !WS_ID.test(wid)) return;
    const ref = db.collection('workspace').doc(wid);
    const cid = b.dataset.cid && WS_ID.test(b.dataset.cid) ? b.dataset.cid : '';
    try {
      if (b.dataset.wa === 'reps') {
        if (state.wsOpen.has(wid)) state.wsOpen.delete(wid); else { state.wsOpen.add(wid); if (!state.wsComments[wid]) loadWsComments(wid); }
        renderWorkspace();
      } else if (b.dataset.wa === 'who') {
        state.wsShowBy.add(b.dataset.rk); renderWorkspace(); audit('workspace.reporter', wid, { key: b.dataset.rk });
      } else if (b.dataset.wa === 'chide' || b.dataset.wa === 'cshow') {
        if (!cid) return;
        await ref.collection('comments').doc(cid).update({ hidden: b.dataset.wa === 'chide' }); audit('workspace.comment.' + (b.dataset.wa === 'chide' ? 'hide' : 'show'), wid, { cid });
        await loadWsComments(wid); toast(b.dataset.wa === 'chide' ? 'Commentaire masqué' : 'Commentaire réaffiché');
      } else if (b.dataset.wa === 'cdel') {
        if (!cid) return;
        if (!await confirmBox('Supprimer ce commentaire ?', 'Le commentaire et ses signalements seront effacés définitivement.', 'Supprimer', true)) return;
        await purgeCol(ref.collection('comments').doc(cid).collection('reports'));
        await ref.collection('comments').doc(cid).delete(); audit('workspace.comment.delete', wid, { cid });
        await loadWsComments(wid); toast('Commentaire supprimé');
      } else if (b.dataset.wa === 'hide') {
        if (!await confirmBox('Masquer ce dépôt ?', `« ${w.title || ''} » ne sera plus visible des membres ; son auteur le verra toujours dans « Mes dépôts ».`, 'Masquer', true)) return;
        await ref.update({ hidden: true, pub: false, updatedAt: Date.now() }); audit('workspace.hide', wid, { title: w.title || '', uid: w.uid || '' }); toast('Dépôt masqué');
      } else if (b.dataset.wa === 'show') {
        await ref.update({ hidden: false, pub: w.ready === true, updatedAt: Date.now() }); audit('workspace.show', wid, { title: w.title || '', uid: w.uid || '' }); toast('Dépôt réaffiché');
      } else if (b.dataset.wa === 'del') {
        if (!await confirmBox('Supprimer ce dépôt ?', `« ${w.title || ''} », son archive, ses étoiles, ses commentaires et ses signalements seront effacés définitivement. L’auteur garde son document dans sa bibliothèque.`, 'Supprimer', true)) return;
        /* 1.53.0 : sous-collections purgées avant la fiche (rien ne reste orphelin) */
        await purgeCol(ref.collection('chunks'));
        await purgeCol(ref.collection('stars'));
        await purgeCol(ref.collection('downloads'));
        const coms = await ref.collection('comments').get();
        for (const c of coms.docs) await purgeCol(c.ref.collection('reports'));
        await purgeCol(ref.collection('comments'));
        await purgeCol(ref.collection('reports'));
        await ref.delete();
        state.wsOpen.delete(wid); delete state.wsComments[wid];
        audit('workspace.delete', wid, { title: w.title || '', uid: w.uid || '', reports: w.reports || 0 }); toast('Dépôt supprimé');
      }
    } catch (err) { toast('Action impossible : ' + err.message); }
  });

  /* ---------------- entreprises (Alixo Business, 1.32) ----------------
     orgs/{orgId} + orgs/{orgId}/members/{uid} + orgcodes/{code} + profiles/{uid}.org + plans/{uid} (by: 'business').
     Créée ici pour un dirigeant (compte existant) : le dirigeant reçoit Alixo+ (plans/{uid}, by: 'business'). */
  state.orgs = []; state.orgMembers = [];
  const ORG_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newOrgCode = () => { const g = () => draw(ORG_ALPHA, 4); return `ALXB-${g()}-${g()}`; };
  const orgMembersOf = id => state.orgMembers.filter(m => m.orgId === id);
  const orgOnline = m => !!m.lastSeen && Date.now() - m.lastSeen < 5 * 60000;
  const orgPlusUsed = id => orgMembersOf(id).filter(m => m.plus || m.role === 'owner').length;
  function renderOrgs() {
    if (!$('#orgs-tbl')) return;
    const q = ($('#orgs-q').value || '').trim().toLowerCase();
    const list = state.orgs.filter(o => !q || [o.name, o.ownerEmail, o.ownerName, o.id, o.code].some(v => String(v || '').toLowerCase().includes(q))).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    $('#orgs-count').textContent = state.orgs.length ? `${list.length} / ${state.orgs.length}` : '';
    const nb = $('#nav-orgs'); if (nb) { nb.textContent = state.orgs.length; nb.hidden = !state.orgs.length; }
    $('#orgs-tbl tbody').innerHTML = list.length ? list.map(o => { const ms = orgMembersOf(o.id); const on = ms.filter(orgOnline).length; return `<tr data-org="${esc(o.id)}" class="${o.disabled ? 'off' : ''}">
      <td><div class="u-main"><b>${esc(o.name || '—')}</b></div><div class="cell-sub"><code>${esc(o.code || '')}</code></div></td>
      <td>${esc(o.ownerName || '')}<div class="cell-sub">${esc(o.ownerEmail || o.ownerUid || '')}</div></td>
      <td class="num">${ms.length} / ${esc(o.seats || 10)}${on ? `<div class="cell-sub"><i class="dot ok"></i> ${on} en ligne</div>` : ''}</td>
      <td class="num">${orgPlusUsed(o.id)} / ${esc(o.plusSeats || 5)}</td>
      <td><span class="chip dim">${o.by === 'stripe' ? 'Stripe' : 'manuel'}</span></td>
      <td>${o.disabled ? '<span class="chip bad">suspendue</span>' : '<span class="chip ok">active</span>'}</td>
      <td>${when(o.createdAt)}</td>
      <td class="menu-cell"><button class="btn ghost small" data-orgcard="${esc(o.id)}">Fiche</button></td></tr>`; }).join('') : '<tr><td colspan="8" class="empty">Aucune entreprise. Cliquez sur « Créer une entreprise ».</td></tr>';
  }
  $('#orgs-q').addEventListener('input', renderOrgs);
  $('#v-orgs').addEventListener('click', e => { const b = e.target.closest('[data-orgcard]') || e.target.closest('tr[data-org]'); if (!b) return; const id = b.dataset.orgcard || b.dataset.org; const o = state.orgs.find(x => x.id === id); if (o) openOrgCard(o); });
  /* 1.33.1 : une même adresse peut porter plusieurs comptes (Google, mot de passe…) : on prend le plus récemment vu, et on le dit */
  const findProfile = v => {
    v = String(v || '').trim(); if (!v) return null;
    const byUid = state.profiles.find(x => x.uid === v); if (byUid) return byUid;   // un UID distingue majuscules et minuscules
    v = v.toLowerCase();
    const list = state.profiles.filter(x => (x.email || '').toLowerCase() === v || (x.emailLower || '') === v).sort((a, b) => (+b.lastSeen || 0) - (+a.lastSeen || 0));
    if (list.length > 1) toast(`${list.length} comptes portent l’adresse ${v} : le plus récemment connecté est retenu (${list[0].uid}). Indiquez l’UID pour en choisir un autre.`);
    return list[0] || null;
  };
  async function setOwnerPlus(o, p) {
    await db.collection('plans').doc(p.uid).set({ plus: true, until: 0, since: Date.now(), updatedAt: Date.now(), by: 'business', orgId: o.id, note: 'Alixo Business — ' + o.name + ' (dirigeant)', email: p.email || '' });
  }
  $('#org-new').addEventListener('click', () => {
    modal(`<h3>Créer une entreprise</h3><p class="muted">Le dirigeant doit avoir un compte Alixo (il s’est connecté au moins une fois). Il reçoit Alixo+ et le code d’invitation s’affiche dans ses Paramètres › Entreprise.</p>
      <label class="field">Nom de l’entreprise<input id="on-name" maxlength="60" placeholder="Ex. Cabinet Durand"></label>
      <label class="field">Dirigeant (e-mail ou UID d’un compte Alixo)<input id="on-owner" placeholder="patron@entreprise.fr" autocomplete="off"></label>
      <div class="row wrap"><label>Places d’employés<input id="on-seats" type="number" min="1" max="500" value="10" style="width:90px"></label><label>Licences Alixo+<input id="on-plus" type="number" min="1" max="500" value="5" style="width:90px"></label></div>
      <label class="field">Note (interne)<input id="on-note" maxlength="140" placeholder="Ex. offre de lancement, facturée à part"></label>
      <div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="on-ok">Créer</button></div>`, (c, close) => {
      c.querySelector('#on-ok').onclick = async () => {
        const name = c.querySelector('#on-name').value.trim(); const p = findProfile(c.querySelector('#on-owner').value);
        if (!name) { toast('Indiquez le nom'); return; }
        if (!p) { toast('Dirigeant introuvable : e-mail ou UID d’un compte qui s’est déjà connecté'); return; }
        if (state.orgs.some(o => o.ownerUid === p.uid)) { toast('Ce compte dirige déjà une entreprise'); return; }
        if (state.orgMembers.some(m => m.uid === p.uid)) { toast('Ce compte est déjà membre d’une entreprise'); return; }
        const seats = Math.max(1, +c.querySelector('#on-seats').value || 10), plusSeats = Math.max(1, +c.querySelector('#on-plus').value || 5);
        const id = p.uid, code = newOrgCode(), now = Date.now();
        const o = { name, ownerUid: id, ownerEmail: p.email || '', ownerName: p.name || p.pseudo || '', plan: 'basic', seats, plusSeats, code, codeAt: now, disabled: false, by: me.email || me.uid, note: c.querySelector('#on-note').value.trim(), createdAt: now, updatedAt: now };
        try {
          const b = db.batch();
          b.set(db.collection('orgs').doc(id), o);
          b.set(db.collection('orgs').doc(id).collection('members').doc(id), { uid: id, name: o.ownerName || (o.ownerEmail || '').split('@')[0], email: o.ownerEmail, emailLower: (o.ownerEmail || '').toLowerCase(), nameLower: String(o.ownerName || '').toLowerCase(), role: 'owner', plus: true, joinedAt: now, lastSeen: 0, online: false });
          b.set(db.collection('orgcodes').doc(code), { orgId: id, name, createdAt: now, by: me.email || me.uid });
          b.set(db.collection('profiles').doc(id), { org: { id, name, role: 'owner' } }, { merge: true });
          await b.commit();
          await setOwnerPlus(Object.assign({ id }, o), p);
        } catch (e) { toast('Création impossible : ' + e.message); return; }
        audit('org.create', id, { name, seats, plusSeats }); close(); toast(`Entreprise « ${name} » créée — code ${code}`);
      };
    });
  });
  function openOrgCard(o) {
    const ms = orgMembersOf(o.id).slice().sort((a, b) => (b.role === 'owner') - (a.role === 'owner') || (a.name || '').localeCompare(b.name || ''));
    const row = (l, v) => `<div class="kv"><span>${l}</span><div>${v}</div></div>`;
    modal(`<div class="ucard-head"><span class="avatar" style="background:#2e8b6a">${esc((o.name || '?')[0].toUpperCase())}</span><div class="u-txt"><h3>${esc(o.name || '—')}</h3><div class="u-mail">${esc(o.ownerName || '')} · ${esc(o.ownerEmail || o.ownerUid || '')}</div><div class="chips">${o.disabled ? '<span class="chip bad">suspendue</span>' : '<span class="chip ok">active</span>'}<span class="chip dim">${o.by === 'stripe' ? 'abonnement Stripe' : 'créée à la main'}</span></div></div></div>
      <div class="kvs">
        ${row('Code d’invitation', `<code class="key-mask" data-copy="${esc(o.code || '')}">${esc(o.code || '—')}</code> <button class="btn ghost small" data-oact="code">Changer</button>`)}
        ${row('Places', `${ms.length} / ${esc(o.seats || 10)} employés · ${orgPlusUsed(o.id)} / ${esc(o.plusSeats || 5)} licences Alixo+ <button class="btn ghost small" data-oact="seats">Modifier</button>`)}
        ${row('Dirigeant', `${esc(o.ownerEmail || o.ownerUid || '')} <button class="btn ghost small" data-oact="owner">Changer</button>`)}
        ${row('Messagerie (1.33)', `${o.chat ? '<span class="chip ok">activée</span>' : '<span class="chip dim">désactivée</span>'} <button class="btn ghost small" data-oact="chat">${o.chat ? 'Désactiver' : 'Activer'}</button> <span class="muted small">option premium, entreprises de 50 employés et plus</span>`)}
        ${row('Identifiant', `<code class="key-mask">${esc(o.id)}</code>`)}
        ${o.note ? row('Note', esc(o.note)) : ''}
        ${o.stripe && o.stripe.subscriptionId ? row('Stripe', `<a href="https://dashboard.stripe.com/subscriptions/${esc(o.stripe.subscriptionId)}" target="_blank" rel="noopener">${esc(o.stripe.subscriptionId)}</a> · ${esc(o.stripe.status || '')}`) : ''}
      </div>
      <h4 style="margin:14px 0 6px">Membres</h4>
      <div class="table-card flat"><table class="rtable"><thead><tr><th>Membre</th><th>Rôle</th><th>Alixo+</th><th>Vu</th><th></th></tr></thead><tbody>${ms.length ? ms.map(m => `<tr><td><b>${esc(m.name || m.email || m.uid)}</b><div class="cell-sub">${esc(m.email || '')}</div></td><td>${m.role === 'owner' ? '<span class="chip brand">dirigeant</span>' : m.role === 'mod' ? '<span class="chip">modérateur</span>' : 'membre'}</td><td>${m.plus || m.role === 'owner' ? '<span class="chip brand"><svg class="ic xs"><use href="#i-crown"/></svg>Alixo+</span>' : '—'}</td><td>${orgOnline(m) ? '<span class="st-line"><i class="dot ok"></i>en ligne</span>' : esc(when(m.lastSeen))}</td><td class="menu-cell">${m.role !== 'owner' ? `<button class="btn ghost small danger" data-orm="${esc(m.uid)}">Retirer</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">Aucun membre pour l’instant.</td></tr>'}</tbody></table></div>
      <div class="ucard-acts"><button class="btn ghost" data-oact="rename">Renommer</button><button class="btn ghost" data-oact="${o.disabled ? 'enable' : 'disable'}">${o.disabled ? 'Réactiver' : 'Suspendre'}</button><button class="btn ghost danger" data-oact="delete">Supprimer</button></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Fermer</button></div>`, (c, close) => {
      c.classList.add('ucard');
      const ref = db.collection('orgs').doc(o.id);
      c.querySelectorAll('[data-copy]').forEach(el => el.onclick = async () => { try { await navigator.clipboard.writeText(el.dataset.copy); toast('Code copié'); } catch { /* */ } });
      c.querySelectorAll('[data-orm]').forEach(b => b.onclick = async () => {
        const m = ms.find(x => x.uid === b.dataset.orm); if (!m) return;
        if (!await confirmBox(`Retirer ${m.name || m.email} ?`, 'Il perd l’accès à l’entreprise et la licence Alixo+ qu’elle lui donnait.', 'Retirer', true)) return;
        const b2 = db.batch();
        b2.delete(ref.collection('members').doc(m.uid));
        b2.set(db.collection('profiles').doc(m.uid), { org: FV.delete() }, { merge: true });
        if (m.plus) b2.set(db.collection('plans').doc(m.uid), { plus: false, until: 0, since: 0, endedAt: Date.now(), updatedAt: Date.now(), by: 'business', orgId: o.id, note: 'Alixo Business — ' + o.name, email: m.email || '' });
        try { await b2.commit(); } catch (e) { toast('Impossible : ' + e.message); return; }
        audit('org.member.remove', o.id, { uid: m.uid }); close(); toast('Membre retiré');
      });
      c.querySelectorAll('[data-oact]').forEach(b => b.onclick = async () => {
        const act = b.dataset.oact;
        if (act === 'rename') { const n = prompt('Nom de l’entreprise', o.name || ''); if (n === null || !n.trim()) return; const name = n.trim().slice(0, 60); await ref.update({ name, updatedAt: Date.now() }); if (o.code) await db.collection('orgcodes').doc(o.code).set({ orgId: o.id, name }, { merge: true }); audit('org.rename', o.id, { name }); close(); toast('Renommée'); }
        if (act === 'seats') { const s = prompt('Places d’employés', String(o.seats || 10)); if (s === null) return; const p = prompt('Licences Alixo+', String(o.plusSeats || 5)); if (p === null) return; await ref.update({ seats: Math.max(1, +s || 10), plusSeats: Math.max(1, +p || 5), updatedAt: Date.now() }); audit('org.seats', o.id, { seats: +s, plusSeats: +p }); close(); toast('Places mises à jour'); }
        if (act === 'code') { if (!await confirmBox('Nouveau code d’invitation ?', 'L’ancien code ne fonctionnera plus.', 'Changer')) return; const code = newOrgCode(); const b3 = db.batch(); b3.set(db.collection('orgcodes').doc(code), { orgId: o.id, name: o.name || '', createdAt: Date.now(), by: me.email || me.uid }); b3.update(ref, { code, codeAt: Date.now(), updatedAt: Date.now() }); if (o.code) b3.delete(db.collection('orgcodes').doc(o.code)); await b3.commit(); audit('org.code', o.id); close(); toast('Nouveau code : ' + code); }
        if (act === 'owner') {
          const v = prompt('Nouveau dirigeant : e-mail ou UID d’un membre de l’entreprise (ou d’un compte Alixo)', ''); if (!v) return;
          const p = findProfile(v); if (!p) { toast('Compte introuvable'); return; }
          const b4 = db.batch(); const now = Date.now();
          b4.update(ref, { ownerUid: p.uid, ownerEmail: p.email || '', ownerName: p.name || p.pseudo || '', updatedAt: now });
          b4.set(ref.collection('members').doc(p.uid), { uid: p.uid, name: p.name || p.pseudo || (p.email || '').split('@')[0], email: p.email || '', emailLower: (p.email || '').toLowerCase(), nameLower: String(p.name || p.pseudo || '').toLowerCase(), role: 'owner', plus: true, joinedAt: now, lastSeen: 0, online: false }, { merge: true });
          if (o.ownerUid && o.ownerUid !== p.uid) b4.set(ref.collection('members').doc(o.ownerUid), { role: 'mod', updatedAt: now }, { merge: true });
          b4.set(db.collection('profiles').doc(p.uid), { org: { id: o.id, name: o.name || '', role: 'owner' } }, { merge: true });
          try { await b4.commit(); await setOwnerPlus(o, p); } catch (e) { toast('Impossible : ' + e.message); return; }
          audit('org.owner', o.id, { uid: p.uid }); close(); toast('Dirigeant changé (l’ancien devient modérateur)');
        }
        if (act === 'chat') {
          if (!o.chat && (o.seats || 10) < 50 && !await confirmBox('Activer la messagerie ?', `Cette entreprise a ${o.seats || 10} places : l’option est prévue à partir de 50 employés.`, 'Activer quand même')) return;
          await ref.update({ chat: !o.chat, chatAt: Date.now(), updatedAt: Date.now() }); audit('org.chat', o.id, { on: !o.chat }); close(); toast(o.chat ? 'Messagerie désactivée' : 'Messagerie activée');
        }
        if (act === 'disable' || act === 'enable') { await ref.update({ disabled: act === 'disable', updatedAt: Date.now() }); audit('org.' + act, o.id); close(); toast(act === 'disable' ? 'Entreprise suspendue' : 'Entreprise réactivée'); }
        if (act === 'delete') {
          if (!await confirmBox(`Supprimer « ${o.name} » ?`, 'Les membres gardent leurs comptes et leurs cours ; ils perdent l’entreprise et les licences Alixo+ qu’elle donnait. Définitif.', 'Supprimer', true)) return;
          const b5 = db.batch(); const now = Date.now();
          for (const m of ms) { b5.delete(ref.collection('members').doc(m.uid)); b5.set(db.collection('profiles').doc(m.uid), { org: FV.delete() }, { merge: true }); if (m.plus || m.role === 'owner') b5.set(db.collection('plans').doc(m.uid), { plus: false, until: 0, since: 0, endedAt: now, updatedAt: now, by: 'business', orgId: o.id, note: 'Alixo Business — ' + o.name, email: m.email || '' }); }
          if (o.code) b5.delete(db.collection('orgcodes').doc(o.code));
          b5.delete(ref);
          try { await b5.commit(); } catch (e) { toast('Suppression impossible : ' + e.message); return; }
          audit('org.delete', o.id, { name: o.name, members: ms.length }); close(); toast('Entreprise supprimée');
        }
      });
    });
  }
  /* ---------------- annonces + version ---------------- */
  const savePub = patch => db.collection('config').doc('public').set(Object.assign({ updatedAt: Date.now() }, patch), { merge: true });
  function renderAnn() {
    const pub = state.pub || {};
    if (document.activeElement !== $('#ver-num')) $('#ver-num').value = pub.latestVersion || '';
    if (document.activeElement !== $('#ver-url')) $('#ver-url').value = pub.downloadUrl || '';
    if (document.activeElement !== $('#ver-note')) $('#ver-note').value = pub.latestNote || '';
    if (document.activeElement !== $('#ver-min')) $('#ver-min').value = pub.minVersion || '';
    if (document.activeElement !== $('#plus-price')) $('#plus-price').value = pub.plusPrice || '';
    if (document.activeElement !== $('#plus-url')) $('#plus-url').value = pub.plusUrl || '';
    if (document.activeElement !== $('#plus-note')) $('#plus-note').value = pub.plusNote || '';
    if (document.activeElement !== $('#plus-api')) $('#plus-api').value = pub.billingApi || '';
    if (document.activeElement !== $('#mcp-api')) $('#mcp-api').value = pub.mcpApi || '';   // 1.56.0 : serveur MCP
    if (document.activeElement !== $('#ai-api')) $('#ai-api').value = pub.aiApi || '';   // serveur IA (Worker alixo-ai)
    if (document.activeElement !== $('#biz-url')) $('#biz-url').value = pub.businessUrl || '';
    const A = (pub.announcements || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const aud = a => ({ all: 'tous', droit: 'Droit', economie: 'Économie', sante: 'Santé', commerce: 'Commerce', staps: 'STAPS' })[a.audience || 'all'] || a.audience;
    $('#ann-tbl tbody').innerHTML = A.length ? A.map(a => `<tr data-aid="${esc(a.id)}"><td><b>${esc(a.title)}</b><div class="muted small">${esc(a.text || '')}${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">lien</a>` : ''}</div></td><td><span class="chip dim">${esc(aud(a))}</span>${a.silent ? ' <span class="chip dim">discrète</span>' : ''}</td><td>${when(a.ts)}</td><td>${a.until ? (a.until < Date.now() ? '<span class="chip bad">expirée</span> ' : '') + when(a.until) : '—'}</td><td><div class="acts"><button data-aa="del" class="danger">Supprimer</button></div></td></tr>`).join('') : '<tr><td colspan="5" class="empty">Aucune annonce.</td></tr>';
  }
  $('#ver-save').addEventListener('click', async () => {
    const v = $('#ver-num').value.trim();
    if (v && !/^\d+\.\d+\.\d+$/.test(v)) { toast('Numéro attendu : x.y.z'); return; }
    const mn = $('#ver-min').value.trim();
    if (mn && !/^\d+\.\d+\.\d+$/.test(mn)) { toast('Version minimale attendue : x.y.z'); return; }
    if (mn && v && cmpVer(mn, v) > 0) { toast('La version minimale ne peut pas dépasser la version disponible'); return; }
    await savePub({ latestVersion: v, downloadUrl: $('#ver-url').value.trim(), latestNote: $('#ver-note').value.trim(), minVersion: mn }); toast('Version enregistrée');
  });
  $('#plus-save').addEventListener('click', async () => {
    const url = $('#plus-url').value.trim();
    if (url && !/^https?:\/\//.test(url)) { toast('Le lien doit commencer par https://'); return; }
    const api = $('#plus-api').value.trim().replace(/\/+$/, '');
    if (api && !/^https:\/\//.test(api)) { toast('L’adresse du serveur de paiement doit commencer par https://'); return; }
    if (api) { try { const r = await fetch(api + '/'); const j = await r.json(); if (!j.ok) throw new Error(); if (!j.prices.monthly || !j.prices.yearly) toast('Serveur joignable, mais un tarif manque (STRIPE_PRICE_MONTHLY / STRIPE_PRICE_YEARLY dans wrangler.toml)'); } catch { toast('Serveur de paiement injoignable à cette adresse : vérifiez le déploiement (billing/README.md)'); return; } }
    const biz = $('#biz-url').value.trim();
    if (biz && !/^https:\/\//.test(biz)) { toast('L’adresse du tableau de bord Business doit commencer par https://'); return; }
    /* 1.56.0 : serveur MCP (Worker mcp/) — https, sans chemin ; vérifié par /health s'il répond */
    const mcpApi = $('#mcp-api').value.trim().replace(/\/+$/, '').replace(/\/mcp$/, '');
    /* même liste fermée que setMcpApi (app/js/cloudconfig.js) : sinon l'application ignorerait l'adresse sans rien dire */
    if (mcpApi && !/^https:\/\/(alixo-mcp\.[a-z0-9-]+\.workers\.dev|mcp\.alixoapp\.com)$/.test(mcpApi)) { toast('Adresse du serveur MCP refusée : elle doit être https://alixo-mcp.<compte>.workers.dev ou https://mcp.alixoapp.com (sans chemin). Rien n’a été enregistré.', { duration: 9000 }); return; }
    if (mcpApi) { try { const r = await fetch(mcpApi + '/health'); const j = await r.json(); if (!j.ok || j.service !== 'alixo-mcp') throw new Error(); } catch { toast('Serveur MCP injoignable ou inattendu : adresse enregistrée quand même, vérifiez-la'); } }
    /* serveur IA (Worker ai/) : seulement une adresse de la liste épinglée AI_HOSTS (la même que app/js/aicloud.js et
       app/js/cloudconfig.js) — toute autre serait ignorée par l'application ; vérifié par /health */
    const aiApi = $('#ai-api').value.trim().replace(/\/+$/, '');
    if (aiApi && !AI_HOSTS.includes(aiApi)) { toast(AI_HOSTS.length ? 'Adresse du serveur IA refusée : elle ne figure pas dans la liste des adresses inscrites dans l’application (AI_HOSTS). Rien n’a été enregistré.' : 'Adresse du serveur IA refusée : aucune adresse n’est encore inscrite dans l’application (liste AI_HOSTS, à renseigner au déploiement). Rien n’a été enregistré.', 9000); return; }
    if (aiApi) { try { const r = await fetch(aiApi + '/health', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }); const j = await r.json(); if (j.service !== 'alixo-ai') throw new Error(); if (!j.ok) toast('Serveur IA joignable, mais pas prêt (clé Anthropic, registre ou arrêt AI_KILL) : adresse enregistrée', 6000); } catch { toast('Serveur IA injoignable ou inattendu : adresse enregistrée quand même, vérifiez-la', 6000); } }
    if (aiApi !== (state.pub.aiApi || '')) audit('ai.api', aiApi);
    await savePub({ plusPrice: $('#plus-price').value.trim(), plusUrl: url, plusNote: $('#plus-note').value.trim(), billingApi: api, mcpApi, aiApi, businessUrl: biz ? biz.replace(/\/?$/, '/') : '' }); toast('Offre Alixo+ enregistrée');
  });
  $('#ann-add').addEventListener('click', () => {
    modal(`<h3>Nouvelle annonce</h3><label class="field">Titre<input id="an-title" maxlength="140" placeholder="Ex. Maintenance dimanche matin"></label><label class="field">Texte<textarea id="an-text" maxlength="600" placeholder="Détails (facultatif)"></textarea></label><label class="field">Lien (facultatif)<input id="an-url" placeholder="https://…"></label>
      <div class="row wrap"><label>Public<select id="an-aud"><option value="all">Tout le monde</option><option value="droit">Droit</option><option value="economie">Économie</option><option value="sante">Santé</option><option value="commerce">Commerce &amp; marketing</option><option value="staps">STAPS</option></select></label><label>Expire le<input id="an-until" type="date"></label><label class="chk"><input type="checkbox" id="an-silent"> Discrète (pas de bandeau, seulement dans la cloche)</label></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="an-ok">Publier</button></div>`, (c, close) => {
      c.querySelector('#an-ok').onclick = async () => {
        const title = c.querySelector('#an-title').value.trim(); if (!title) { toast('Un titre est nécessaire'); return; }
        const until = c.querySelector('#an-until').value ? new Date(c.querySelector('#an-until').value + 'T23:59:59').getTime() : 0;
        const a = { id: uid8(), title, text: c.querySelector('#an-text').value.trim(), url: c.querySelector('#an-url').value.trim(), audience: c.querySelector('#an-aud').value, ts: Date.now(), until, silent: c.querySelector('#an-silent').checked, by: me.email || me.uid };
        await savePub({ announcements: FV.arrayUnion(a) }); close(); toast('Annonce publiée');
      };
    });
  });
  $('#ann-tbl').addEventListener('click', async e => {
    const b = e.target.closest('[data-aa]'); if (!b) return;
    const id = b.closest('tr').dataset.aid; const a = (state.pub.announcements || []).find(x => x.id === id); if (!a) return;
    if (!await confirmBox('Supprimer l’annonce ?', 'Elle disparaîtra de la liste ; les utilisateurs qui l’ont déjà reçue la gardent dans leur cloche.', 'Supprimer', true)) return;
    await savePub({ announcements: FV.arrayRemove(a) }); toast('Annonce supprimée');
  });

  /* ---------------- administrateurs ---------------- */
  function renderAdmins() {
    $('#adm-tbl tbody').innerHTML = state.admins.length ? state.admins.map(a => `<tr data-uid="${esc(a.uid)}"><td><b>${esc(a.email || '—')}</b>${a.uid === (me && me.uid) ? ' <span class="chip">vous</span>' : ''}</td><td class="u-sub">${esc(a.uid)}</td><td>${when(a.addedAt)}${a.addedBy ? `<div class="muted small">par ${esc(a.addedBy)}</div>` : ''}</td><td><div class="acts">${a.uid === (me && me.uid) ? '' : '<button data-ad="del" class="danger">Retirer</button>'}</div></td></tr>`).join('') : '<tr><td colspan="4" class="empty">Aucun administrateur (impossible en principe : vous êtes ici).</td></tr>';
    renderUsers();
  }
  $('#adm-add').addEventListener('click', async () => {
    const raw = $('#adm-mail').value.trim(), v = raw.toLowerCase(); if (!v) return;
    let uid = raw, email = '';
    /* 1.83.1 : l'adresse d'une fiche est écrite par son titulaire : jamais de choix silencieux entre deux comptes, et l'UID est
       toujours confirmé avant de donner les droits d'administrateur */
    if (v.includes('@')) {
      const l = state.profiles.filter(x => (x.email || '').toLowerCase() === v || (x.emailLower || '').toLowerCase() === v);
      if (!l.length) { toast('Aucun utilisateur Alixo avec cet e-mail (il doit s’être connecté au moins une fois)'); return; }
      if (l.length > 1) { toast(`${l.length} comptes portent cette adresse : indiquez l’UID du bon compte (${l.map(x => x.uid).join(', ')})`); return; }
      uid = l[0].uid; email = l[0].email || v;
    } else {
      const p = state.profiles.find(x => x.uid === raw); if (!p) { toast('Aucun utilisateur Alixo avec cet UID (majuscules et minuscules comptent)'); return; }
      email = p.email || '';
    }
    if (!await confirmBox('Ajouter cet administrateur ?', `${email || 'Compte sans adresse'} · UID ${uid}. Ce compte aura tous les droits sur ce panneau. Vérifiez l’UID auprès de la personne : l’adresse seule ne prouve pas que le compte est le sien.`, 'Ajouter')) return;
    await db.collection('admins').doc(uid).set({ email, addedAt: Date.now(), addedBy: me.email || me.uid });
    audit('admin.add', uid, { email });
    $('#adm-mail').value = ''; toast('Administrateur ajouté');
  });
  $('#adm-tbl').addEventListener('click', async e => {
    const b = e.target.closest('[data-ad]'); if (!b) return;
    const uid = b.closest('tr').dataset.uid; if (uid === me.uid) return;
    if (!await confirmBox('Retirer cet administrateur ?', 'Il perdra l’accès à ce panneau (ses cours ne sont pas touchés).', 'Retirer', true)) return;
    await db.collection('admins').doc(uid).delete(); audit('admin.remove', uid); toast('Administrateur retiré');
  });

  /* ---------------- présence (1.12) ----------------
     L'application écrit un battement au plus toutes les 5 min, et seulement si l'utilisateur a agi depuis le précédent (1.68) : online, activity
     (library / editor / idle / background), activeAt (dernière action), lastSeen. Au-delà de 11 min sans battement,
     l'utilisateur est considéré hors ligne ; une activité vieille de moins de 7 min peut être plus récente que ce qu'on en sait. */
  const PRES_TTL = 11 * 60000;
  function presence(p) {
    const now = Date.now();
    const fresh = p.lastSeen && now - p.lastSeen < PRES_TTL && p.online !== false;
    if (!fresh) return { on: false, cls: 'off', label: p.lastSeen ? `Hors ligne · vu ${ago(p.lastSeen)}` : 'Jamais connecté', sub: '' };
    const act = p.activity || 'library';
    const idleMin = p.activeAt ? Math.round((now - p.activeAt) / 60000) : 0;
    if (act === 'idle' || idleMin >= 7) return { on: true, cls: 'on idle', label: 'Connecté · inactif', sub: `sans action depuis ${idleMin} min` };
    if (act === 'background') return { on: true, cls: 'on idle', label: 'Connecté · en arrière-plan', sub: 'fenêtre masquée' };
    if (act === 'editor') return { on: true, cls: 'on', label: 'Connecté · rédige une séance', sub: 'en cours…' };
    return { on: true, cls: 'on', label: 'Connecté · bibliothèque', sub: 'en cours…' };
  }
  function presenceHTML(p) { const pr = presence(p); return `<span class="pres ${pr.cls}" title="${esc(when(p.lastSeen))}">${esc(pr.label)}${pr.sub ? `<span class="sub">${esc(pr.sub)}</span>` : ''}</span>`; }

  /* ---------------- messages directs (1.12) ---------------- */
  const userLabel = p => p ? (p.name || p.pseudo || p.email || p.uid) : '';
  const findUser = q => { const id = String(q || '').trim(); q = id.toLowerCase(); if (!q) return null; return state.profiles.find(p => p.uid === id) || state.profiles.find(p => (p.email || '').toLowerCase() === q) || state.profiles.find(p => (p.pseudo || '').toLowerCase() === q || (p.name || '').toLowerCase() === q) || state.profiles.find(p => String(userLabel(p) + ' ' + (p.email || '')).toLowerCase().includes(q)) || null; };
  const msgLogRef = db.collection('config').doc('msglog');
  async function sendMessage(targets, m) {
    const ts = Date.now(), by = me.email || me.uid;
    let batch = db.batch(), n = 0; const items = [];
    for (const p of targets) {
      const id = uid8() + uid8().slice(0, 4);
      batch.set(db.collection('inbox').doc(p.uid).collection('msgs').doc(id), { title: m.title, text: m.text, url: m.url, popup: !!m.popup, ts, by });
      items.push({ id, uid: p.uid, email: p.email || '', name: userLabel(p), title: m.title, ts, by, popup: !!m.popup });
      if (++n % 400 === 0) { await batch.commit(); batch = db.batch(); }
    }
    if (n % 400) await batch.commit();
    audit('msg.send', targets.length === 1 ? targets[0].uid : '', { n, title: m.title, popup: !!m.popup });
    /* journal (200 derniers envois) */
    const log = state.msglog.concat(items).sort((a, b) => b.ts - a.ts).slice(0, 200);
    await msgLogRef.set({ items: log, updatedAt: ts });
    return n;
  }
  function openMsgModal(p) {
    modal(`<h3>Message à ${esc(userLabel(p))}</h3><p class="muted small">${esc(p.email || p.uid)} · ${esc(presence(p).label)}</p>
      <label class="field">Titre<input id="mm-title" maxlength="140" placeholder="Ex. Votre clé IA arrive demain"></label><label class="field">Texte<textarea id="mm-text" maxlength="1200" placeholder="Message (facultatif)"></textarea></label><label class="field">Lien (facultatif)<input id="mm-url" placeholder="https://…"></label>
      <label class="chk"><input type="checkbox" id="mm-popup"> Afficher en fenêtre (l’utilisateur doit la fermer)</label>
      <div class="modal-foot"><button class="btn ghost" data-close>Annuler</button><button class="btn" id="mm-ok">Envoyer</button></div>`, (c, close) => {
      c.querySelector('#mm-ok').onclick = async () => {
        const title = c.querySelector('#mm-title').value.trim(); if (!title) { toast('Un titre est nécessaire'); return; }
        try { await sendMessage([p], { title, text: c.querySelector('#mm-text').value.trim(), url: c.querySelector('#mm-url').value.trim(), popup: c.querySelector('#mm-popup').checked }); close(); toast('Message envoyé'); showView('msg'); }
        catch (e) { toast('Envoi impossible : ' + e.message); }
      };
    });
  }
  let msgReady = false;
  function msgEnsure() {
    if (!msgReady) {
      msgReady = true;
      $('#msg-to').addEventListener('input', () => { const p = findUser($('#msg-to').value); $('#msg-to-hint').textContent = p ? `→ ${userLabel(p)} · ${p.email || p.uid} · ${presence(p).label}` : ($('#msg-to').value.trim() ? 'Aucun utilisateur ne correspond' : ''); });
      $('#msg-all').addEventListener('change', () => { $('#msg-to').disabled = $('#msg-all').checked; });
      $('#msg-q').addEventListener('input', renderMsgLog);
      $('#msg-refresh').addEventListener('click', () => { msgStatus.clear(); renderMsgLog(); });
      $('#msg-send').addEventListener('click', async () => {
        const title = $('#msg-title').value.trim(); if (!title) { toast('Un titre est nécessaire'); return; }
        const all = $('#msg-all').checked;
        const targets = all ? filteredUsers().filter(p => !p.disabled) : [findUser($('#msg-to').value)].filter(Boolean);
        if (!targets.length) { toast(all ? 'Aucun utilisateur affiché dans l’onglet Utilisateurs' : 'Choisissez un destinataire'); return; }
        if (all && !await confirmBox('Envoyer à tout le monde ?', `${targets.length} utilisateur(s) recevront ce message.`, 'Envoyer')) return;
        $('#msg-send').disabled = true;
        try {
          const n = await sendMessage(targets, { title, text: $('#msg-text').value.trim(), url: $('#msg-url').value.trim(), popup: $('#msg-popup').checked });
          toast(`${n} message(s) envoyé(s)`); $('#msg-title').value = ''; $('#msg-text').value = ''; $('#msg-url').value = '';
        } catch (e) { toast('Envoi impossible : ' + e.message); }
        $('#msg-send').disabled = false;
      });
    }
    $('#msg-users').innerHTML = state.profiles.map(p => `<option value="${esc(p.email || p.uid)}">${esc(userLabel(p))}${p.pseudo ? ' @' + esc(p.pseudo) : ''}</option>`).join('');
    const n = filteredUsers().length; $('#msg-all-n').textContent = `${n} destinataire${n > 1 ? 's' : ''}`;
    renderMsgLog();
  }
  /* suivi (reçu / lu) : lu une fois par ligne affichée, « Actualiser » relit */
  const msgStatus = new Map();
  function renderMsgLog() {
    const tb = $('#msg-tbl tbody'); if (!tb || $('#v-msg').hidden) return;
    const q = ($('#msg-q').value || '').trim().toLowerCase();
    const items = state.msglog.filter(m => !q || [m.email, m.name, m.title, m.by].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 60);
    $('#msg-count').textContent = `${items.length} / ${state.msglog.length}`;
    const stHTML = st => !st ? '<span class="msg-status">…</span>' : st.gone ? '<span class="chip dim">supprimé</span>' : st.readAt ? `<span class="chip ok" title="${esc(when(st.readAt))}">lu ${ago(st.readAt)}</span>` : st.deliveredAt ? `<span class="chip warn" title="${esc(when(st.deliveredAt))}">reçu ${ago(st.deliveredAt)}${st.deliveredOn ? ' · ' + (st.deliveredOn === 'desktop' ? 'PC' : 'web') : ''}</span>` : '<span class="chip dim">en attente</span>';
    tb.innerHTML = items.length ? items.map(m => `<tr data-mid="${esc(m.id)}" data-muid="${esc(m.uid)}"><td><div class="u-main">${esc(m.name || m.email || m.uid)}</div><div class="u-sub">${esc(m.email || '')}</div></td><td><b>${esc(m.title)}</b>${m.popup ? ' <span class="chip dim">fenêtre</span>' : ''}<div class="muted small">par ${esc(m.by || '')}</div></td><td title="${esc(when(m.ts))}">${ago(m.ts)}</td><td class="st">${stHTML(msgStatus.get(m.id))}</td><td><div class="acts"><button data-ma="del" class="danger" title="Retirer le message de la boîte de l’utilisateur (s’il ne l’a pas encore reçu, il ne le verra pas)">Supprimer</button></div></td></tr>`).join('') : '<tr><td colspan="5" class="empty">Aucun message envoyé.</td></tr>';
    for (const m of items) {
      if (msgStatus.has(m.id)) continue;
      msgStatus.set(m.id, null);
      db.collection('inbox').doc(m.uid).collection('msgs').doc(m.id).get().then(snap => {
        msgStatus.set(m.id, snap.exists ? tidy(snap.data(), NUMS, ['deliveredOn'], {}) : { gone: true });
        const cell = tb.querySelector(`tr[data-mid="${m.id}"] td.st`); if (cell) cell.innerHTML = stHTML(msgStatus.get(m.id));
      }).catch(() => { msgStatus.set(m.id, { gone: true }); });
    }
  }
  $('#msg-tbl').addEventListener('click', async e => {
    const b = e.target.closest('[data-ma]'); if (!b) return;
    const tr = b.closest('tr'); const id = tr.dataset.mid, uid = tr.dataset.muid;
    if (!await confirmBox('Supprimer ce message ?', 'Il disparaît de la boîte de réception de l’utilisateur et du journal.', 'Supprimer', true)) return;
    try {
      await db.collection('inbox').doc(uid).collection('msgs').doc(id).delete().catch(() => {});
      await msgLogRef.set({ items: state.msglog.filter(m => m.id !== id), updatedAt: Date.now() });
      msgStatus.delete(id); toast('Message supprimé');
    } catch (err) { toast('Suppression impossible : ' + err.message); }
  });

  /* ---------------- explorateur de la base (1.12, lecture seule) ----------------
     Façon phpMyAdmin : collections racine, documents par pages de 50, recherche locale, filtre serveur,
     document complet avec ses sous-collections connues. Firestore ne liste pas les sous-collections
     depuis le navigateur : elles sont déclarées ici. */
  const DB_ROOTS = ['profiles', 'admins', 'keys', 'plans', 'billing', 'codes', 'inbox', 'config', 'shares', 'mail', 'audit'];   // 1.26 : plus de users/ (contenu des cours)
  const DB_SUBS = { shares: ['log', 'presence'], inbox: ['msgs'] };   // 1.26 : plus de users/** ni de contenu de partage
  const DB_PAGE = 50;
  const dbs = { path: '', docs: [], last: null, where: null, done: false, busy: false, ready: false };
  /* sous-collections connues d'un document : users/UID → docs, imgs, files ; users/UID/files/ID → chunks */
  const subsFor = docPath => { const segs = docPath.split('/'); if (segs.length === 2) return DB_SUBS[segs[0]] || []; if (segs.length === 4) return DB_SUBS[segs[0] + '/*/' + segs[2]] || []; return []; };
  const parseVal = v => { v = String(v).trim(); if (v === 'true') return true; if (v === 'false') return false; if (v === 'null') return null; if (/^-?\d+(\.\d+)?$/.test(v)) return +v; if (/^[\[{"]/.test(v)) { try { return JSON.parse(v); } catch { /* texte */ } } return v; };
  const fmtCell = v => { if (v === null || v === undefined) return '<span class="t-null">null</span>'; if (typeof v === 'number') return `<span class="t-num">${v}</span>`; if (typeof v === 'boolean') return `<span class="t-bool">${v}</span>`; if (typeof v === 'string') return esc(v.length > 80 ? v.slice(0, 80) + '…' : v); if (Array.isArray(v)) return `<span class="t-obj">[${v.length}]</span> ${esc(JSON.stringify(v).slice(0, 60))}`; if (v && typeof v.toDate === 'function') return esc(v.toDate().toISOString()); if (typeof v === 'object') return `<span class="t-obj">{${Object.keys(v).length}}</span> ${esc(JSON.stringify(v).slice(0, 60))}`; return esc(String(v)); };
  const jsonHL = j => esc(j).replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/gi, (m, str, colon, bool, nul, num) => str ? (colon ? `<span class="js-k">${str}</span>${colon}` : `<span class="js-s">${str}</span>`) : bool ? `<span class="js-b">${bool}</span>` : nul ? `<span class="js-x">${nul}</span>` : `<span class="js-n">${num}</span>`);
  const plain = v => { if (v && typeof v.toDate === 'function') return v.toDate().toISOString(); if (Array.isArray(v)) return v.map(plain); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = plain(v[k]); return o; } return v; };
  function dbEnsure() {
    if (dbs.ready) return;
    dbs.ready = true;
    $('#db-cols').innerHTML = DB_ROOTS.map(c => `<button data-col="${c}">${c}</button>`).join('');
    $('#db-cols').addEventListener('click', e => { const b = e.target.closest('[data-col]'); if (b) dbOpen(b.dataset.col); });
    $('#db-go').addEventListener('click', () => { const p = $('#db-path').value.trim().replace(/^\/+|\/+$/g, ''); if (!p) return; if (p.split('/').length % 2 === 0) dbOpenDoc(p); else dbOpen(p); });
    $('#db-path').addEventListener('keydown', e => { if (e.key === 'Enter') $('#db-go').click(); });
    $('#db-q').addEventListener('input', dbRenderTable);
    $('#db-filter').addEventListener('click', () => { const f = $('#db-wf').value.trim(); if (!f) { toast('Indiquez un champ'); return; } dbOpen(dbs.path, { field: f, op: $('#db-wo').value, value: parseVal($('#db-wv').value) }); });
    $('#db-reset').addEventListener('click', () => { $('#db-wf').value = ''; $('#db-wv').value = ''; $('#db-q').value = ''; dbOpen(dbs.path); });
    $('#db-more').addEventListener('click', () => dbLoad());
    $('#db-export').addEventListener('click', () => { if (!dbs.docs.length) { toast('Rien à exporter'); return; } audit('db.export', dbs.path, { n: dbs.docs.length }); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(dbs.docs.map(d => Object.assign({ _id: d.id, _path: d.path }, plain(d.data))), null, 2)], { type: 'application/json' })); a.download = `alixo-${dbs.path.replace(/\//g, '_')}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); });
    $('#db-tbl').addEventListener('click', e => { const tr = e.target.closest('tr[data-path]'); if (tr) dbOpenDoc(tr.dataset.path); });
    $('#db-crumbs').addEventListener('click', e => { const b = e.target.closest('[data-cp]'); if (!b) return; const p = b.dataset.cp; if (!p) return; if (p.split('/').length % 2 === 0) dbOpenDoc(p); else dbOpen(p); });
    dbOpen(dbs.start || 'profiles');
  }
  function dbCrumbs(path) {
    const segs = path.split('/'); let acc = '';
    $('#db-crumbs').innerHTML = '<button data-cp="">racine</button>' + segs.map((sg, i) => { acc += (i ? '/' : '') + sg; const last = i === segs.length - 1; return `<span class="sep">/</span>${last ? `<span class="cur">${esc(sg)}</span>` : `<button data-cp="${esc(acc)}">${esc(sg)}</button>`}`; }).join('');
    $$('#db-cols button').forEach(b => b.classList.toggle('on', b.dataset.col === segs[0]));
    $('#db-path').value = path;
  }
  function dbQuery() {
    let q = db.collection(dbs.path);
    if (dbs.where) q = q.where(dbs.where.field, dbs.where.op, dbs.where.value);
    else q = q.orderBy(firebase.firestore.FieldPath.documentId());
    if (dbs.last) q = q.startAfter(dbs.last);
    return q.limit(DB_PAGE);
  }
  async function dbOpen(path, where) {
    if (!path) return;
    dbs.path = path; dbs.docs = []; dbs.last = null; dbs.where = where || null; dbs.done = false;
    if (path !== 'audit') audit('db.list', path, where ? { where: `${where.field} ${where.op} ${JSON.stringify(where.value)}` } : null);
    if (!where) { $('#db-wf').value = ''; $('#db-wv').value = ''; }
    dbCrumbs(path);
    $('#db-tbl thead').innerHTML = ''; $('#db-tbl tbody').innerHTML = '';
    $('#db-status').textContent = 'Lecture…';
    dbCount(path, where);
    await dbLoad();
  }
  let dbTotal = null;
  async function dbCount(path, where) {
    dbTotal = null;
    try {
      let q = db.collection(path); if (where) q = q.where(where.field, where.op, where.value);
      if (typeof q.count !== 'function') return;
      const s = await q.count().get(); dbTotal = s.data().count; dbStatus();
    } catch { dbTotal = null; }
  }
  function dbStatus() {
    const n = dbs.docs.length;
    $('#db-status').innerHTML = `<b>${esc(dbs.path)}</b> · ${n} document${n > 1 ? 's' : ''} chargé${n > 1 ? 's' : ''}${dbTotal !== null ? ` sur <b>${dbTotal}</b>` : ''}${dbs.where ? ` · filtre <code>${esc(dbs.where.field)} ${esc(dbs.where.op)} ${esc(JSON.stringify(dbs.where.value))}</code>` : ''}${dbs.done ? ' · fin de la collection' : ''}`;
    $('#db-more').hidden = dbs.done || dbs.busy;
  }
  async function dbLoad() {
    if (dbs.busy || dbs.done) return;
    dbs.busy = true; $('#db-more').disabled = true;
    try {
      const snap = await dbQuery().get();
      snap.forEach(d => dbs.docs.push({ id: d.id, path: d.ref.path, data: d.data() }));
      dbs.last = snap.docs[snap.docs.length - 1] || dbs.last;
      if (snap.size < DB_PAGE) dbs.done = true;
      dbRenderTable();
    } catch (e) {
      $('#db-status').innerHTML = `<span class="err">Lecture impossible : ${esc(e.message)}</span>` + (/index/i.test(e.message) ? ' <span class="muted">(ce filtre demande un index : le lien dans la console du navigateur le crée)</span>' : /permission/i.test(e.message) ? ' <span class="muted">(règles Firestore : republiez firestore.rules, SETUP-COMPTES.md § 6)</span>' : '');
      console.error(e);
    }
    dbs.busy = false; $('#db-more').disabled = false; dbStatus();
  }
  function dbRenderTable() {
    const q = ($('#db-q').value || '').trim().toLowerCase();
    const rows = dbs.docs.filter(d => !q || d.id.toLowerCase().includes(q) || JSON.stringify(plain(d.data)).toLowerCase().includes(q));
    const cols = []; const seen = new Set();
    for (const d of rows) for (const k of Object.keys(d.data)) if (!seen.has(k)) { seen.add(k); cols.push(k); }
    cols.sort((a, b) => a.localeCompare(b));
    const shown = cols.slice(0, 14);
    $('#db-tbl thead').innerHTML = `<tr><th>id</th>${shown.map(c => `<th>${esc(c)}</th>`).join('')}${cols.length > shown.length ? `<th>+${cols.length - shown.length} champs</th>` : ''}</tr>`;
    $('#db-tbl tbody').innerHTML = rows.length ? rows.map(d => `<tr data-path="${esc(d.path)}"><td class="id">${esc(d.id)}</td>${shown.map(c => `<td title="${esc(typeof d.data[c] === 'string' ? d.data[c].slice(0, 400) : JSON.stringify(plain(d.data[c]) ?? null).slice(0, 400))}">${c in d.data ? fmtCell(d.data[c]) : ''}</td>`).join('')}${cols.length > shown.length ? '<td class="muted">…</td>' : ''}</tr>`).join('') : `<tr><td colspan="${shown.length + 2}" class="empty">${dbs.docs.length ? 'Aucun document chargé ne contient ce texte.' : 'Collection vide (ou pas encore lue).'}</td></tr>`;
    dbStatus();
  }
  async function dbOpenDoc(path) {
    const segs = path.split('/'); const col = segs.slice(0, -1).join('/');
    modal(`<h3 style="font-family:ui-monospace,Consolas,monospace; font-size:14px; word-break:break-all">${esc(path)}</h3><div id="dbd-body" class="muted">Lecture…</div><div class="modal-foot"><button class="btn ghost small" id="dbd-copy">Copier le JSON</button><button class="btn ghost small" id="dbd-open-col">Ouvrir la collection</button><button class="btn ghost" data-close>Fermer</button></div>`, async (c, close) => {
      c.closest('.modal-card').classList.add('db-doc');
      c.querySelector('#dbd-open-col').onclick = () => { close(); dbOpen(col); };
      try {
        audit('db.read', path);
        const snap = await db.doc(path).get();
        if (!snap.exists) { c.querySelector('#dbd-body').innerHTML = '<p class="err">Ce document n’existe pas (une sous-collection peut exister sans document parent).</p>' + subsHTML(path); bindSubs(c, close, path); return; }
        const data = plain(snap.data());
        let decoded = '';
        for (const k of ['data', 'meta']) if (typeof data[k] === 'string' && /^[\[{]/.test(data[k])) { try { const j = JSON.parse(data[k]); decoded += `<h3 style="margin-top:12px">Champ <code>${k}</code> décodé (JSON)</h3><pre>${jsonHL(JSON.stringify(j, null, 2).slice(0, 200000))}</pre>`; } catch { /* pas du JSON */ } }
        const json = JSON.stringify(data, null, 2);
        c.querySelector('#dbd-body').innerHTML = `<div class="muted small">${Object.keys(data).length} champ(s) · ${fmtBytes(json.length)}</div>${subsHTML(path)}<pre>${jsonHL(json.length > 200000 ? json.slice(0, 200000) + '\n… (tronqué)' : json)}</pre>${decoded}`;
        c.querySelector('#dbd-copy').onclick = async () => { try { await navigator.clipboard.writeText(json); toast('JSON copié'); } catch { /* presse-papiers indisponible */ } };
        bindSubs(c, close, path);
      } catch (e) { c.querySelector('#dbd-body').innerHTML = `<p class="err">Lecture impossible : ${esc(e.message)}</p>`; }
    });
    function subsHTML(p) { const subs = subsFor(p); return subs.length ? `<div class="subs">Sous-collections : ${subs.map(sc => `<button class="btn ghost small" data-sub="${esc(p + '/' + sc)}">${esc(sc)}</button>`).join('')}</div>` : ''; }
    function bindSubs(c, close, p) { c.querySelectorAll('[data-sub]').forEach(b => b.addEventListener('click', () => { close(); dbOpen(b.dataset.sub); })); }
  }
})();
