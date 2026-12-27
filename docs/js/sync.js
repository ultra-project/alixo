/* ============================================================
   Alixo — synchronisation des cours (Cloud Firestore)
   Chargé APRÈS app.js. Miroir du store local :
   - users/{uid}            → dossiers + paramètres (méta ; réglages datés par settingsAt depuis 1.16)
   - users/{uid}/docs/{id}  → une séance par document
   Le contenu est stocké en JSON (champ `data`) pour éviter les
   limites de types Firestore. Conflits : dernière écriture gagne
   (updatedAt). Hors ligne : Firestore met les écritures en file
   et synchronise à la reconnexion.
   ============================================================ */
'use strict';

window.AlixoSync = (() => {
  const A = window.AlixoAuth;
  const app = window.AlixoApp;
  if (!A || !A.isConfigured || !A.account() || !app || window.ALIXO_AUX) {   // 1.35 : un volet de l'écran partagé (1.45 : ou une fenêtre de document) ne synchronise pas (la fenêtre principale le fait)
    return { enabled: false, onLocalSave() {}, status: () => 'inactif' };
  }

  const uid = A.account().uid;
  const db = firebase.firestore();
  /* cache hors ligne (IndexedDB) : un seul appel par page, quel que soit le nombre d'évaluations de ce module (garde posée
     sur l'espace de noms firebase, partagé par toute la page). La version compat embarquée (10.14.1) n'expose pas
     persistentLocalCache() (FirestoreSettings.localCache) : enablePersistence reste l'API disponible. Son avertissement de
     dépréciation est écrit de façon synchrone par le journal de Firestore pendant l'appel : niveau « error » le temps de
     l'appel, puis retour à « warn » (les autres avertissements restent visibles). */
  if (!firebase.__alixoPersistence) {
    firebase.__alixoPersistence = true;
    const quiet = typeof firebase.firestore.setLogLevel === 'function';
    try {
      if (quiet) firebase.firestore.setLogLevel('error');
      db.enablePersistence({ synchronizeTabs: false }).catch(() => {});
    } catch { /* déjà actif */ } finally {
      if (quiet) firebase.firestore.setLogLevel('warn');
    }
  }

  const userRef = db.collection('users').doc(uid);
  const docsRef = userRef.collection('docs');
  const imgsRef = userRef.collection('imgs');   // images des cours : une entrée par image (data URL)

  let lastPushedDocs = new Map();   // id → JSON poussé (ou reçu) — évite les échos
  const cloudIds = new Set();       // séances connues dans le nuage
  /* 1.63.0 : id → updatedAt de la dernière version REÇUE du compte. Une séance modifiée ici ne repart jamais avec une date
     antérieure ou égale à celle-là (push) : sinon l'appareil dont l'horloge avance, qui tient la version précédente pour
     « plus récente », la renvoyait et écrasait la modification. */
  const cloudAt = new Map();
  const noteCloudAt = (id, at) => { const t = +at; if (Number.isFinite(t) && t > 0 && t < Number.MAX_SAFE_INTEGER) cloudAt.set(id, t); else cloudAt.delete(id); };
  let lastPushedMeta = '';          // notre méta (metaJson) telle que le compte la tient — ou une méta reçue équivalente
  let cloudMeta = '';               // 1.63.0 : texte exact de la méta du compte, tel que vu ou écrit en dernier (base de la transaction d'envoi)
  const tombstoned = (kind, id, since) => app.isTombstoned ? app.isTombstoned(kind, id, since || 0) : false;
  let pushTm = null;
  let started = false;
  let statusTxt = 'connexion…';

  const docJson = d => JSON.stringify(d);
  /* 1.63.0 : + deleted — pierres tombales (séances, dossiers, tâches, catégories, événements : id → date), pour qu'un appareil
     à copie ancienne ne fasse pas réapparaître ce qui a été supprimé ailleurs. Les versions précédentes ignorent cette clé. */
  /* settings.lastVersion (reliquat d'avant la 1.60 : chaque appareil garde le sien, app.js › applyRemoteMeta) ne part plus dans
     la méta : deux appareils aux reliquats différents se la renvoyaient sans fin. Une version précédente qui reçoit une méta
     sans cette clé garde la sienne (même code), et sa dernière version vue vit dans son stockage local depuis la 1.60. */
  const sentSettings = () => { const st = app.state.settings; if (!st || typeof st !== 'object' || st.lastVersion === undefined) return st; const c = Object.assign({}, st); delete c.lastVersion; return c; };
  /* + lin — identifiant de LIGNÉE de la méta (voir noteLin, plus bas) : il change chaque fois qu'une version ≥ 1.63 écrit
     par-dessus une méta qui n'en porte pas (version précédente, qui écrit à l'aveugle). */
  const metaJson = () => JSON.stringify({ folders: app.state.folders, settings: sentSettings(), settingsAt: +app.state.settingsAt || 0, events: app.state.events || [], todos: app.state.todos || [], todoCats: app.state.todoCats || [], deleted: app.syncTombstones(), lin });

  /* 1.63.0 : état de l'envoi. Avant, une séance ou la méta était notée « envoyée » AVANT l'écriture : un échec (séance trop
     lourde, refus…) faisait échouer tout le lot sans nouvel essai, et l'indicateur restait sur « synchronisé ». Désormais :
     noté après le succès seulement, méta écrite à part des séances, nouvel essai à délai croissant (2 s → 2 min), et un état
     « erreur — … » lu par l'indicateur d'enregistrement (app.js › setSaveStatus) et Paramètres › Compte. */
  const sendingDocs = new Map();    // id → JSON en cours d'envoi
  const sendingDels = new Set();    // séances en cours de suppression dans le compte
  let sendingMeta = null;           // méta en cours d'envoi
  const tooBig = new Map();         // id → JSON refusé : séance au-delà de la taille admise par le compte
  const bigWarned = new Set();
  const suspects = new Set();       // séances d'un lot refusé : renvoyées une par une (une seule fautive ne bloque plus les autres)
  let inFlight = 0, roundFailed = false, again = false, failN = 0, retryTm = null;
  let metaErr = '', bigErr = '', lastShown = '';
  /* 1.68.0 (quota d'écritures, partagé par tous les comptes) : une séance de cours déjà dans le compte n'y repart pas plus d'une
     fois toutes les 20 s pendant la frappe. `deferred` (id → échéance) est refaite à chaque push ; ce qui y figure est
     enregistré sur l'appareil, PAS dans le compte : ni « synchronisé », ni alixo.sync.clean n'en tiennent compte. Départ
     immédiat (push(true)) quand la page se cache ou se ferme, au retour du réseau et à la déconnexion. Dès qu'un autre
     appareil écrit la même séance, plus aucun report pendant 2 min. Tests : window.ALIXO_SYNC_WAIT (0 : pas de report). */
  const WAIT = Number.isFinite(window.ALIXO_SYNC_WAIT) && window.ALIXO_SYNC_WAIT >= 0 ? window.ALIXO_SYNC_WAIT : 20000;
  const OTHER_MS = 2 * 60000;
  const deferred = new Map();       // id → heure de l'envoi différé
  const lastSentAt = new Map();     // id → départ du dernier envoi (retiré s'il échoue : reprise sans report)
  const remoteSeen = new Map();     // id → heure de réception de la dernière version d'un autre appareil
  let deferTm = null, forceNext = false;
  let metaBigWarned = false, badMetaLogged = false;
  const META_BIG = 'erreur — trop de dossiers, de tâches ou d’événements pour votre compte (plus de 1 Mo) : les derniers changements restent sur cet appareil';
  const DOC_MAX = 1000000;          // octets : un document Firestore est limité à 1 Mio (marge pour les autres champs)
  const tooHeavy = j => j.length * 3 > DOC_MAX && new Blob([j]).size > DOC_MAX;
  const imgErr = () => (imgTries.size ? 'erreur — envoi d’une image en échec, nouvel essai automatique' : '');
  const SEND_ERR = 'erreur — envoi en échec, nouvel essai automatique';
  const OFFLINE = 'hors ligne — modifications gardées sur cet appareil, envoyées au retour de la connexion';
  const isOffline = err => (typeof navigator !== 'undefined' && navigator.onLine === false) || !!(err && (err.code === 'unavailable' || /offline|hors ligne/i.test(String(err.message || ''))));
  const SOON = 'envoi à votre compte dans quelques secondes';
  const status = () => {
    const e = metaErr || (suspects.size ? SEND_ERR : '') || bigErr || imgErr(); if (e) return e;
    if (statusTxt !== 'synchronisé' || !(deferred.size || sendingDocs.size || sendingMeta !== null)) return statusTxt;
    return navigator.onLine === false ? OFFLINE : SOON;   // en cours ou différé : pas encore dans le compte
  };
  const showStatus = () => { const s = status(); if (s === lastShown) return; lastShown = s; try { if (app.refreshSaveStatus) app.refreshSaveStatus(); } catch { /* indicateur absent */ } };

  /* mémoire de l'appareil, par compte (clés hors du stockage principal) */
  const lsGet = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch { return def; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; /* stockage plein ou indisponible */ } };
  const SFX = A.storageSuffix ? A.storageSuffix() : '';
  /* éléments de la méta déjà vus dans le compte (kind → id → updatedAt de la version vue) : un élément présent ici, absent
     du compte, n'est gardé que s'il n'y a jamais été vu ou s'il a été modifié ici depuis — sinon il a été supprimé ailleurs
     (par une version sans pierres tombales). Absent (première exécution de la 1.63) : tout est gardé, comme avant. */
  const SEEN_LS = 'alixo.sync.seen' + SFX, SEEN_KINDS = ['folders', 'events', 'todos', 'todoCats'];
  let seen = (() => { const s = lsGet(SEEN_LS, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : null; })();
  const UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype'];
  function noteSeen(meta) {
    const s = {};
    for (const k of SEEN_KINDS) {
      if (!Array.isArray(meta[k])) { s[k] = (seen && seen[k]) || {}; continue; }
      s[k] = {};
      for (const x of meta[k]) if (x && typeof x.id === 'string' && x.id && x.id.length <= 80 && !UNSAFE_KEYS.includes(x.id)) s[k][x.id] = +x.updatedAt || 0;
    }
    seen = s; lsSet(SEEN_LS, s);
  }
  /* lignée de la méta. « Déjà vu puis absent = supprimé ailleurs » (seen) suppose que toutes les écritures depuis la dernière
     méta vue ici ont été faites par des versions ≥ 1.63, qui fusionnent avant d'écrire. Or une version précédente écrit à
     l'aveugle une méta périmée ; un appareil en 1.63 qui démarre ensuite la fusionne et la réécrit AVEC « deleted » : pour un
     troisième appareil, elle avait l'air sûre, et ce qu'il avait créé entre-temps (tâche, événement, dossier vide, catégorie)
     était retiré partout. D'où `lin` : une 1.63 qui écrit par-dessus une méta sans « deleted » ou sans `lin` en tire un neuf,
     au hasard ; sinon elle reprend celui de la méta du compte. Chaque appareil mémorise le dernier `lin` reçu (ou écrit) : une
     méta d'une autre lignée ne permet de conclure à aucune suppression — ce qui en est absent est gardé et renvoyé. */
  const LIN_LS = 'alixo.sync.lin' + SFX, LIN_RE = /^[\w-]{1,64}$/;
  const validLin = v => (typeof v === 'string' && LIN_RE.test(v) ? v : '');
  const newLin = () => { try { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); } catch { return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); } };
  const isModern = meta => !!meta && typeof meta === 'object' && !Array.isArray(meta) && meta.deleted !== undefined && meta.deleted !== null && typeof meta.deleted === 'object';   // écrite par une version ≥ 1.63
  const metaLin = meta => (isModern(meta) ? validLin(meta.lin) : '');
  let knownLin = validLin(lsGet(LIN_LS, ''));   // lignée de la dernière méta du compte vue par cet appareil ('' : aucune)
  let lin = newLin();                           // lignée de la prochaine méta écrite d'ici (celle de la méta du compte, si elle en a une)
  const sameLineage = meta => { const l = metaLin(meta); return !!l && l === knownLin; };
  /* à appeler chaque fois que la méta du compte change pour nous (reçue, relue, ou écrite par nous) — APRÈS sameLineage */
  function noteLin(meta) {
    const l = metaLin(meta);
    lin = l || newLin();
    if (l !== knownLin) { knownLin = l; lsSet(LIN_LS, l); }
  }

  /* 1.63.0 : une séance modifiée ici et jamais vue par les autres appareils n'est pas effacée en silence parce qu'elle a été
     supprimée ailleurs entre-temps. Deux repères gardés sur l'appareil, par compte :
     - cleanAt : dernière heure (horloge de CET appareil, comparée à ses propres updatedAt) à laquelle toutes les séances étaient
       confirmées dans le compte ; une séance modifiée ici après cette heure n'a peut-être jamais été envoyée ;
     - late : séances dont l'envoi a été confirmé avec retard (hors ligne : l'écriture attendait dans la file de Firestore) —
       id → [updatedAt de la version, heure de la confirmation] ; une suppression faite ailleurs AVANT cette confirmation l'a été
       sans avoir vu la modification.
     Dans ces deux cas la séance est gardée, redatée et renvoyée, avec un message (branche « kept » de l'écoute et démarrage). */
  const CLEAN_LS = 'alixo.sync.clean' + SFX, LATE_LS = 'alixo.sync.late' + SFX;
  let cleanAt = +lsGet(CLEAN_LS, 0) || 0;
  const noteClean = t => { if (t > cleanAt) { cleanAt = t; lsSet(CLEAN_LS, t); } };
  let late = (() => { const l = lsGet(LATE_LS, null), out = {}; if (l && typeof l === 'object' && !Array.isArray(l)) for (const id of Object.keys(l).slice(0, 2000)) { const v = l[id]; if (!UNSAFE_KEYS.includes(id) && Array.isArray(v) && +v[0] > 0 && +v[1] > 0) out[id] = [+v[0], +v[1]]; } return out; })();
  const unsent = d => cleanAt > 0 && (+d.updatedAt || 0) > cleanAt && (+d.updatedAt || 0) <= Date.now();
  const sentLate = d => { const l = Object.prototype.hasOwnProperty.call(late, d.id) ? late[d.id] : null; const tomb = app.state.deleted && app.state.deleted.docs ? +app.state.deleted.docs[d.id] || 0 : 0; return !!l && l[0] === (+d.updatedAt || 0) && tomb > 0 && tomb < l[1]; };
  /* 1.68.0 : versions pas encore confirmées par le compte (envoi différé, ou parti à la fermeture) : id → updatedAt. Écrit au
     report, effacé à la confirmation. Au démarrage, une séance ainsi notée et remplacée par une version plus récente d'un
     autre appareil n'est pas perdue : elle est gardée en copie (la base commune n'est plus connue, on ne peut pas fusionner). */
  const WAIT_LS = 'alixo.sync.wait' + SFX;
  const waiting = (() => { const w = lsGet(WAIT_LS, null), out = {}; if (w && typeof w === 'object' && !Array.isArray(w)) for (const id of Object.keys(w).slice(0, 2000)) if (!UNSAFE_KEYS.includes(id) && +w[id] > 0) out[id] = +w[id]; return out; })();
  const waitOf = id => (Object.prototype.hasOwnProperty.call(waiting, id) ? waiting[id] : 0);
  const noteWait = (id, at) => { if (UNSAFE_KEYS.includes(id) || !(at > 0)) return false; if (waitOf(id) === at) return true; waiting[id] = at; if (lsSet(WAIT_LS, waiting)) return true; delete waiting[id]; return false; };
  const clearWait = (id, at) => { if (waitOf(id) && waitOf(id) <= at) { delete waiting[id]; lsSet(WAIT_LS, waiting); } };
  /* 1.68.0 : LIGNÉE des versions d'une séance. users/{uid}/docs/{id} porte, à côté de `data`, `ver` (identifiant de cette
     version : 6 caractères au hasard propres à cette page ouverte + 8 d'heure, toujours croissants) et `anc` (versions dont elle
     tient compte : les 12 dernières, et la dernière de chaque page au-delà, 40 au plus). Les versions d'une même page se
     suivent : citer l'une, c'est tenir compte de toutes ses précédentes. Une écriture n'est tenue pour une suite de la nôtre
     que si elle la cite ainsi : une date ne le prouve pas (écriture en file rejouée au retour du réseau). Une version d'Alixo
     antérieure écrit sans ces champs : lignée inconnue. Le serveur MCP les laisse en place et n'écrit que si la séance n'a pas
     bougé depuis sa lecture : même `ver`, autre contenu = suite de cette version.
     Sur l'appareil : `lineage` (id → { ver, anc, own, sum }), pour la version tenue pour base (lastPushedDocs) — own : écrite
     d'ici ; sum : empreinte du texte du compte ; et, d'un lancement à l'autre, id → [ver, own, ver du dernier envoi parti, date
     de la séance envoyée, sum, sum du dernier envoi parti]. */
  const VER_RE = /^[A-Za-z0-9]{6,24}$/, ANC_NEAR = 12, ANC_MAX = 40, TAG = 6;
  const rand = n => { const c = 'abcdefghijklmnopqrstuvwxyz0123456789'; let out = ''; try { const a = new Uint8Array(n); crypto.getRandomValues(a); for (const x of a) out += c[x % 36]; } catch { while (out.length < n) out += c[Math.floor(Math.random() * 36)]; } return out; };
  const hashOf = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i); h1 = Math.imul(h1 ^ x, 2654435761); h2 = Math.imul(h2 ^ x, 1597334677); } return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s.length.toString(36); };
  const VERS_LS = 'alixo.sync.vers' + SFX;
  const pageTag = rand(TAG);        // propre à cette page ouverte, jamais gardé : deux onglets du même navigateur ne se suivent pas
  let verTime = 0;
  const newVer = () => { verTime = Math.max(Date.now(), verTime + 1); return pageTag + verTime.toString(36).padStart(8, '0'); };
  const okVer = v => (typeof v === 'string' && VER_RE.test(v) ? v : '');
  function joinAnc(...lists) {
    const all = [...new Set(lists.flat().filter(okVer))], out = all.slice(0, ANC_NEAR), last = new Map();
    for (const v of all) { const t = v.slice(0, TAG); if (!last.has(t) || v > last.get(t)) last.set(t, v); }
    for (const v of last.values()) if (out.length < ANC_MAX && !out.includes(v)) out.push(v);
    return out;
  }
  const readVer = raw => { const ver = okVer(raw && raw.ver); return { ver, anc: ver && Array.isArray(raw.anc) ? joinAnc(raw.anc.slice(0, 64)) : [], sum: raw && typeof raw.data === 'string' ? hashOf(raw.data) : '' }; };
  /* la version `line` tient-elle compte de `ver` ? */
  const descends = (line, ver) => !!ver && [line.ver, ...line.anc].some(v => v === ver || (!!v && v.length === ver.length && v.slice(0, TAG) === ver.slice(0, TAG) && v > ver));
  const NO_LIN = { ver: '', anc: [], own: false, sum: '' };
  const versDisk = (() => { const v = lsGet(VERS_LS, null), out = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const id of Object.keys(v).slice(0, 5000)) { const e = v[id]; if (!UNSAFE_KEYS.includes(id) && Array.isArray(e)) out[id] = [okVer(e[0]), e[1] ? 1 : 0, okVer(e[2]), +e[3] || 0, String(e[4] || '').slice(0, 40), String(e[5] || '').slice(0, 40)]; } return out; })();
  const diskOf = id => (Object.prototype.hasOwnProperty.call(versDisk, id) ? versDisk[id] : null);
  const lineage = new Map();
  for (const id of Object.keys(versDisk)) if (versDisk[id][0]) lineage.set(id, { ver: versDisk[id][0], anc: [], own: !!versDisk[id][1], sum: versDisk[id][4] });
  const linOf = id => lineage.get(id) || NO_LIN;
  const lineToSave = new Set();     // lignées à écrire une fois la séance elle-même enregistrée (onLocalSave)
  function saveLines(ids) {
    let ch = false;
    for (const id of ids) {
      if (UNSAFE_KEYS.includes(id)) continue;
      const l = lineage.get(id), e = diskOf(id);
      if (!l) { if (e) { delete versDisk[id]; ch = true; } continue; }
      if (!e || e[0] !== l.ver || !!e[1] !== l.own || e[2] || e[4] !== l.sum) { const busy = !!e && sendingDocs.has(id); versDisk[id] = [l.ver, l.own ? 1 : 0, busy ? e[2] : '', busy ? e[3] : 0, l.sum || '', busy ? e[5] : '']; ch = true; }
    }
    if (ch) lsSet(VERS_LS, versDisk);
  }
  /* `raw` (reçu du compte) devient la base ; notre lignée est ajoutée à la sienne : ce que nous tenions y est, ou en copie */
  function adoptLine(id, line, own) { const h = linOf(id); lineage.set(id, { ver: line.ver, anc: joinAnc(line.anc, [h.ver], h.anc).filter(v => v !== line.ver), own: !!own, sum: line.sum }); lineToSave.add(id); }
  const seenRaw = new Map();        // id → dernier texte reçu et traité (redonné par l'écoute : pas une nouvelle version)
  /* note levée seulement une fois l'état écrit sur l'appareil (onLocalSave) : fermé entre les deux, le démarrage la retrouve */
  const settledWaits = new Set();
  /* séance gardée malgré sa pierre tombale : redatée, et la pierre tombale est ramenée juste AVANT elle au lieu d'être
     seulement levée. Levée, une pierre tombale du compte datée du futur (horloge en avance, donnée forgée) était reposée à
     « maintenant » par la fusion suivante de la méta (app.js › mergeTombstones : aucune date retenue ici → nouvelle date),
     donc sur la séance : « gardée » à l'écran, elle était ensuite supprimée partout. À appeler APRÈS la fusion de la méta. */
  function keepDoc(d) {
    app.untomb('docs', d.id);
    d.updatedAt = app.laterThan(d.updatedAt);
    const del = app.state.deleted;
    if (del && del.docs && typeof del.docs === 'object' && !UNSAFE_KEYS.includes(d.id)) del.docs[d.id] = d.updatedAt - 1;
  }
  const keptMsg = kept =>(kept.length > 1 ? `${kept.length} séances supprimées sur un autre appareil ont été gardées : vous les aviez modifiées ici entre-temps` : `« ${kept[0].titre || 'Sans titre'} » a été supprimée sur un autre appareil, mais vous l’aviez modifiée ici entre-temps : elle est gardée`);

  /* ---------------- images (users/{uid}/imgs/{id}) ---------------- */
  /* 1.63.0 : envoi fiable. Avant, un envoi en échec était seulement journalisé, et la file d'attente d'avant le démarrage
     ne vivait qu'en mémoire : une bannière posée hors ligne, ou juste avant de fermer, n'arrivait jamais dans le compte. La
     liste des images dont l'envoi n'est pas confirmé est gardée sur l'appareil ; elles sont renvoyées au démarrage et après
     un échec (délai croissant, six essais par session). */
  const IMGS_LS = 'alixo.sync.imgs' + SFX;
  let waitingImgs = lsGet(IMGS_LS, []); if (!Array.isArray(waitingImgs)) waitingImgs = [];
  waitingImgs = waitingImgs.filter(x => typeof x === 'string' && x);
  const imgTries = new Map(), sendingImgs = new Set();
  let imgTm = null;
  const dropWaiting = id => { imgTries.delete(id); const i = waitingImgs.indexOf(id); if (i >= 0) { waitingImgs.splice(i, 1); lsSet(IMGS_LS, waitingImgs); } };
  async function sendImage(id, data) {
    if (sendingImgs.has(id)) return;
    sendingImgs.add(id);
    try {
      if (!data && typeof AlixoImages !== 'undefined') data = await AlixoImages.get(id);
      if (!data) { dropWaiting(id); return; }   // plus sur l'appareil : rien à envoyer
      if (typeof data !== 'string' || data.length > 1040000) { console.warn('Sync (image) : image trop lourde pour le compte (plus de 1 Mo), gardée sur cet appareil seulement —', id); dropWaiting(id); return; }   // ne partira jamais : pas de nouvel essai sans fin
      await imgsRef.doc(id).set({ ts: Date.now(), data });
      dropWaiting(id);
    } catch (err) {
      console.error('Sync (image) :', err);
      const n = (imgTries.get(id) || 0) + 1; imgTries.set(id, n);
      if (n < 6) { clearTimeout(imgTm); imgTm = setTimeout(sendWaitingImages, Math.min(120, 2 ** n) * 1000); }   // au-delà : au prochain démarrage
    } finally { sendingImgs.delete(id); showStatus(); }
  }
  function sendWaitingImages() { for (const id of waitingImgs.slice()) if ((imgTries.get(id) || 0) < 6) sendImage(id); }
  async function pushImage(id, data) {
    if (!id) return;
    if (!waitingImgs.includes(id)) { waitingImgs.push(id); lsSet(IMGS_LS, waitingImgs); }
    if (started) await sendImage(id, data);   // avant le démarrage : envoyée par sendWaitingImages
  }
  /* 1.55 : suppression d'une image du compte (ancienne bannière de dossier). 1.63.0 : différée et gardée sur l'appareil —
     l'image n'est effacée (du compte, puis de l'appareil) qu'une fois dans le compte la méta qui ne la référence plus ; avant,
     elle l'était tout de suite : si la modification du dossier se perdait, le dossier pointait vers une image disparue. */
  const DELS_LS = 'alixo.sync.dels' + SFX;
  /* (sécurité) seules les images tenues par la méta — bannières « ban_… », fonds d'écran « wall_… » — peuvent être effacées par
     cette liste, relue du stockage de l'appareil : jamais une image de cours. Chaque entrée est datée : l'image n'est effacée du
     COMPTE qu'après 30 jours (un autre appareil, à copie ancienne, peut encore faire gagner un dossier qui la référence) ; sur
     l'appareil, elle l'est dès que plus aucun dossier ni fond d'écran d'ici ne l'utilise et que la méta est partie. */
  const DEL_ID = /^(ban|wall)_[A-Za-z0-9_-]{1,60}$/, DEL_GRACE = 30 * 86400000;
  let waitingDels = (() => {
    const raw = lsGet(DELS_LS, []), out = [], now = Date.now();
    for (const x of Array.isArray(raw) ? raw.slice(-500) : []) {
      const e = typeof x === 'string' ? { id: x, at: now } : x;
      if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !DEL_ID.test(e.id) || out.some(o => o.id === e.id)) continue;
      out.push({ id: e.id, at: +e.at > 0 ? Math.min(+e.at, now) : now, local: e.local ? 1 : 0 });
    }
    if (JSON.stringify(out) !== JSON.stringify(raw)) lsSet(DELS_LS, out);
    return out;
  })();
  let delBusy = false;
  const dropDel = id => { const i = waitingDels.findIndex(e => e.id === id); if (i >= 0) { waitingDels.splice(i, 1); lsSet(DELS_LS, waitingDels); } };
  function deleteImage(id) {
    if (typeof id !== 'string' || !DEL_ID.test(id)) return;
    if (!waitingDels.some(e => e.id === id)) { waitingDels.push({ id, at: Date.now(), local: 0 }); lsSet(DELS_LS, waitingDels); }
    flushImageDels();
  }
  async function flushImageDels() {
    if (!started || delBusy || !waitingDels.length || typeof AlixoImages === 'undefined') return;
    if (sendingMeta !== null || metaJson() !== lastPushedMeta) return;   // la méta à jour n'est pas encore dans le compte
    delBusy = true;
    try {
      for (const e of waitingDels.slice()) {
        if (!DEL_ID.test(e.id)) { dropDel(e.id); continue; }
        if (AlixoImages.metaUses(e.id)) { dropDel(e.id); continue; }   // de nouveau utilisée (annulation, autre appareil) : gardée
        if (!e.local) { e.local = 1; lsSet(DELS_LS, waitingDels); dropWaiting(e.id); AlixoImages.removeLocal(e.id); }
        if (Date.now() - e.at < DEL_GRACE) continue;
        try { await imgsRef.doc(e.id).delete(); dropDel(e.id); }
        catch (err) { console.error('Sync (image) :', err); }
      }
    } finally { delBusy = false; }
  }
  /* 1.63.0 : réparation — une bannière ou un fond d'écran référencé ici, présent sur l'appareil mais absent du compte (effacé par
     un autre appareil qui ne le voyait plus utilisé, puis de nouveau référencé par un dossier plus récent) y est renvoyé. Appelée
     après chaque fusion de méta : `force` = images référencées ici et PAS par la méta reçue (notre version a gagné : renvoi sans
     vérifier) ; les autres sont vérifiées une fois par session (une lecture du compte par image). */
  const checkedImgs = new Set();
  let repairBusy = false, repairAgain = null;
  async function repairImages(force) {
    if (!started || typeof AlixoImages === 'undefined' || !AlixoImages.metaRefs || !AlixoImages.getLocal) return;
    if (repairBusy) { repairAgain = new Set([...(repairAgain || []), ...(force || [])]); return; }
    repairBusy = true;
    try {
      for (const id of AlixoImages.metaRefs()) {
        if (!DEL_ID.test(id) || waitingImgs.includes(id)) continue;
        const forced = !!(force && force.has(id));
        if (!forced && checkedImgs.has(id)) continue;
        checkedImgs.add(id);
        try {
          const data = await AlixoImages.getLocal(id); if (!data) continue;
          if (!forced) { const snap = await imgsRef.doc(id).get(); if (snap.exists) continue; }
          pushImage(id, data);
        } catch { checkedImgs.delete(id); /* hors ligne : au prochain passage */ }
      }
    } finally { repairBusy = false; if (repairAgain) { const f = repairAgain; repairAgain = null; repairImages(f); } }
  }
  const metaImgRefs = meta => { const out = new Set(); try { for (const f of Array.isArray(meta.folders) ? meta.folders : []) if (f && f.banner && typeof f.banner.iid === 'string') out.add(f.banner.iid); const w = meta.settings && meta.settings.wall; if (w && typeof w.iid === 'string') out.add(w.iid); } catch { /* */ } return out; };
  /* 1.54 : seule une data URL image/* en base64 est acceptée (défense contre une donnée corrompue ou hostile dans le nuage) */
  const isImageDataUrl = v => typeof v === 'string' && v.length < 40 * 1024 * 1024 && /^data:image\/(png|jpe?g|gif|webp|bmp|avif);base64,[A-Za-z0-9+/=]+$/.test(v);
  async function fetchImage(id) {
    try { const snap = await imgsRef.doc(id).get(); const raw = snap.exists ? snap.data() : null; return raw && isImageDataUrl(raw.data) ? raw.data : null; }
    catch (err) { console.error('Sync (image) :', err); return null; }
  }

  /* ---------------- envoi (débouncé après chaque save local) ---------------- */
  function schedulePush() {
    clearTimeout(pushTm);
    pushTm = setTimeout(push, 1200);
  }
  function onLocalSave() {
    for (const id of settledWaits) clearWait(id, Infinity);
    settledWaits.clear();
    saveLines(lineToSave); lineToSave.clear();
    schedulePush();
  }
  /* heure à laquelle envoyer cette séance, ou 0 : tout de suite */
  function deferUntil(d, force, now) {
    if (app.saveFailed && app.saveFailed()) return 0;   // rien n'est gardé sur l'appareil : le compte est la seule copie
    if (force || !WAIT || WHOLE_KINDS.includes(d.kind) || suspects.has(d.id)) return 0;
    if (!cloudIds.has(d.id) || !lastPushedDocs.has(d.id)) return 0;
    if (now - (remoteSeen.get(d.id) || 0) < OTHER_MS) return 0;
    const due = (lastSentAt.get(d.id) || 0) + WAIT;
    return now < due ? due : 0;
  }

  /* fin d'une écriture. Échec : nouvel essai après 2, 4, 8… s (2 min au plus), programmé sans attendre les autres écritures
     (hors ligne, celles des séances restent en attente dans Firestore). Succès : nouvel envoi si l'état a changé entre-temps. */
  function settle(ok) {
    inFlight = Math.max(0, inFlight - 1);
    if (!ok && !retryTm) { failN++; retryTm = setTimeout(push, Math.min(120, 2 ** Math.min(failN, 7)) * 1000); }
    if (ok) { if (!metaErr && !suspects.size) failN = 0; if (again) { if (forceNext) push(true); else schedulePush(); } }
    showStatus();
  }
  /* méta reçue du compte (écoute en direct, ou relue par la transaction d'envoi) : fusion élément par élément (app.js ›
     applyRemoteMeta) — une modification faite ici et pas encore envoyée n'est pas écrasée ; elle repart au prochain envoi,
     puisque l'état diffère alors de la méta reçue */
  /* la méta reçue équivaut-elle à la nôtre ? À l'identique, ou à cela près : pas de « deleted » (écrite par une version
     précédente — on ne la réécrit pas pour y remettre les pierres tombales : l'appareil en 1.62 la renverrait sans elles, et ainsi
     de suite sans fin ; elles repartent avec la prochaine modification, et à chaque démarrage), un settings.lastVersion propre à
     l'autre appareil, des pierres tombales que nous n'émettons plus (plus de 90 jours pour notre horloge) ou datées du futur.
     Lignée (`lin`) : une méta qui n'en porte pas de valable (version précédente) n'est pas réécrite pour cela seul — même
     raison que pour « deleted » ; la nôtre partira avec la prochaine modification. Appelée après noteLin(meta). */
  function sameAsMine(meta) {
    try {
      const mine = JSON.parse(metaJson()), theirs = JSON.parse(JSON.stringify(meta));
      if (!metaLin(meta)) { delete mine.lin; delete theirs.lin; }
      if (theirs.deleted === undefined) delete mine.deleted; else theirs.deleted = app.tombsAsMine(theirs.deleted);
      if (theirs.settings && typeof theirs.settings === 'object') delete theirs.settings.lastVersion;
      return JSON.stringify(mine) === JSON.stringify(theirs);
    } catch { return false; }
  }
  /* → false si la méta du compte est illisible (pas un objet JSON) : elle est notée comme « vue » pour que l'envoi suivant la
     REMPLACE par la nôtre — avant, rien n'était noté : la transaction la relisait sans fin, n'écrivait jamais, et l'indicateur
     restait sur « synchronisé » */
  function receiveMeta(rawJson) {
    let meta = null; try { meta = JSON.parse(rawJson); } catch { meta = null; }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
      if (!badMetaLogged) { badMetaLogged = true; console.warn('Sync (méta) : méta du compte illisible — elle sera remplacée par celle de cet appareil'); }
      cloudMeta = rawJson; lastPushedMeta = rawJson; noteLin(null);
      return false;
    }
    /* l'absence d'un élément « déjà vu » ne vaut suppression que si cette méta porte « deleted » (écrite par une version ≥ 1.63,
       qui fusionne avant d'écrire). Une version précédente écrit à l'aveugle — et, hors ligne, sa méta périmée part en file :
       à son retour, les tâches, événements et dossiers créés entre-temps en étaient absents et auraient été retirés ici.
       Contrepartie admise : une suppression faite depuis une version précédente peut revenir.
       … et seulement si elle est de la lignée de la dernière méta vue ici (sameLineage) : sinon une version précédente a écrit
       entre-temps, et une 1.63 a réécrit sa méta périmée avec « deleted ». */
    app.applyRemoteMeta(Array.isArray(meta.folders) ? meta.folders : null, meta.settings && typeof meta.settings === 'object' && !Array.isArray(meta.settings) ? meta.settings : null, Array.isArray(meta.events) ? meta.events : undefined, { todos: meta.todos, todoCats: meta.todoCats, settingsAt: +meta.settingsAt || 0, deleted: meta.deleted, seen: sameLineage(meta) ? seen : null });
    noteSeen(meta);
    noteLin(meta);
    cloudMeta = rawJson;
    lastPushedMeta = sameAsMine(meta) ? metaJson() : rawJson;
    afterMetaMerge(meta);
    return true;
  }
  /* images de bannière / de fond référencées ici et pas par la méta reçue → renvoyées au compte (repairImages) */
  function afterMetaMerge(meta) {
    try {
      if (typeof AlixoImages === 'undefined' || !AlixoImages.metaRefs) return;
      const theirs = metaImgRefs(meta);
      repairImages(new Set(AlixoImages.metaRefs().filter(id => !theirs.has(id))));
    } catch (err) { console.error('Sync (images) :', err); }
  }
  /* 1.63.0 : la méta est écrite dans une TRANSACTION qui relit d'abord le compte. Si un autre appareil l'a modifiée sans que
     nous l'ayons vu (écritures croisées, retour de connexion), rien n'est écrit : sa version est fusionnée avec la nôtre, puis
     l'envoi repart. Avant, l'écriture était aveugle — et, hors ligne, mise en file par Firestore : au retour du réseau, une
     méta périmée remplaçait celle du compte, des dossiers créés ailleurs disparaissaient et leurs séances devenaient
     introuvables. Une transaction échoue hors ligne : plus rien de périmé n'est mis en file ; l'envoi est repris au retour
     de la connexion (état « hors ligne — … », pas « erreur »). */
  function sendMeta(mj) {
    /* `base` : la méta du compte sur laquelle `mj` a été calculée — figée ICI. Avant, la transaction comparait à une variable
       que l'écoute pouvait modifier entre-temps : une méta arrivée pendant la transaction passait pour « déjà fusionnée » et
       était écrasée par `mj`, qui n'en contenait rien. */
    const base = cloudMeta;
    sendingMeta = mj; inFlight++;
    Promise.resolve().then(() => db.runTransaction(async tx => {
      const snap = await tx.get(userRef);
      const raw = snap.exists ? snap.data() : null;
      const cur = raw && typeof raw.meta === 'string' ? raw.meta : '';
      if (cur && cur !== base && cur !== mj) return cur;
      tx.set(userRef, { updatedAt: Date.now(), meta: mj, schema: 1 }, { merge: true });
      return '';
    })).then(stale => {
      sendingMeta = null; metaErr = '';
      /* (une fusion qui lève ne laisse plus l'envoi « en cours » pour toujours : nouvel essai à délai croissant) */
      let done = true;
      try {
        if (stale) { again = true; receiveMeta(stale); }
        else { lastPushedMeta = mj; cloudMeta = mj; try { const m = JSON.parse(mj); noteSeen(m); noteLin(m); } catch { /* */ } }
      } catch (err) { done = false; metaErr = SEND_ERR; console.error('Sync (méta) :', err); }
      finally { settle(done); }
      if (!stale) flushImageDels();
    }, err => {
      sendingMeta = null;
      const off = isOffline(err);
      metaErr = off ? OFFLINE : SEND_ERR;
      if (!off) console.error('Sync (envoi de la méta) :', err);
      settle(false);
    });
  }
  /* un lot de séances (écritures et suppressions) : noté « envoyé » une fois l'écriture confirmée seulement */
  function sendDocs(group, t0) {
    t0 = t0 || Date.now();
    const batch = db.batch();
    for (const o of group) {
      if (o.del) { batch.delete(docsRef.doc(o.id)); sendingDels.add(o.id); }
      else {
        const h = linOf(o.id);
        o.ver = newVer(); o.sum = hashOf(o.json); o.anc = joinAnc([h.ver], h.anc);
        if (!UNSAFE_KEYS.includes(o.id)) versDisk[o.id] = [h.ver, h.own ? 1 : 0, o.ver, +o.at || 0, h.sum || '', o.sum];
        batch.set(docsRef.doc(o.id), { updatedAt: o.at, data: o.json, ver: o.ver, anc: o.anc }); sendingDocs.set(o.id, o.json); lastSentAt.set(o.id, Date.now()); }
    }
    lsSet(VERS_LS, versDisk);   // l'envoi peut aboutir sans que la réponse nous parvienne (fermeture)
    inFlight++;
    Promise.resolve().then(() => batch.commit()).then(() => {
      for (const o of group) {
        suspects.delete(o.id);
        if (o.del) { sendingDels.delete(o.id); lastPushedDocs.delete(o.id); cloudIds.delete(o.id); cloudAt.delete(o.id); lastSentAt.delete(o.id); lineage.delete(o.id); seenRaw.delete(o.id); clearWait(o.id, Infinity); }
        else { sendingDocs.delete(o.id); lastPushedDocs.set(o.id, o.json); cloudIds.add(o.id); clearWait(o.id, +o.at || 0); const h = linOf(o.id); lineage.set(o.id, { ver: o.ver, anc: joinAnc([h.ver], o.anc, h.anc), own: true, sum: o.sum }); }
      }
      saveLines(group.map(o => o.id));
      /* confirmation tardive (plus de 5 s : l'écriture attendait, hors ligne) → notée ; sinon l'ancienne note est levée */
      const now = Date.now(); let lateChanged = false;
      for (const o of group) {
        if (UNSAFE_KEYS.includes(o.id)) continue;
        if (!o.del && now - t0 > 5000) { late[o.id] = [+o.at || 0, now]; lateChanged = true; }
        else if (Object.prototype.hasOwnProperty.call(late, o.id)) { delete late[o.id]; lateChanged = true; }
      }
      if (lateChanged) lsSet(LATE_LS, late);
      if (!again && !sendingDocs.size && !suspects.size && !tooBig.size && !deferred.size) noteClean(t0);   // tout ce qui datait d'avant t0 est dans le compte
      settle(true);
    }, err => {
      console.error('Sync (envoi) :', err);
      for (const o of group) { suspects.add(o.id); lastSentAt.delete(o.id); if (o.del) sendingDels.delete(o.id); else sendingDocs.delete(o.id); }
      settle(false);
    });
  }
  /* force === true : rien n'est différé (fermeture, page cachée, retour du réseau, déconnexion) */
  function push(force) {
    if (!started) return;
    force = force === true || forceNext; forceNext = false;
    clearTimeout(retryTm); retryTm = null;
    clearTimeout(deferTm); deferTm = null;
    deferred.clear();
    again = false;
    const t0 = Date.now();
    try {
      /* la méta d'abord, dans sa propre écriture : une séance refusée ne la retient plus */
      const mj = metaJson();
      if (mj === lastPushedMeta) { metaErr = ''; flushImageDels(); }
      else if (tooHeavy(mj)) {
        /* un document du compte est limité à 1 Mio : au-delà l'écriture échouerait à chaque essai, sans explication */
        metaErr = META_BIG;
        if (!metaBigWarned) { metaBigWarned = true; console.error('Sync (méta) : méta de plus de 1 Mo, non envoyée'); if (app.toast) app.toast('Votre bibliothèque compte trop de dossiers, de tâches ou d’événements pour être envoyée à votre compte (plus de 1 Mo). Les derniers changements restent enregistrés sur cet appareil ; supprimez d’anciennes tâches terminées ou d’anciens événements.', { duration: 12000 }); }
      }
      else if (sendingMeta === null) sendMeta(mj);
      else if (sendingMeta !== mj) again = true;

      const ops = [];
      const seenIds = new Set();
      let redated = false;
      for (const d of app.state.docs) {
        if (app.isLocalOnly && app.isLocalOnly(d)) continue;   // 1.38 : document .alx du disque sans « Sauvegarde en ligne » : jamais dans le nuage
        seenIds.add(d.id);
        let j = docJson(d);
        if (lastPushedDocs.get(d.id) === j) continue;
        /* modifiée ici, mais datée au plus de la dernière version reçue du compte (l'appareil qui l'avait écrite a l'horloge en
           avance) : redatée juste après elle, pour que la modification soit bien « la plus récente » partout */
        const ca = cloudAt.get(d.id);
        if (ca !== undefined && (+d.updatedAt || 0) <= ca) { d.updatedAt = app.laterThan(ca); j = docJson(d); redated = true; }
        if (sendingDocs.has(d.id)) { if (sendingDocs.get(d.id) !== j) { again = true; if (force) { forceNext = true; noteWait(d.id, +d.updatedAt || 0); } } continue; }
        if (tooBig.get(d.id) === j) continue;   // déjà refusée telle quelle : renvoyée quand elle aura changé
        if (tooHeavy(j)) {
          tooBig.set(d.id, j);
          if (!bigWarned.has(d.id)) { bigWarned.add(d.id); if (app.toast) app.toast(`« ${d.titre || 'Sans titre'} » est trop volumineuse pour être envoyée à votre compte (plus de 1 Mo) : elle reste enregistrée sur cet appareil seulement. Allégez-la, ou répartissez-la sur plusieurs séances.`, { duration: 12000 }); }
          continue;
        }
        tooBig.delete(d.id);
        const due = deferUntil(d, force, t0);
        if (imeWait.has(d.id) && !force) { deferred.set(d.id, t0 + 400); continue; }   // une version reçue attend la fin d'une composition
        if (due && noteWait(d.id, +d.updatedAt || 0)) { deferred.set(d.id, due); continue; }   // (note impossible à écrire : pas de report)
        if (force) noteWait(d.id, +d.updatedAt || 0);   // la page peut disparaître avant la réponse du compte
        ops.push({ id: d.id, json: j, at: d.updatedAt || Date.now() });
      }
      for (const id of [...tooBig.keys()]) if (!seenIds.has(id) || lastPushedDocs.get(id) === tooBig.get(id)) tooBig.delete(id);
      const big = tooBig.size ? app.state.docs.find(d => tooBig.has(d.id)) : null;
      bigErr = big ? `erreur — séance « ${String(big.titre || 'Sans titre').slice(0, 60)} » trop volumineuse (plus de 1 Mo) : elle reste sur cet appareil` : '';
      /* séances absentes d'ici mais connues du compte : supprimées ici, ou supprimées hors ligne (pierre tombale) alors
         que le compte en a encore une copie */
      const gone = new Set([...lastPushedDocs.keys()].filter(id => !seenIds.has(id)));
      const tombs = (app.state.deleted && app.state.deleted.docs) || {};
      for (const id of Object.keys(tombs)) if (!seenIds.has(id) && cloudIds.has(id)) gone.add(id);
      for (const id of gone) if (!sendingDels.has(id)) ops.push({ id, del: true });

      /* lots de 200 opérations et 4 Mo au plus (limites Firestore : 500 opérations, 10 Mio) */
      let cur = [], size = 0;
      for (const o of ops) {
        const len = o.json ? o.json.length : 0;
        if (suspects.has(o.id)) { sendDocs([o], t0); continue; }
        if (cur.length && (cur.length >= 200 || size + len > 4000000)) { sendDocs(cur, t0); cur = []; size = 0; }
        cur.push(o); size += len;
      }
      if (cur.length) sendDocs(cur, t0);
      if (!ops.some(o => !o.del) && !sendingDocs.size && !suspects.size && !tooBig.size && !deferred.size) noteClean(t0);   // rien à envoyer : tout est dans le compte
      /* une séance d'un lot refusé qui n'est plus à envoyer (retirée, revenue à l'état du compte) ne retient plus l'erreur */
      const live = new Set(ops.map(o => o.id));
      for (const id of [...suspects]) if (!live.has(id) && !sendingDocs.has(id) && !sendingDels.has(id)) suspects.delete(id);
      if (!inFlight && !metaErr && !suspects.size) failN = 0;
      if (redated) app.save();   // la nouvelle date est aussi gardée sur l'appareil (le renvoi qui suit ne trouve plus rien à envoyer)
    } catch (err) { console.error('Sync (envoi) :', err); }
    if (deferred.size) deferTm = setTimeout(push, Math.max(50, Math.min(...deferred.values()) - Date.now()));   // première échéance
    showStatus();
  }
  /* tout ce qui attend part maintenant → promesse tenue une fois le compte à jour, sur un échec, ou après `ms` (3 s) */
  function flush(ms) {
    if (!started) return Promise.resolve();
    clearTimeout(pushTm);
    push(true);
    const end = Date.now() + (ms > 0 ? ms : 3000);
    return new Promise(done => { const look = () => { if ((!inFlight && !again) || retryTm || Date.now() >= end) done(); else setTimeout(look, 40); }; look(); });
  }

  /* 1.56.0 (sécurité) : une séance reçue de users/{uid}/docs (autre appareil, serveur MCP) est réassainie avant d'atteindre
     l'écran — AlixoSanitize.doc, identifiants CONSERVÉS (fusion bloc par bloc), autres champs du compte gardés (keepMeta) ;
     les champs propres à CET appareil (fichier .alx lié, fichiers du lecteur) ne sont jamais repris du nuage : ceux de la
     copie locale restent. Présentations : AlixoSlides.normalize ; tableurs, planches, quiz : tels quels, sauf leurs
     identifiants internes (1.63.0 : AlixoSanitize.innerIds). → séance sûre, ou null (ignorée). */
  const WHOLE_KINDS = ['slides', 'sheet', 'board', 'quiz'];
  const DEVICE_KEYS = ['alxFile', 'files'];
  /* 1.63.0 (sécurité) : l'identifiant — celui du document du compte, que ses règles ne contraignent pas — est contrôlé pour TOUS
     les types. Avant, il ne l'était que pour les séances de cours : un tableur, une planche, un quiz ou une présentation à
     l'identifiant forgé (« x"><img onerror=…> ») entrait dans l'état et s'exécutait dans la bibliothèque (XSS stockée). */
  const DOC_ID = /^[\w-]{1,64}$/;
  /* same (1.68.0) : Set de JSON de blocs de NOTRE copie, repris sans nouvel examen (AlixoSanitize.doc, opts.same) */
  function cleanRemote(remote, same) {
    if (!remote || typeof remote !== 'object' || Array.isArray(remote) || typeof remote.id !== 'string') return null;
    if (!DOC_ID.test(remote.id) || UNSAFE_KEYS.includes(remote.id)) return null;
    const local = app.state.docs.find(d => d.id === remote.id) || null;
    let out = remote;
    if (WHOLE_KINDS.includes(remote.kind)) {
      if (remote.kind === 'slides' && window.AlixoSlides && AlixoSlides.normalize) { try { out = AlixoSlides.normalize(remote) || remote; } catch (err) { console.error('Sync (normalisation) :', err); return null; } }
      /* 1.63.0 (sécurité) : identifiants internes d'un tableur, d'une planche, d'un quiz (feuilles, éléments, flèches, questions,
         propositions, paires, résultats) — hors format : régénérés (AlixoSanitize.innerIds) ; sans assainisseur : rien n'est repris */
      else if (remote.kind !== 'slides') {
        const AS = window.AlixoSanitize;
        if (!AS || typeof AS.innerIds !== 'function') return null;
        try { out = AS.innerIds(remote) || remote; } catch (err) { console.error('Sync (identifiants internes) :', err); return null; }
      }
    } else {
      const AS = window.AlixoSanitize;
      if (!AS || typeof AS.doc !== 'function') return null;
      try { out = AS.doc(remote, { keepIds: true, keepMeta: true, same: same || null }); } catch (err) { console.error('Sync (assainissement) :', err); return null; }
      if (out.id !== remote.id) return null;   // identifiant hors format : ignorée
    }
    for (const k of DEVICE_KEYS) { delete out[k]; if (local && local[k] !== undefined) out[k] = JSON.parse(JSON.stringify(local[k])); }
    return out;
  }

  /* ---------------- 1.68.0 : deux versions d'une même séance ----------------
     Une version reçue qui DESCEND de celle que nous tenions (lignée, plus haut) est reprise ; si nous avions des modifications
     pas encore envoyées, elle est fusionnée avec elles (js/coedit.js), quelles que soient les dates. Sinon — écriture restée
     en file sur un appareil hors ligne, ancienne version d'Alixo sans lignée — ce qui manque dans l'une des deux ne prouve
     aucune suppression : la plus récente reste en place, l'autre est gardée en copie, sauf si la première contient déjà tout
     son texte. */
  const canonOf = d => (window.AlixoCoedit ? AlixoCoedit.canon(d) : docJson(d));
  const copyOf = v => JSON.parse(JSON.stringify(v));
  /* tout le texte de `d` est-il dans `into` (blocs identiques, tous onglets) ? */
  function holdsAll(into, d) {
    if (canonOf(into) === canonOf(d)) return true;
    const C = window.AlixoCoedit;
    if (!C || WHOLE_KINDS.includes(into.kind) || WHOLE_KINDS.includes(d.kind)) return false;
    const sigs = x => C.pagesOf(x).pages.flatMap(p => p.blocks.filter(b => b && b.id).map(b => b.id + ' ' + C.sig(b)));
    const has = new Set(sigs(into));
    return sigs(d).every(s => has.has(s));
  }
  /* copie d'une version écartée, ou null si elle existe déjà ou a été supprimée. Son identifiant est tiré du contenu, sa date
     et son titre de la version : deux appareils qui gardent la même version écrivent la même copie, une seule fois */
  function copyVersion(d) {
    const c = copyOf(d);
    for (const k of DEVICE_KEYS) delete c[k];
    c.id = 'cp' + hashOf(canonOf(c));
    if (app.state.docs.some(x => x.id === c.id) || tombstoned('docs', c.id, 0)) return null;
    const at = Math.min(+d.updatedAt || Date.now(), Date.now()), t = new Date(at), p2 = n => String(n).padStart(2, '0');
    c.titre = `${String(d.titre || 'Sans titre').replace(/ \(copie du \d\d\/\d\d à \d\d:\d\d\)$/, '').slice(0, 170)} (copie du ${p2(t.getDate())}/${p2(t.getMonth() + 1)} à ${p2(t.getHours())}:${p2(t.getMinutes())})`;
    c.updatedAt = at;
    return c;
  }
  /* version reçue SANS lignée (ancienne version d'Alixo ouverte en même temps) : une seule copie de secours par séance et par
     période de 24 h. Elle est COMPLÉTÉE : les passages écartés qui ne sont ni dans la séance en place ni déjà dans la copie s'y
     ajoutent, rien n'en est retiré (sauf un passage dont la suite contient tout le texte). Copie modifiée par l'utilisateur,
     supprimée ou trop lourde : on n'y touche pas, une autre est créée. id → [copie, date, empreinte de la copie écrite] */
  const RESC_LS = 'alixo.sync.resc' + SFX, RESC_MS = 86400000;
  const rescued = (() => { const v = lsGet(RESC_LS, null), out = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const id of Object.keys(v).slice(0, 500)) { const e = v[id]; if (!UNSAFE_KEYS.includes(id) && Array.isArray(e) && typeof e[0] === 'string' && Date.now() - e[1] < RESC_MS) out[id] = [e[0], +e[1], String(e[2])]; } return out; })();
  function noteRescue(id, c, at) { if (UNSAFE_KEYS.includes(id)) return; rescued[id] = [c.id, at, hashOf(canonOf(c))]; lsSet(RESC_LS, rescued); }
  function extendCopy(prev, winner, loser) {
    const C = window.AlixoCoedit, c = copyOf(prev), blocks = x => C.pagesOf(x).pages.flatMap(p => p.blocks.filter(b => b && b.id));
    const body = b => { const o = copyOf(b); delete o.id; return C.sig(o); }, root = v => String(v).replace(/-r[a-z0-9]+$/, '');
    const have = new Set([...blocks(c), ...blocks(winner)].map(body));
    if (!Array.isArray(c.blocks)) c.blocks = [];
    for (const b of blocks(loser)) {
      if (have.has(body(b))) continue;
      const add = copyOf(b), rest = x => { const o = copyOf(x); delete o.text; return body(o); };
      add.id = root(b.id).slice(0, 38) + '-r' + hashOf(body(b)).slice(0, 22);
      const i = c.blocks.findIndex(x => root(x.id) === root(b.id).slice(0, 38) && typeof x.text === 'string' && x.text && typeof b.text === 'string' && b.text.includes(x.text) && rest(x) === rest(b));
      if (i >= 0) c.blocks[i] = add; else if (!c.blocks.some(x => x.id === add.id)) c.blocks.push(add);
      have.add(body(b));
    }
    return c;
  }
  /* garde `loser` en copie, sauf si `winner` contient tout ; copies : nouvelles copies ; copies.more : copies complétées */
  function keepVersion(id, winner, loser, line, copies) {
    if (holdsAll(winner, loser)) return;
    const e = !line.ver && Object.prototype.hasOwnProperty.call(rescued, id) ? rescued[id] : null;
    const prev = e && Date.now() - e[1] < RESC_MS ? app.state.docs.find(d => d.id === e[0]) : null;
    if (prev && window.AlixoCoedit && hashOf(canonOf(prev)) === e[2]) {
      const c = extendCopy(prev, winner, loser);
      if (canonOf(c) === canonOf(prev)) return;
      if (!tooHeavy(docJson(c))) { c.updatedAt = app.laterThan(prev.updatedAt); (copies.more = copies.more || []).push(c); noteRescue(id, c, e[1]); return; }
    }
    const c = copyVersion(loser);
    if (c) { copies.push(c); if (!line.ver) noteRescue(id, c, Date.now()); }
  }
  const bell = (title, text) => { try { if (window.AlixoNotify) AlixoNotify.push({ id: 'syncver_' + Date.now().toString(36) + rand(3), kind: 'info', title, text, silent: true }); } catch (err) { console.error(err); } };
  function announceCopies(copies) {
    const n = copies.length;
    const msg = n > 1 ? `${n} séances ont été modifiées ici et sur un autre appareil : les deux versions de chacune sont gardées, les plus anciennes sous un titre « … (copie du …) »` : `Une séance a été modifiée ici et sur un autre appareil : les deux versions sont gardées, la plus ancienne sous le titre « ${copies[0].titre} »`;
    bell('Deux versions gardées', msg);
    if (app.toastAfterModals) app.toastAfterModals(msg, { duration: 10000 }); else if (app.toast) app.toast(msg, { duration: 10000 });
  }
  /* séance affichée, avec une saisie en cours de composition (touche morte, IME) */
  const composingIn = d => { const cur = app.currentDoc ? app.currentDoc() : null; return !!cur && cur === d && !!app.isComposing && app.isComposing(); };
  const imeWait = new Map();        // id → version reçue pendant une composition (la dernière)
  let imeTm = null;
  function retryIme() {
    imeTm = null;
    const list = [...imeWait].map(([id, raw]) => ({ id, raw }));
    imeWait.clear();
    receiveDocs(list, []);
    showStatus();
  }
  /* une version reçue : la séance à appliquer telle quelle, ou null (rien à faire, ou déjà fait) ; `copies` : versions à garder */
  function receiveOne(id, raw, copies) {
    if (lastPushedDocs.get(id) === raw.data || sendingDocs.get(id) === raw.data) return null;
    const parse = () => { let r = null; try { r = JSON.parse(raw.data); } catch { r = null; } if (!r || typeof r !== 'object' || Array.isArray(r)) return null; r.id = id; return r; };   // (sécurité) « null », nombre, liste : ignorée
    const remote = parse(); if (!remote) return null;
    if (tombstoned('docs', id, remote.updatedAt || 0)) { schedulePush(); return null; }   // supprimée ici : on ne la reprend pas
    const local = app.state.docs.find(d => d.id === id), line = readVer(raw), h = linOf(id);
    /* le compte tient déjà exactement notre version */
    if (local && raw.data === docJson(local)) { lastPushedDocs.set(id, raw.data); noteCloudAt(id, remote.updatedAt); adoptLine(id, line, h.own); saveLines([id]); deferred.delete(id); clearWait(id, +local.updatedAt || 0); return null; }
    if (local && composingIn(local)) { imeWait.set(id, raw); if (!imeTm) imeTm = setTimeout(retryIme, 300); return null; }
    const known = seenRaw.get(id) === raw.data;
    if (known && !h.own) return null;   // redonnée par l'écoute, rien d'envoyé d'ici depuis
    if (local && (known || (line.ver && line.ver !== h.ver && descends(h, line.ver)))) {
      /* version dont la nôtre descend, revenue dans le compte (écriture en file rejouée) : la nôtre repart */
      lastPushedDocs.set(id, raw.data); noteCloudAt(id, remote.updatedAt); schedulePush(); return null;
    }
    remoteSeen.set(id, Date.now());
    seenRaw.set(id, raw.data);
    if (!local) return cleanRemote(remote);
    const cur = app.currentDoc ? app.currentDoc() : null;
    if (cur && cur === local) app.syncCurrentFromDom();   // les dernières frappes
    const whole = WHOLE_KINDS.includes(local.kind) || WHOLE_KINDS.includes(remote.kind);
    const child = descends(line, h.ver);
    const dirty = lastPushedDocs.has(id) ? docJson(local) !== lastPushedDocs.get(id) : waitOf(id) > 0 || unsent(local) || (+local.updatedAt || 0) > (+remote.updatedAt || 0);   // (sans base : démarrage en échec)
    let clean = null;
    if (child) {
      if (!dirty) return cleanRemote(remote);   // suite de la nôtre, rien en attente ici : reprise, quelle que soit sa date
      if (!whole) { try { if (mergeUnsent(id, local, remote, line)) return null; } catch (err) { console.error('Sync (fusion) :', err); } }
    }
    clean = cleanRemote(parse()); if (!clean) return null;   // (la fusion a pu modifier l'objet reçu)
    const localWins = (+local.updatedAt || 0) > (+clean.updatedAt || 0);
    /* suite d'un document entier (présentation, tableur…) modifié aussi ici, ou lignée inconnue : la plus récente, comme avant */
    const keepBoth = whole ? !child && !!line.ver && !!h.ver : localWins || dirty || h.own || (!child && !!line.ver && !!h.ver);   // deux lignées connues et séparées : même un texte venu d'ailleurs (serveur MCP) est gardé
    if (keepBoth) keepVersion(id, localWins ? local : clean, localWins ? clean : local, line, copies);
    if (!localWins) return clean;
    lastPushedDocs.set(id, raw.data); noteCloudAt(id, clean.updatedAt); adoptLine(id, line, true); schedulePush();
    return null;
  }
  function receiveDocs(list, removed) {
    const upserts = [], copies = [], lines = new Map();
    for (const { id, raw } of list) { try { const c = receiveOne(id, raw, copies); if (c) { upserts.push(c); lines.set(c.id, readVer(raw)); } } catch (err) { console.error('Sync (réception d’une séance) :', err); } }
    const more = copies.more || [];
    if (upserts.length || copies.length || more.length || removed.length) app.applyRemoteDocs(upserts.concat(copies, more), removed);
    for (const c of upserts) { noteReceived(c.id, c, lines.get(c.id)); noteCloudAt(c.id, c.updatedAt); }   // version assainie, notée une fois appliquée : pas de renvoi tant qu'elle n'est pas modifiée ici
    if (copies.length) announceCopies(copies);   // (une copie complétée a déjà été annoncée)
    if (copies.length || more.length) schedulePush();
  }
  /* fusion à partir de la dernière version commune (lastPushedDocs), que la version reçue doit avoir pour ancêtre. → true si
     c'est fait ; false : fusion impossible */
  function mergeUnsent(id, local, remote, line) {
    const C = window.AlixoCoedit, AS = window.AlixoSanitize, last = lastPushedDocs.get(id);
    if (!C || !AS || !AS.cleanMerged || last === undefined) return false;
    if (WHOLE_KINDS.includes(local.kind) || WHOLE_KINDS.includes(remote.kind)) return false;
    let raw = null; try { raw = JSON.parse(last); } catch { raw = null; }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || WHOLE_KINDS.includes(raw.kind)) return false;
    const cur = app.currentDoc ? app.currentDoc() : null, shown = !!cur && cur === local;
    const mine = copyOf(local), trusted = AS.blockJsonSet(mine);
    /* base et version reçue passent par le même assainissement : ce que l'autre appareil n'a pas touché y reste identique */
    const clean = cleanRemote(remote, trusted);
    const base = cleanRemote(Object.assign(copyOf(raw), { id }), trusted);
    if (!clean || !base) return false;
    /* … et un champ simple inchangé ici reste « inchangé » même si l'assainissement en modifie la forme (prof: '' retiré…) */
    const J = v => JSON.stringify(v);
    for (const k of new Set([...Object.keys(mine), ...Object.keys(raw)])) {
      if (UNSAFE_KEYS.includes(k) || ['id', 'blocks', 'pages', 'page'].includes(k) || J(mine[k]) !== J(raw[k])) continue;
      if (mine[k] === undefined) delete base[k]; else base[k] = copyOf(mine[k]);
    }
    const tab = (d, pid) => (Array.isArray(d.pages) ? d.pages : []).find(p => p && p.id === pid);
    for (const p of Array.isArray(base.pages) ? base.pages : []) { const a = tab(mine, p.id), b = tab(raw, p.id); if (a && b && a.titre === b.titre) p.titre = a.titre; }
    const caret = shown && app.caretInfo ? app.caretInfo() : null;
    const { doc: merged, report } = C.merge3Doc(base, mine, clean, { typingId: shown && app.typingBlockId ? app.typingBlockId() : null, caretId: caret && caret.id, caret: caret ? caret.off : null, caretKey: caret ? caret.key : '', keepBoth: true, preferLocal: (+mine.updatedAt || 0) > (+clean.updatedAt || 0) });
    AS.cleanMerged(merged, AS.blockJsonSet(mine, clean));
    const conflict = report.conflicts.length > 0 || report.otherConflicts > 0;
    if (shown && report.otherConflicts) bell('Deux versions gardées', `« ${merged.titre || 'Sans titre'} » : un passage d’un autre onglet a été modifié ici et sur un autre appareil. Les deux versions sont gardées, à relire.`);
    if (shown) app.applyMergedDoc(merged, report, { account: true, byName: report.pageGone ? 'un autre appareil' : '' });
    else {
      app.applyRemoteDocs([merged], []);
      if (conflict) { const msg = `« ${merged.titre || 'Sans titre'} » : un passage a été modifié ici et sur un autre appareil. Les deux versions sont gardées, à relire.`; bell('Deux versions gardées', msg); if (app.toast) app.toast(msg, { duration: 10000 }); }
    }
    noteCloudAt(id, clean.updatedAt);
    noteReceived(id, clean, line);
    const now = app.state.docs.find(d => d.id === id);
    if (now && lastPushedDocs.get(id) !== docJson(now)) { now.updatedAt = app.laterThan(Math.max(+now.updatedAt || 0, +clean.updatedAt || 0)); app.save(); schedulePush(); }
    return true;
  }
  /* version reçue (assainie) appliquée : elle devient la base. Même contenu ici, à l'onglet affiché ou à la date près : rien à
     renvoyer — sinon deux appareils ouverts sur des onglets différents se renverraient la séance sans fin */
  function noteReceived(id, clean, line) {
    adoptLine(id, line, false);
    const now = app.state.docs.find(d => d.id === id);
    if (now && now !== clean && canonOf(now) === canonOf(clean)) { if (clean.updatedAt !== undefined) now.updatedAt = clean.updatedAt; lastPushedDocs.set(id, docJson(now)); }
    else lastPushedDocs.set(id, docJson(clean));
    if (now && lastPushedDocs.get(id) === docJson(now)) { deferred.delete(id); settledWaits.add(id); }
  }

  /* ---------------- réception (temps réel) ---------------- */
  function listen() {
    docsRef.onSnapshot(snap => {
      const news = [];
      const removed = [];
      const kept = [];
      snap.docChanges().forEach(ch => { try {
        if (ch.doc.metadata.hasPendingWrites) return;         // écho de nos propres écritures
        const id = ch.doc.id;
        if (ch.type === 'removed') {
          if (sendingDels.has(id)) return;                    // 1.63.0 : notre propre suppression, en cours de confirmation
          const last = lastPushedDocs.get(id);
          if (last === undefined) return;
          lastPushedDocs.delete(id); cloudAt.delete(id); imeWait.delete(id); seenRaw.delete(id); lineage.delete(id); lineToSave.add(id);
          /* 1.63.0 : supprimée ailleurs, mais modifiée ici depuis son dernier envoi → la modification n'est pas perdue : la
             séance est gardée, redatée (plus récente que la suppression) et renvoyée au compte */
          const mine = app.state.docs.find(d => d.id === id);
          if (mine && (docJson(mine) !== last || sentLate(mine))) { kept.push(mine); return; }   // (ou envoyée avec retard, après la suppression : celui qui l'a supprimée ne l'avait pas vue)
          removed.push(id);
          return;
        }
        const raw = ch.doc.data();
        if (!raw || !raw.data) return;
        cloudIds.add(id);
        if (sendingDocs.get(id) === raw.data) return;      // 1.63.0 : notre envoi en cours de confirmation
        if (lastPushedDocs.get(id) === raw.data) {         // déjà à jour (même texte écrit ailleurs : sa lignée s'ajoute à la nôtre)
          imeWait.delete(id);
          const line = readVer(raw), h = linOf(id);
          if (line.ver && line.ver !== h.ver && !descends(h, line.ver)) { adoptLine(id, line, h.own); saveLines([id]); }
          return;
        }
        news.push({ id, raw });
      } catch (err) { console.error('Sync (réception d’une séance) :', err); } });
      receiveDocs(news, removed);
      if (kept.length) {
        for (const d of kept) { cloudIds.delete(d.id); keepDoc(d); }
        if (metaJson() !== cloudMeta) lastPushedMeta = cloudMeta;   // la méta repart : celle du compte ne doit pas garder une pierre tombale (datée du futur) posée sur une séance gardée
        if (app.toast) app.toast(keptMsg(kept), { duration: 9000 });
        app.save();
      }
      statusTxt = 'synchronisé';
      showStatus();
    }, err => { console.error('Sync (réception) :', err); statusTxt = 'erreur — voir console'; showStatus(); });

    userRef.onSnapshot(snap => {
      if (snap.metadata.hasPendingWrites) return;
      const raw = snap.data();
      if (!raw || typeof raw.meta !== 'string' || !raw.meta || raw.meta === cloudMeta || raw.meta === sendingMeta) return;
      try { if (!receiveMeta(raw.meta)) schedulePush(); }   // méta illisible : la nôtre la remplace
      catch (err) { console.error('Sync (méta) :', err); }   // fusion en échec : cloudMeta n'a pas bougé — l'envoi suivant relit cette méta et la fusionne de nouveau, rien n'est écrasé
    }, err => console.error('Sync (méta) :', err));
  }

  /* ---------------- démarrage : fusion initiale ---------------- */
  (async () => {
    try {
      // photo du nuage (cache local Firestore si hors ligne)
      const [metaSnap, docsSnap] = await Promise.all([userRef.get(), docsRef.get()]);

      const remoteDocs = [];
      docsSnap.forEach(s => {
        const raw = s.data();
        if (!raw || typeof raw.data !== 'string' || !raw.data) return;
        let d = null; try { d = JSON.parse(raw.data); } catch { d = null; }
        /* (sécurité) contenu illisible, « null », nombre ou liste : ignorée, et jamais notée « connue » — avant, « null » levait
           une exception qui interrompait le démarrage à mi-chemin, et les séances déjà notées étaient ensuite supprimées du compte */
        if (d && typeof d === 'object' && !Array.isArray(d)) remoteDocs.push({ id: s.id, json: raw.data, d, line: readVer(raw) });
      });

      /* 1.63.0 : méta lue d'abord, et ses pierres tombales fusionnées avant tout — ce qui a été supprimé sur un autre appareil
         pendant que celui-ci était fermé ne doit ni être repris du compte, ni y être renvoyé */
      const metaRaw = metaSnap.exists ? metaSnap.data() : null;
      let meta = null;
      const hasMeta = !!(metaRaw && typeof metaRaw.meta === 'string' && metaRaw.meta);
      if (hasMeta) { try { meta = JSON.parse(metaRaw.meta); } catch { meta = null; } }
      if (!meta || typeof meta !== 'object' || Array.isArray(meta)) meta = null;
      /* illisible : le premier envoi la remplace (cloudMeta la note comme vue). Lisible : cloudMeta — la base de la transaction
         d'envoi — n'est posé qu'APRÈS sa fusion (plus bas) : si la fusion lève à mi-chemin, le premier envoi trouve dans le
         compte une méta qu'il n'a « pas vue », la fusionne (receiveMeta) et repart, au lieu de l'écraser par un état non fusionné */
      if (hasMeta && !meta) cloudMeta = metaRaw.meta;
      /* (une séance présente ici malgré une pierre tombale locale — incohérence antérieure — n'est pas touchée) */
      const keepDocs = new Set(app.state.docs.filter(d => tombstoned('docs', d.id, d.updatedAt || 0)).map(d => d.id));
      if (meta) app.mergeTombstones(meta.deleted);
      /* séances d'ici supprimées ailleurs pendant que cet appareil était fermé. Jamais retirées : un document .alx du disque
         (hors compte) ; une séance modifiée ici depuis le dernier envoi complet, ou envoyée avec retard après la suppression
         (unsent / sentLate) — celle-là est gardée, redatée et renvoyée, avec un message. Les autres sont retirées, et on dit
         combien (avant : en silence). */
      /* premier démarrage en 1.63 (cleanAt === 0 : aucun envoi complet n'a encore été noté, « unsent » ne peut rien dire) : est
         gardée toute séance absente du compte ou différente de la version qu'il tient — elle a pu être modifiée ici sans
         jamais partir */
      const remoteJson = new Map(remoteDocs.map(r => [r.id, r.json]));
      const neverConfirmed = d => cleanAt === 0 && remoteJson.get(d.id) !== docJson(d);
      const removed = [], kept = [];
      for (const d of app.state.docs) {
        if (keepDocs.has(d.id) || (app.isLocalOnly && app.isLocalOnly(d)) || !tombstoned('docs', d.id, d.updatedAt || 0)) continue;
        if (unsent(d) || sentLate(d) || neverConfirmed(d)) kept.push(d); else removed.push(d.id);
      }
      /* (les séances gardées sont redatées plus bas, APRÈS la fusion de la méta — keepDoc) */

      const upserts = [], known = new Map(), copies = [];
      for (const id of Object.keys(waiting)) if (!app.state.docs.some(d => d.id === id)) clearWait(id, Infinity);
      { const gone = Object.keys(versDisk).filter(id => !app.state.docs.some(d => d.id === id)); for (const id of gone) lineage.delete(id); saveLines(gone); }   // lignées de séances qui n'existent plus ici
      const ownNow = new Set();   // séances dont la version d'ici a été écrite par cet appareil
      for (const r of remoteDocs) {
        cloudIds.add(r.id); seenRaw.set(r.id, r.json);
        if (tombstoned('docs', r.id, r.d.updatedAt || 0)) continue;   // supprimée ici : sera effacée du nuage au push
        const local = app.state.docs.find(d => d.id === r.id);
        r.d.id = r.id;
        if (!local) {
          const clean = cleanRemote(r.d);
          /* 1.63.0 : séance du compte illisible ici (assainissement en échec, format inconnu) et sans copie locale : on
             l'ignore SANS la noter « connue » — sinon le premier envoi la supprimait du compte (absente d'ici = supprimée) */
          if (clean) { upserts.push(clean); known.set(r.id, docJson(clean)); }
          continue;
        }
        const h = linOf(r.id), e = diskOf(r.id), v = r.line;
        if (r.json === docJson(local) || (app.isLocalOnly && app.isLocalOnly(local))) { known.set(r.id, r.json); if (h.own || (e && e[2] && e[2] === v.ver)) ownNow.add(r.id); clearWait(r.id, +local.updatedAt || 0); continue; }
        /* 1.68.0 : mêmes règles qu'en direct (receiveOne), mais la base commune n'est plus connue : pas de fusion.
           landed : notre dernier envoi, jamais confirmé ici, avait bien abouti — la version du compte en tient compte */
        const landed = !!e && !!e[2] && descends(v, e[2]) && (+local.updatedAt || 0) <= e[3];
        /* same : le compte tient encore le texte que nous avions (ou notre dernier envoi) — à `ver` égal, un autre contenu est un
           ajout du serveur MCP */
        const same = (!!h.ver && v.ver === h.ver && (!h.sum || h.sum === v.sum)) || (!!e && !!e[2] && v.ver === e[2] && e[5] === v.sum), child = landed || same || descends(v, h.ver);
        const dirty = !landed && waitOf(r.id) > 0 && (+local.updatedAt || 0) >= waitOf(r.id);
        const whole = WHOLE_KINDS.includes(local.kind) || WHOLE_KINDS.includes(r.d.kind);
        let localWins = (+local.updatedAt || 0) >= (+r.d.updatedAt || 0);
        if (localWins && !whole && (landed || (child && !same && !dirty && cleanAt > 0 && !unsent(local)))) localWins = false;   // suite de la nôtre, rien en attente ici
        const clean = cleanRemote(r.d);
        if (!clean) { known.set(r.id, r.json); continue; }
        const keepBoth = whole ? !child && !!v.ver && !!h.ver : localWins ? !same && (dirty || !!h.ver) : dirty || (!child && (h.own || (!!v.ver && !!h.ver)));
        if (keepBoth) keepVersion(r.id, localWins ? local : clean, localWins ? clean : local, v, copies);
        if (localWins) { known.set(r.id, r.json); ownNow.add(r.id); continue; }
        settledWaits.add(r.id);
        upserts.push(clean); known.set(r.id, docJson(clean));
      }
      // docs locaux absents du nuage → seront poussés par le premier push()
      if (meta) {
        try {
          lastPushedMeta = metaRaw.meta;
          /* 1.63.0 : dossiers, événements, tâches et catégories fusionnés élément par élément (app.js › applyRemoteMeta) : le plus
             récent gagne — à égalité, celui de l'appareil (tie: 'local', comme avant). Avant, un dossier déjà connu ici n'était
             jamais mis à jour depuis le compte, puis la méta locale était renvoyée : un appareil à copie ancienne effaçait
             partout la bannière, le nom ou la couleur posés ailleurs ; et ce qui avait été supprimé ailleurs revenait. */
          // réglages (1.16) : ceux du nuage ne s'appliquent que s'ils sont datés et plus récents que ceux de cet appareil.
          // 1.60.0 : transmis aussi quand ils sont plus anciens mais que leur profil (profil.ts) est plus récent — applyRemoteMeta
          // fusionne alors le profil seul (spécialités modifiées sur un autre appareil)
          const remoteAt = Math.min(+meta.settingsAt || 0, Date.now() + 86400000);
          const profTs = s => (s && s.profil && typeof s.profil === 'object') ? Math.min(+s.profil.ts || 0, Date.now() + 86400000) : -1;
          const settings = meta.settings && typeof meta.settings === 'object' && (remoteAt > (+app.state.settingsAt || 0) || profTs(meta.settings) > profTs(app.state.settings)) ? meta.settings : null;
          /* « déjà vu puis absent = supprimé » : seulement face à une méta ≥ 1.63 de la lignée déjà vue ici (voir receiveMeta) */
          app.applyRemoteMeta(Array.isArray(meta.folders) ? meta.folders : null, settings, Array.isArray(meta.events) ? meta.events : undefined, { todos: meta.todos, todoCats: meta.todoCats, settingsAt: remoteAt, deleted: meta.deleted, seen: sameLineage(meta) ? seen : null, tie: 'local' });
          noteSeen(meta);
          noteLin(meta);
          cloudMeta = metaRaw.meta;   // fusionnée : elle peut servir de base à la transaction d'envoi
          if (sameAsMine(meta)) lastPushedMeta = metaJson();
        } catch (err) { console.error('Sync (méta) :', err); }
      }
      /* séances gardées malgré leur suppression ailleurs : pierre tombale ramenée avant elles et nouvelle date, APRÈS la dernière
         fusion des pierres tombales du compte (avant, applyRemoteMeta reposait ensuite une pierre tombale datée du futur) ;
         et la méta repart, pour que le compte ne garde pas cette pierre tombale */
      for (const d of kept) keepDoc(d);
      if (kept.length && cloudMeta && lastPushedMeta !== cloudMeta && metaJson() !== cloudMeta) lastPushedMeta = cloudMeta;
      if (upserts.length || copies.length || copies.more || removed.length) app.applyRemoteDocs(upserts.concat(copies, copies.more || []), removed);
      if (copies.length) setTimeout(() => announceCopies(copies), 1500);
      /* (sécurité) séances « connues du compte » notées APRÈS une fusion réussie seulement : un démarrage interrompu ne laisse
         derrière lui aucune liste d'où le premier envoi déduirait des suppressions */
      for (const [id, j] of known) lastPushedDocs.set(id, j);
      for (const r of remoteDocs) if (known.has(r.id)) { noteCloudAt(r.id, r.d.updatedAt); adoptLine(r.id, r.line, ownNow.has(r.id)); }
      /* accusés tardifs de séances qui n'existent plus ici : oubliés */
      { let ch = false; for (const id of Object.keys(late)) if (!app.state.docs.some(d => d.id === id)) { delete late[id]; ch = true; } if (ch) lsSet(LATE_LS, late); }
      if (kept.length || removed.length) {
        if (kept.length) app.save();
        const n = removed.length;
        const msg = [n ? `${n} séance${n > 1 ? 's' : ''} supprimée${n > 1 ? 's' : ''} sur un autre appareil ${n > 1 ? 'ont été retirées' : 'a été retirée'} de celui-ci` : '', kept.length ? keptMsg(kept) : ''].filter(Boolean).join('. ');
        /* dit à l'écran une fois les fenêtres de démarrage fermées (sinon il passait derrière elles), et gardé dans la cloche */
        setTimeout(() => {
          try { if (window.AlixoNotify) AlixoNotify.push({ id: 'syncdel_' + Date.now().toString(36), kind: 'info', title: n ? `${n} séance${n > 1 ? 's' : ''} supprimée${n > 1 ? 's' : ''} sur un autre appareil` : 'Séance gardée malgré sa suppression ailleurs', text: msg, silent: true }); } catch (err) { console.error(err); }
          if (app.toastAfterModals) app.toastAfterModals(msg, { duration: 10000 }); else if (app.toast) app.toast(msg, { duration: 10000 });
        }, 1500);
      }

      started = true;
      push();          // pousse ce que le nuage n'a pas
      sendWaitingImages();
      if (meta) afterMetaMerge(meta); else repairImages();
      listen();
      if (app.maybeOnboard) app.maybeOnboard();   // questionnaire de bienvenue si profil absent
    } catch (err) {
      console.error('Sync (démarrage) :', err);
      lastPushedDocs.clear();   // (sécurité) démarrage interrompu : aucune séance n'est réputée « connue du compte », donc aucune suppression déduite
      statusTxt = 'hors ligne';
      started = true;
      sendWaitingImages();
      listen();
      if (app.maybeOnboard) app.maybeOnboard();
    }
  })();

  /* 1.63.0 : retour de la connexion — l'envoi en attente (méta en transaction) repart tout de suite */
  window.addEventListener('offline', showStatus);
  window.addEventListener('online', () => { showStatus(); if (started) { forceNext = true; schedulePush(); } });
  /* 1.68.0 : page cachée ou fermée — ce qui est différé part tout de suite (après l'enregistrement local : app.js › flushOnLeave,
     écouté avant) */
  const leave = () => { if (started) { clearTimeout(pushTm); push(true); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  window.addEventListener('pagehide', leave);

  return {
    enabled: true,
    onLocalSave,
    flush,    // 1.68.0 : envoi immédiat de ce qui attend (js/auth.js › signOut)
    status,   // 1.63.0 : « erreur — … » tant qu'un envoi échoue (séance, méta, image) ou qu'une séance dépasse la taille admise
    pushImage,
    fetchImage,
    deleteImage
  };
})();
