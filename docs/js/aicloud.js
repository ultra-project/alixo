/* ============================================================
   AlixoAI en ligne — client du Worker alixo-ai (dossier ai/), qui relaie les demandes à Claude (window.AlixoCloudAI)
   ------------------------------------------------------------
   Même surface que le moteur local (js/aiengine.js, window.AlixoEngine), pour js/alixoai.js :
     chat({ task, data: { params, user | chat }, onToken, token, timeoutMs, quiet })
        → { ok, text, raw, finish, tokIn, tokOut, model: 'AlixoAI' } | { ok: false, status, code, error }
        `system`, `messages`, `maxTokens` et `temperature` sont ignorés : le Worker construit lui-même la consigne,
        choisit le modèle et la longueur de réponse (ai/src/prompts.js, ai/src/route.js). Jamais d'exception.
        onToken(texteCumulé, morceau) pendant la réponse (flux SSE) ; status 499 = annulée.
     cancel(token)   cancelVisible()   status() → { state, busy, waiting, task, tier: 'cloud', ctx: 16384, error }
     configure({ api, mode })   active()   quota()   check() (GET /v1/status)   forget() (POST /v1/forget)
     MSG (textes)   TEXTS (consentement)   HOSTS (adresses épinglées)
   Le client ne connaît que l'adresse du Worker (liste exacte AI_HOSTS, écrite dans le code livré) et s'identifie par le
   jeton Firebase du compte :
   aucune clé d'API ici, aucun appel direct au fournisseur du modèle.
   active() reste faux tant que : le mode publié par l'administrateur (config/public.aiMode, simple indice d'affichage :
   le Worker décide) n'est pas « claude », aucun compte n'est connecté, l'adresse du Worker est inconnue, le compte n'est
   pas celui d'un adulte (profiles/{uid}.ageGroup === 'adult'), l'accord n'est pas enregistré sur le compte
   (profiles/{uid}.aiOnline = { v, at }, écrit par js/cloudconfig.js et vérifié par le Worker), ou l'appareil préfère
   AlixoAI sur cet ordinateur. Refus « consent_required », « age », « suspended » : repli sur le moteur local. Une demande
   à la fois (file d'attente) ; sur « concurrent », trois nouvelles tentatives espacées de 1,5 s. Refus de quota
   (« quota_user », « rate_day »), places IA de l'entreprise toutes utilisées (« org_seats ») ou refus de budget, arrêt
   du service : `blocked()` jusqu'à la reprise — js/alixoai.js
   repart alors sur le moteur local s'il est déjà installé (jamais de téléchargement d'office).
   Événement document « alixo-ai-engine » à chaque changement (comme le moteur local).
   Chargé après js/aiengine.js et avant js/alixoai.js.
   ============================================================ */
'use strict';

window.AlixoCloudAI = (() => {
  /* Adresse du Worker ÉPINGLÉE dans le code livré : liste EXACTE d'URL (aucune expression régulière, aucun sous-domaine
     libre). La même liste est écrite dans js/cloudconfig.js (setAiApi) et dans le panneau admin (admin/admin.js).
     config/public.aiApi (Firestore, modifiable par un administrateur) et firebase-config.js (ALIXO_AI.api) ne servent
     qu'à CHOISIR une adresse de cette liste : une adresse qui n'y figure pas est ignorée. Un compte administrateur
     compromis peut donc couper AlixoAI en ligne ou choisir une autre adresse de la liste, mais pas envoyer le jeton
     Firebase ni les cours vers un serveur absent de la liste ; ajouter une adresse demande une nouvelle version.
     À RENSEIGNER AU DÉPLOIEMENT : ['https://alixo-ai.<sous-domaine du compte Cloudflare>.workers.dev'] — le
     sous-domaine réel n'est écrit nulle part dans le dépôt. Liste vide : AlixoAI en ligne reste inactive. */
  const AI_HOSTS = Object.freeze(['https://alixo-ai.fayzekadox19.workers.dev']);
  const LOCAL_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
  const tidy = u => String(u || '').trim().replace(/\/+$/, '');
  /* développement seulement : un Worker local (wrangler dev) déclaré dans firebase-config.js (ALIXO_AI.api), et
     uniquement quand l'application elle-même est servie depuis cette machine — jamais dans l'application installée
     (alixo://app) ni sur le site, jamais depuis config/public */
  const DEV_PAGE = (() => { try { return /^(localhost|127\.0\.0\.1)$/.test(location.hostname); } catch { return false; } })();
  const DEV_API = (() => { const u = tidy(window.ALIXO_AI && window.ALIXO_AI.api); return DEV_PAGE && LOCAL_RE.test(u) ? u : ''; })();
  const validApi = u => !!u && (AI_HOSTS.includes(u) || (!!DEV_API && u === DEV_API));
  const DEFAULT_API = (() => { const u = tidy(window.ALIXO_AI && window.ALIXO_AI.api); return DEV_API || (AI_HOSTS.includes(u) ? u : AI_HOSTS[0] || ''); })();

  /* ---------------- textes ----------------
     TEXTS : fenêtre de consentement (texte arrêté après relecture juridique) et mentions. `version` est la valeur `v`
     enregistrée avec l'accord (profiles/{uid}.aiOnline.v) : la changer redemande l'accord à tout le monde. */
  const TEXTS = {
    version: 1,
    title: 'AlixoAI en ligne : plus rapide, avec votre accord',
    /* premier paragraphe : version PC (moteur local possible) / web et téléphone */
    intro: 'AlixoAI peut traiter vos demandes en ligne plutôt que sur cet ordinateur : les réponses arrivent plus vite et sont plus justes.',
    introWeb: 'AlixoAI peut traiter vos demandes en ligne : les réponses arrivent plus vite et sont plus justes.',
    /* un intertitre par bloc ; le dernier bloc est `last` (version PC) ou `lastWeb` (web et téléphone) */
    heads: ['Ce qui est envoyé', 'À qui et où', 'Conservation', 'Ce qu’il ne faut pas envoyer', 'Quota et changement d’avis'],
    paras: [
      'Le texte du cours concerné, vos questions à Coco, les textes à corriger et vos demandes de création.',
      'Ils passent par le serveur d’Alixo (hébergé par Cloudflare) et sont traités par Claude, le modèle d’IA d’Anthropic, aux États-Unis ou dans un autre pays où Anthropic exploite ses serveurs.',
      'Alixo ne conserve pas ces textes. Anthropic ne s’en sert pas pour entraîner ses modèles et les supprime sous 30 jours au plus, sauf obligation légale ou abus.',
      'N’envoyez ni données permettant d’identifier un patient, un client ou une autre personne, ni documents que vous n’avez pas le droit de transmettre.'
    ],
    last: 'L’usage en ligne est soumis à un quota. Vous pouvez changer d’avis à tout moment dans Paramètres › IA : AlixoAI continue alors sur cet ordinateur, sans envoi et sans limite.',
    lastWeb: 'L’usage en ligne est soumis à un quota. Vous pouvez changer d’avis à tout moment dans Paramètres › IA. Sans votre accord, AlixoAI reste disponible dans l’application pour Windows et Mac.',
    yes: 'Activer AlixoAI en ligne',
    no: 'Rester sur cet ordinateur',
    noWeb: 'Non merci',
    more: 'En savoir plus sur vos données',
    /* après un refus explicite (bouton « Non ») : version PC / web et téléphone */
    declined: 'AlixoAI reste sur cet ordinateur. Vous pouvez changer d’avis dans Paramètres › IA.',
    declinedWeb: 'AlixoAI en ligne n’est pas activée. Vous pouvez changer d’avis dans Paramètres › IA.',
    /* mention affichée là où AlixoAI est proposée ou répond, quand elle fonctionne en ligne */
    privacy: 'AlixoAI en ligne : le texte concerné est envoyé à Claude (Anthropic) ; Alixo ne le conserve pas. L’usage est soumis à un quota.',
    preferLocal: 'Toujours utiliser l’IA sur cet ordinateur',
    fallback: 'AlixoAI continue sur cet ordinateur.'
  };
  const E = window.AlixoEngine || null;
  const MSG = Object.assign({}, (E && E.MSG) || {}, {
    unavailable: 'AlixoAI en ligne n’est pas disponible pour le moment. Réessayez plus tard.',
    rate: 'Trop de demandes à la suite : réessayez dans une minute.',
    concurrent: 'Une demande est déjà en cours : attendez sa réponse.',
    email_unverified: 'Confirmez l’adresse e-mail de votre compte pour utiliser AlixoAI en ligne (Paramètres › Compte).',
    refusal: 'AlixoAI ne peut pas répondre à cette demande. Reformulez-la ou choisissez un autre passage.',
    too_large: 'Ce texte est trop long pour une seule demande. Sélectionnez un passage plus court.',
    bad_chars: 'Ce texte contient des caractères qu’AlixoAI en ligne ne peut pas traiter.',
    bad_request: 'AlixoAI en ligne n’a pas pu traiter cette demande.',
    org_seats: 'Toutes les places IA de votre entreprise sont utilisées ce mois-ci.',
    auth: 'Reconnectez-vous à votre compte Alixo pour utiliser AlixoAI.',
    overloaded: 'AlixoAI est très sollicitée : réessayez dans un instant.',
    consent_required: 'Activez AlixoAI en ligne dans Paramètres › IA pour l’utiliser.',
    age: 'AlixoAI en ligne est réservée aux personnes majeures.',
    ageWeb: 'AlixoAI en ligne est réservée aux personnes majeures. AlixoAI reste disponible dans l’application pour Windows et Mac.',
    budget_day: 'AlixoAI en ligne est en pause jusqu’à demain : le service a atteint sa limite d’utilisation du jour.',
    denied: 'AlixoAI en ligne n’est pas disponible pour ce compte.'
  });
  for (const [k, v] of Object.entries({ unreachable: 'AlixoAI ne répond pas pour le moment. Réessayez.', timeout: 'AlixoAI met trop de temps à répondre. Réessayez avec un texte plus court.', cancelled: 'Demande annulée.', broken: 'AlixoAI n’a pas pu répondre. Réessayez.', plus: 'AlixoAI fait partie d’Alixo+.' })) if (!MSG[k]) MSG[k] = v;
  const validDate = iso => { const t = typeof iso === 'string' ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : 0; };
  const hhmm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  /* « à 01:00 », « à minuit » (heure locale) ; '' sans heure connue */
  const atHour = at => { if (!at) return ''; const h = hhmm(at); return h === '00:00' ? 'à minuit' : 'à ' + h; };
  const dayLabel = t => { const d = new Date(t); return (d.getDate() === 1 ? '1er' : String(d.getDate())) + ' ' + d.toLocaleDateString('fr-FR', { month: 'long' }); };
  const quotaText = at => 'Votre quota du jour pour AlixoAI en ligne est utilisé. ' + (at ? `Il se recharge ${atHour(at)}.` : 'Il se recharge cette nuit.');
  /* message non bloquant du repli sur le moteur local (js/alixoai.js) */
  const quotaFallbackText = at => 'Quota en ligne du jour utilisé : AlixoAI continue sur cet ordinateur.' + (at ? ` Recharge ${atHour(at)}.` : '');
  const budgetMonthText = at => `AlixoAI en ligne est en pause jusqu’au ${at ? dayLabel(at) : 'mois prochain'} : le service a atteint sa limite d’utilisation du mois.`;
  const noLocal = () => !(E && typeof E.local === 'function' && E.local());
  /* message affiché pour un refus du Worker : toujours un texte de l'application, jamais celui de la réponse */
  function refusalText(code, at) {
    if (code === 'quota_user' || code === 'rate_day') return quotaText(at);
    if (code === 'budget_global') return budgetMonthText(at);
    if (code === 'budget_day') return MSG.budget_day;
    if (code === 'org_seats') return MSG.org_seats;
    if (code === 'plus_required') return MSG.plus;
    if (code === 'halted' || code === 'ai_off') return MSG.unavailable;
    if (code === 'account') return MSG.auth;
    if (code === 'suspended') return MSG.denied;
    /* web et téléphone : pas de moteur local vers lequel se replier, on dit où AlixoAI reste disponible */
    if (code === 'age') return noLocal() ? MSG.ageWeb : MSG.age;
    return ['rate', 'concurrent', 'email_unverified', 'refusal', 'too_large', 'bad_chars', 'bad_request', 'auth', 'overloaded', 'consent_required'].includes(code) ? MSG[code] : MSG.broken;
  }

  /* ---------------- réglages : mode publié, adresse, accord, préférence de l'appareil ---------------- */
  const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* stockage indisponible */ } };
  const CFG_LS = 'alixo.ai.cloud.cfg', DECLINED_LS = 'alixo.ai.cloud.declined', PREFER_LS = 'alixo.ai.cloud.preferlocal';
  /* dernier mode connu, gardé pour ne pas repasser par l'état local à chaque démarrage (config/public arrive ensuite) */
  const cfg = { api: DEFAULT_API, mode: 'local' };
  try { const c = JSON.parse(lsGet(CFG_LS) || 'null'); if (c && typeof c === 'object') { if (validApi(tidy(c.api))) cfg.api = tidy(c.api); if (c.mode === 'claude') cfg.mode = 'claude'; } } catch { /* réglage illisible */ }
  const user = () => { try { const A = window.AlixoAuth; const u = A && typeof A.user === 'function' ? A.user() : null; return u && !u.isAnonymous && typeof u.getIdToken === 'function' ? u : null; } catch { return null; } };
  const suffix = () => { try { const A = window.AlixoAuth; return A && typeof A.storageSuffix === 'function' ? A.storageSuffix() : ''; } catch { return ''; } };
  /* fiche du compte (profiles/{uid}, suivie par js/cloudconfig.js) : tranche d'âge et accord. null tant qu'elle n'est pas
     lue : ni proposition ni envoi. L'accord vit sur le compte (le Worker le vérifie), jamais dans le stockage local ;
     seul le refus « ne plus demander » est gardé sur l'appareil (simple confort, sans valeur d'accord). */
  let profile = null, writer = null, denied = '', consentAt = 0;
  /* date (ms) à laquelle l'accord a été donné, quand la fiche du compte la porte (aiOnline.at : Timestamp Firestore,
     { seconds } ou nombre) ; 0 sinon */
  const stamp = at => { try { const t = at && typeof at.toMillis === 'function' ? at.toMillis() : at && typeof at === 'object' && Number.isFinite(at.seconds) ? at.seconds * 1000 : typeof at === 'number' ? at : 0; return Number.isFinite(t) && t > 1e12 ? t : 0; } catch { return 0; } };
  function setProfile(d) {
    const a = d && typeof d === 'object' ? d.aiOnline : null;
    const consent = !!(a && typeof a === 'object' && a.v === TEXTS.version);
    /* la fiche du compte ne porte plus d'accord (retiré ici ou sur un autre appareil) : plus de minute de grâce */
    if (!consent) consentAt = 0;
    profile = { adult: !!d && d.ageGroup === 'adult', consent, at: consent ? stamp(a.at) || (consentAt || 0) : 0 };
    emit();
  }
  /* accord donné sur cet appareil il y a moins d'une minute : le Worker peut encore répondre « consent_required »
     (il garde 60 s en mémoire l'absence d'accord). Pendant cette minute, la fenêtre ne se rouvre pas. */
  const CONSENT_GRACE_MS = 60000, CONSENT_RETRY_MS = 4000;
  const consentFresh = () => consentAt > 0 && Date.now() - consentAt < CONSENT_GRACE_MS;
  /* fenêtre d'accord fermée sans réponse (croix, Échap) : rien n'est mémorisé, et la question n'est pas reposée
     d'office avant le prochain lancement de l'application (drapeau en mémoire, par compte) */
  const dismissed = new Set();
  const declined = () => lsGet(DECLINED_LS + suffix()) === '1';
  /* accord : 'yes' (enregistré sur le compte), 'no' (refusé sur cet appareil), '' (jamais demandé) */
  const consent = () => (profile && profile.consent ? 'yes' : declined() ? 'no' : '');
  /* true : enregistre l'accord sur le compte ; false : le retire (effet immédiat) et mémorise le refus sur l'appareil ;
     null : ni accord ni refus mémorisé. → Promise<boolean> : l'accord est-il en vigueur ? */
  async function setConsent(okay) {
    if (!profile) profile = { adult: false, consent: false, at: 0 };
    const had = profile.consent;
    if (okay === true) {
      if (!writer) return false;
      profile.consent = true; profile.at = Date.now(); consentAt = Date.now(); lsSet(DECLINED_LS + suffix(), ''); emit();
      /* l'écriture hors ligne est rejouée par Firestore : on n'attend pas l'accusé du serveur plus de quelques secondes
         (si elle n'est pas arrivée, le Worker répond « consent_required » et la demande repart sur le moteur local) */
      try { await Promise.race([writer(true), new Promise(r => setTimeout(r, 4000))]); return true; } catch { profile.consent = false; profile.at = 0; consentAt = 0; emit(); return false; }
    }
    profile.consent = false; profile.at = 0; consentAt = 0; lsSet(DECLINED_LS + suffix(), okay === false ? '1' : ''); emit();
    if (had && writer) { try { await writer(false); } catch { /* retrait local immédiat ; l'écriture sera rejouée par Firestore */ } }
    return false;
  }
  const preferLocal = () => lsGet(PREFER_LS) === '1';
  function setPreferLocal(b) { lsSet(PREFER_LS, b ? '1' : ''); emit(); }
  /* proposée : l'administrateur a ouvert l'IA en ligne, un compte adulte est connecté et le Worker ne l'a pas écarté */
  const offered = () => cfg.mode === 'claude' && !!cfg.api && !!user() && !!profile && profile.adult && !denied;
  const eligible = () => offered() && !preferLocal();
  const active = () => eligible() && consent() === 'yes';
  /* l'accord n'a pas encore été demandé : la fenêtre s'ouvre au premier usage (js/alixoai.js → askConsent) */
  const pending = () => eligible() && consent() === '' && !dismissed.has(suffix());
  function configure(o) {
    o = o || {}; let changed = false;
    if ('api' in o) { const u = tidy(o.api); const next = !u ? DEFAULT_API : validApi(u) ? u : cfg.api; if (next !== cfg.api) { cfg.api = next; changed = true; } }
    if ('mode' in o) { const m = o.mode === 'claude' ? 'claude' : 'local'; if (m !== cfg.mode) { cfg.mode = m; changed = true; } }
    if (!changed) return;
    block = null; clearTimeout(blockTm);   // nouveau réglage : un refus passé ne vaut plus
    lsSet(CFG_LS, JSON.stringify({ api: cfg.api === DEFAULT_API ? '' : cfg.api, mode: cfg.mode }));
    emit();
  }
  /* fenêtre de consentement : posée par l'application (app.js) ; sans elle, pas d'accord possible */
  let asker = null, asking = null;
  /* trois issues : true (bouton « Activer ») → accord enregistré ; false (bouton de refus) → refus mémorisé sur
     l'appareil ; null (croix, Échap) → rien n'est mémorisé (un refus déjà exprimé reste tel quel) et la fenêtre ne
     revient pas d'elle-même avant le prochain lancement. Depuis Paramètres › IA, elle s'ouvre toujours. */
  async function answered(v) {
    if (v === true || v === false) { dismissed.delete(suffix()); return setConsent(v); }
    dismissed.add(suffix());
    if (!declined()) return setConsent(null);
    emit(); return false;
  }
  function askConsent() {
    if (consent() === 'yes') return Promise.resolve(true);
    if (!asker) return Promise.resolve(false);
    if (!asking) asking = Promise.resolve().then(() => asker()).then(v => (v === true || v === false ? v : null), () => null).then(answered).then(v => { asking = null; return v; }, () => { asking = null; return false; });
    return asking;
  }

  /* ---------------- quota et refus durables ---------------- */
  let quotaView = null;
  /* { pct, resetAt, monthResetAt } : `pct` = part du quota du jour encore disponible, entier de 0 à 100 calculé par le
     Worker (aucun montant ne quitte le serveur) ; null : compte non éligible. Une valeur illisible est ignorée. */
  function setQuota(q) {
    if (q === null) { quotaView = null; return; }
    if (!q || typeof q !== 'object' || !Number.isInteger(q.pct) || q.pct < 0 || q.pct > 100) return;
    quotaView = { pct: q.pct, resetAt: validDate(q.resetAt) ? q.resetAt : '', monthResetAt: validDate(q.monthResetAt) ? q.monthResetAt : '' };
  }
  const quota = () => (quotaView ? Object.assign({}, quotaView) : null);
  /* refus qui durent (quota, places de l'entreprise, budget, arrêt) : l'IA en ligne est « indisponible » jusqu'à `until` */
  const BLOCKING = new Set(['quota_user', 'rate_day', 'org_seats', 'budget_global', 'budget_day', 'halted', 'ai_off']);
  const QUOTA_CODES = new Set(['quota_user', 'rate_day']);
  let block = null, blockTm = 0;
  function setBlock(code, at) {
    const now = Date.now();
    const until = at > now ? at : now + 5 * 60000;   // arrêt du service : nouvel essai dans cinq minutes
    block = { code, error: refusalText(code, at > now ? at : 0), until: code === 'halted' || code === 'ai_off' ? Math.min(until, now + 5 * 60000) : until, told: false,
      /* message non bloquant du repli sur le moteur local : il dit déjà « AlixoAI continue sur cet ordinateur » pour le quota */
      note: QUOTA_CODES.has(code) ? quotaFallbackText(at > now ? at : 0) : '' };
    clearTimeout(blockTm); blockTm = setTimeout(() => { blocked(); emit(); }, Math.min(block.until - now + 500, 0x7fffffff));
    emit();
  }
  function blocked() { if (block && Date.now() >= block.until) block = null; return block; }
  /* à dire une seule fois par refus (message non bloquant de js/alixoai.js) */
  function tellOnce() { const b = blocked(); if (!b || b.told) return ''; b.told = true; return b.note || (b.error + ' ' + TEXTS.fallback); }
  /* accord tout juste donné mais encore refusé par le Worker : AlixoAI en ligne est mise de côté, sans message, jusqu'à
     la fin de la minute de grâce (js/alixoai.js repart sur le moteur local) */
  function holdConsent() {
    const until = consentAt + CONSENT_GRACE_MS; const now = Date.now(); if (!(until > now)) return;
    block = { code: 'consent_wait', error: MSG.overloaded, until, told: true, note: '' };
    clearTimeout(blockTm); blockTm = setTimeout(() => { blocked(); emit(); }, until - now + 500);
    emit();
  }

  /* ---------------- état ---------------- */
  const jobs = new Set();   // { token, quiet, task, ctrl, cancelled, timedOut }
  let cur = null, chain = Promise.resolve();
  function status() {
    const b = blocked();
    const visible = [...jobs].filter(j => !j.quiet);
    return { state: b ? 'unavailable' : cur ? 'busy' : 'ready', busy: !!cur, waiting: visible.length, task: visible.length ? visible[0].task : (cur ? cur.task : ''), tier: 'cloud', ctx: 16384, error: b ? b.error : '' };
  }
  function emit() { try { document.dispatchEvent(new CustomEvent('alixo-ai-engine', { detail: status() })); } catch { /* hors document */ } }

  /* ---------------- appels ---------------- */
  const TASKS = new Set(['correct', 'style', 'quiz', 'sheet', 'chat', 'route', 'edit', 'create']);
  const RETRIES = 3, RETRY_MS = 1500;
  const fail = (status, code, error) => ({ ok: false, status, code, error: error || MSG[code] || MSG.broken });
  const pause = (ms, job) => new Promise(r => { const t = setTimeout(r, ms); job.wake = () => { clearTimeout(t); r(); }; });
  async function bearer() { const u = user(); if (!u) throw new Error('compte'); const t = await u.getIdToken(); if (!t || typeof t !== 'string') throw new Error('jeton'); return t; }
  /* refus du Worker ({ error, code, resetAt?, quota? }) → résultat d'échec ; les refus durables posent `blocked()` */
  function refused(status, j) {
    j = j && typeof j === 'object' ? j : {};
    let code = typeof j.code === 'string' && /^[a-z_]{1,24}$/.test(j.code) ? j.code : 'broken';
    /* texte refusé avant tout appel au modèle. Trop long (413, ou 400 avec le motif « length ») : « sélectionnez un
       passage plus court ». Caractères refusés — contrôles, contrôles bidirectionnels, étiquettes Unicode (400, motif
       « chars ») : on le dit. Toute autre demande refusée (400) : message générique. Le motif (`reason`) est une valeur
       fermée ; le texte du serveur n'est jamais affiché. */
    if (status === 413) code = 'too_large';
    else if (status === 400 && (code === 'bad_request' || code === 'broken')) code = j.reason === 'chars' ? 'bad_chars' : j.reason === 'length' ? 'too_large' : 'bad_request';
    if (j.quota) setQuota(j.quota);
    /* accord absent côté serveur : il sera redemandé — sauf s'il vient d'être donné ici (minute de grâce : le Worker
       n'a pas encore relu la fiche du compte) ; âge ou compte écarté : l'IA en ligne n'est plus proposée */
    if (code === 'consent_required' && !consentFresh()) { if (profile) { profile.consent = false; profile.at = 0; } lsSet(DECLINED_LS + suffix(), ''); emit(); }
    if (code === 'age' || code === 'suspended') { denied = code; emit(); }
    const at = validDate(j.resetAt) || (QUOTA_CODES.has(code) && quotaView ? validDate(quotaView.resetAt) : (code === 'budget_global' || code === 'org_seats') && quotaView ? validDate(quotaView.monthResetAt) : 0);
    if (BLOCKING.has(code)) setBlock(code, at);
    return fail(status, code, refusalText(code, at > Date.now() ? at : 0));
  }
  function finished(j, streamed) {
    j = j && typeof j === 'object' ? j : {};
    if (j.quota) setQuota(j.quota);
    if (j.finish === 'refusal') return fail(200, 'refusal');
    const text = typeof j.text === 'string' ? j.text : streamed;
    const u = j.usage && typeof j.usage === 'object' ? j.usage : {};
    return { ok: true, text, raw: text, finish: j.finish === 'length' ? 'length' : 'stop', tokIn: +u.in || 0, tokOut: +u.out || 0, model: 'AlixoAI' };
  }
  /* flux SSE du Worker : « event: delta » { t }, puis « event: done » (réponse complète) ou « event: error » { code } */
  async function readStream(res, onToken) {
    const reader = res.body.getReader(); const dec = new TextDecoder();
    let buf = '', text = '';
    for (;;) {
      const { done, value } = await reader.read();
      buf += done ? dec.decode() : dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        let ev = 'message', data = '';
        for (const line of chunk.split('\n')) { if (line.startsWith('event:')) ev = line.slice(6).trim(); else if (line.startsWith('data:')) data += line.slice(5).trim(); }
        let d; try { d = JSON.parse(data); } catch { continue; }
        if (ev === 'delta' && d && typeof d.t === 'string' && d.t) { text += d.t; if (onToken) { try { onToken(text, d.t); } catch { /* lecteur */ } } }
        else if (ev === 'done') { try { await reader.cancel(); } catch { /* */ } return finished(d, text); }
        else if (ev === 'error') { try { await reader.cancel(); } catch { /* */ } return refused(503, d); }
      }
      if (done) return fail(0, 'broken');   // flux coupé avant la fin
    }
  }
  async function once(job, body, o) {
    let token; try { token = await bearer(); } catch { return fail(401, 'auth'); }
    if (job.cancelled) return fail(499, 'cancelled');
    const ctrl = new AbortController(); job.ctrl = ctrl; job.timedOut = false;
    const timer = setTimeout(() => { job.timedOut = true; ctrl.abort(); }, Math.max(15000, +o.timeoutMs || 120000));
    try {
      const res = await fetch(cfg.api + '/v1/run', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
      if (!res.ok) { let j; try { j = await res.json(); } catch { j = {}; } return refused(res.status, j); }
      if (/text\/event-stream/i.test(res.headers.get('content-type') || '') && res.body) return await readStream(res, typeof o.onToken === 'function' ? o.onToken : null);
      let j; try { j = await res.json(); } catch { return fail(0, 'broken'); }
      return finished(j, '');
    } catch {
      return job.cancelled ? fail(499, 'cancelled') : job.timedOut ? fail(0, 'timeout') : fail(0, 'unreachable');
    } finally { clearTimeout(timer); job.ctrl = null; }
  }
  async function send(job, o) {
    const d = o.data; const task = o.task;
    const body = { v: 1, task, params: d.params && typeof d.params === 'object' ? d.params : {}, stream: typeof o.onToken === 'function' };
    if (task === 'chat') body.chat = d.chat; else body.user = String(d.user || '');
    for (let n = 0; ; n++) {
      const r = await once(job, body, o);
      if (r.ok || r.code !== 'concurrent' || n >= RETRIES || job.cancelled) return r;
      await pause(RETRY_MS, job);
      if (job.cancelled) return fail(499, 'cancelled');
    }
  }
  async function chat(o) {
    o = o || {};
    try {
      if (!active()) return fail(0, 'unreachable');
      if (!TASKS.has(o.task) || !o.data || typeof o.data !== 'object') return fail(0, 'broken');
      const job = { token: o.token || '', quiet: !!o.quiet, task: o.task, ctrl: null, cancelled: false, timedOut: false, wake: null };
      jobs.add(job); emit();
      /* une demande à la fois : chacune attend la fin de la précédente */
      const prev = chain; let release; const mine = new Promise(r => { release = r; });
      chain = prev.then(() => mine);
      try {
        await prev;
        if (job.cancelled) return fail(499, 'cancelled');
        cur = job; emit();
        return await send(job, o);
      } finally { if (cur === job) cur = null; jobs.delete(job); release(); emit(); }
    } catch (e) {
      console.warn('AlixoAI en ligne :', e && e.message || e);
      return fail(0, 'broken');
    }
  }
  function stop(job) { job.cancelled = true; if (job.ctrl) { try { job.ctrl.abort(); } catch { /* */ } } if (job.wake) job.wake(); }
  function cancel(token) { if (!token) return; for (const j of jobs) if (j.token === token) stop(j); }
  /* bouton « Annuler » de la barre d'attente : les demandes visibles (F7, mise en forme), pas le quiz ni la fiche */
  function cancelVisible() { for (const j of jobs) if (!j.quiet) stop(j); }

  /* GET /v1/status : disponibilité et quota du compte (essai des Paramètres › IA, ligne de quota) ; ne lève jamais */
  async function check() {
    if (!active()) return fail(0, 'unreachable');
    let token; try { token = await bearer(); } catch { return fail(401, 'auth'); }
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(cfg.api + '/v1/status', { method: 'GET', headers: { authorization: 'Bearer ' + token }, signal: ctrl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
      let j; try { j = await res.json(); } catch { j = {}; }
      if (!res.ok) return refused(res.status, j);
      if ('quota' in j) setQuota(j.quota);
      if (j.available === true) { if (block) { block = null; clearTimeout(blockTm); } emit(); return { ok: true, quota: quota() }; }
      const reason = typeof j.reason === 'string' ? j.reason : 'ai_off';
      return refused(['plus_required', 'consent_required', 'age', 'suspended'].includes(reason) ? 403 : 503, { code: reason, resetAt: j.quota && (reason === 'org_seats' ? j.quota.monthResetAt : j.quota.resetAt) });
    } catch { return fail(0, 'unreachable'); } finally { clearTimeout(timer); }
  }

  /* POST /v1/forget (sans corps) : efface du serveur IA les données d'usage du compte connecté. À appeler juste avant
     la suppression du compte, tant que le jeton Firebase est encore valable. Ne lève jamais : un échec (hors ligne,
     service fermé, adresse inconnue) ne doit pas empêcher la suppression. → { ok, deferred } — `deferred` : le Worker a
     enregistré la demande et la terminera à la fin d'un appel encore en cours pour ce compte */
  async function forget() {
    if (!cfg.api || !user()) return { ok: false };
    let token; try { token = await bearer(); } catch { return { ok: false }; }
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(cfg.api + '/v1/forget', { method: 'POST', headers: { authorization: 'Bearer ' + token }, signal: ctrl.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
      let j = null; try { j = await res.json(); } catch { j = null; }
      return { ok: res.ok && !!j && j.ok === true, deferred: !!(res.ok && j && j.deferred === true) };
    } catch { return { ok: false }; } finally { clearTimeout(timer); }
  }

  return { chat, cancel, cancelVisible, status, MSG, TEXTS, configure, active, pending, offered, eligible, consent, setConsent, askConsent, setAsker: fn => { asker = typeof fn === 'function' ? fn : null; },
    setProfile, setWriter: fn => { writer = typeof fn === 'function' ? fn : null; },
    preferLocal, setPreferLocal, quota, check, forget, blocked, tellOnce, holdConsent, consentFresh, consentAt: () => (profile && profile.consent ? profile.at : 0), CONSENT_RETRY_MS,
    isBlocking: code => BLOCKING.has(code), isQuota: code => QUOTA_CODES.has(code), isFallback: code => BLOCKING.has(code) || ['consent_required', 'age', 'suspended'].includes(code), mode: () => cfg.mode, api: () => cfg.api, HOSTS: AI_HOSTS };
})();
