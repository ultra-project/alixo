/* ============================================================
   Alixo 1.66.0 — calendriers externes dans l'agenda (Google Agenda, iCloud, Outlook…), en LECTURE SEULE.
   ------------------------------------------------------------
   - Abonnement par adresse iCal (« adresse secrète » Google, lien webcal iCloud, lien ICS Outlook) : state.settings.calSubs
     = [{ id, name, url, color, on }] (10 au plus, synchronisés avec les réglages du compte). La lecture passe par le
     processus principal sur ordinateur (main.js › ical:fetch) et par le Worker de facturation sur le web (POST /api/ical,
     compte Alixo exigé) : un navigateur ne peut pas lire ces adresses lui-même (CORS). Les deux relais n'acceptent que les
     hôtes de ICAL_HOSTS / ICAL_ICLOUD (même liste ici, dans main.js et billing/src/ical.js — scripts/v1660-ical-test.js).
   - Import d'un fichier .ics : « calendrier importé », sur cet appareil seulement (liste dans localStorage, événements dans
     le cache), jamais mis à jour.
   - Cache : IndexedDB « alixo-ical » (par compte), magasin « subs » : id → { fetchedAt, etag, events, error }. Appareil seulement.
   - Rien n'entre dans state.events : les vues de l'agenda (app.js › allOccurrences) ajoutent AlixoIcal.occurrences(from, to),
     au format de occurrences() ({ ev, start, end, key }) + allDay ; ev.ext = true, ev.id = « x:<abonnement>:<empreinte> ».
   - Sécurité : tout texte venu d'un fichier .ics est borné, débarrassé des caractères de contrôle, et inséré échappé (esc) ou
     par textContent ; couleurs validées (AlixoSanitize.color) ; plafonds de taille, d'événements et d'occurrences ; une
     erreur d'analyse n'écarte que l'événement concerné.
   La partie « analyse / expansion » est pure (pas de DOM) : scripts/v1660-ical-test.js la charge dans Node.
   ============================================================ */
(function (root) {
  'use strict';

  /* ---------------- constantes partagées avec les relais ---------------- */
  const ICAL_HOSTS = ['calendar.google.com', 'outlook.live.com', 'outlook.office365.com', 'outlook.office.com'];
  const ICAL_ICLOUD = /^p\d{1,3}-caldav\.icloud\.com$/;
  const MAX_URL = 2000;
  const MAX_BYTES = 3 * 1024 * 1024;       // 3 Mo par calendrier (fichier ou téléchargement)
  const MAX_EVENTS = 5000;                 // événements gardés par calendrier
  const MAX_OCC = 1000;                    // occurrences par événement et par fenêtre affichée
  const MAX_SUBS = 10;
  const DAY = 86400000;

  /* adresse saisie → { ok, url } ou { ok: false, error } (webcal:// devient https://) */
  function normalizeUrl(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (!s) return { ok: false, error: 'Collez l’adresse du calendrier.' };
    if (s.length > MAX_URL) return { ok: false, error: 'Adresse trop longue.' };
    s = s.replace(/^webcals?:\/\//i, 'https://');
    let u;
    try { u = new URL(s); } catch { return { ok: false, error: 'Adresse illisible : elle doit commencer par https:// ou webcal://.' }; }
    if (u.protocol !== 'https:') return { ok: false, error: 'Seules les adresses https:// ou webcal:// sont acceptées.' };
    if (u.username || u.password) return { ok: false, error: 'L’adresse ne doit pas contenir d’identifiant ni de mot de passe.' };
    if (u.port) return { ok: false, error: 'L’adresse ne doit pas préciser de port.' };
    if (!hostAllowed(u.hostname)) return { ok: false, error: 'Cette adresse ne vient pas de Google Agenda, d’iCloud ou d’Outlook.' };
    if (u.hostname === 'calendar.google.com' && !/\/ical\//.test(u.pathname)) return { ok: false, error: 'Ce n’est pas l’adresse iCal : dans Google Agenda, copiez l’« Adresse secrète au format iCal » (elle finit par .ics).' };
    u.hash = '';
    return { ok: true, url: u.toString() };
  }
  const hostAllowed = h => ICAL_HOSTS.includes(h) || ICAL_ICLOUD.test(h);
  /* nom du service d'après l'adresse (affichage) */
  function serviceOf(url) {
    let h = ''; try { h = new URL(url).hostname; } catch { return ''; }
    if (h === 'calendar.google.com') return 'Google Agenda';
    if (ICAL_ICLOUD.test(h)) return 'iCloud';
    if (h.startsWith('outlook.')) return 'Outlook';
    return '';
  }

  /* ---------------- textes ---------------- */
  const clean = (v, n, keepLines) => {
    let s = String(v == null ? '' : v);
    s = keepLines ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
      : s.replace(/[\u0000-\u001F\u007F​-‏‪-‮⁦-⁩]/g, ' ').replace(/\s+/g, ' ');
    return s.trim().slice(0, n);
  };
  const unescapeText = v => String(v).replace(/\\([nN\\;,])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));

  /* ---------------- fuseaux ---------------- */
  /* fuseaux Windows (Outlook / Exchange) → IANA ; inconnu : heure « flottante » (heure de l'appareil) */
  const WIN_TZ = {
    'Romance Standard Time': 'Europe/Paris', 'W. Europe Standard Time': 'Europe/Berlin', 'Central Europe Standard Time': 'Europe/Budapest',
    'Central European Standard Time': 'Europe/Warsaw', 'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Atlantic/Reykjavik',
    'E. Europe Standard Time': 'Europe/Chisinau', 'FLE Standard Time': 'Europe/Kiev', 'GTB Standard Time': 'Europe/Bucharest',
    'Russian Standard Time': 'Europe/Moscow', 'Morocco Standard Time': 'Africa/Casablanca', 'W. Central Africa Standard Time': 'Africa/Lagos',
    'Egypt Standard Time': 'Africa/Cairo', 'South Africa Standard Time': 'Africa/Johannesburg', 'Israel Standard Time': 'Asia/Jerusalem',
    'Arabian Standard Time': 'Asia/Dubai', 'India Standard Time': 'Asia/Kolkata', 'China Standard Time': 'Asia/Shanghai',
    'Tokyo Standard Time': 'Asia/Tokyo', 'Korea Standard Time': 'Asia/Seoul', 'Singapore Standard Time': 'Asia/Singapore',
    'AUS Eastern Standard Time': 'Australia/Sydney', 'New Zealand Standard Time': 'Pacific/Auckland', 'UTC': 'UTC', 'Coordinated Universal Time': 'UTC',
    'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver',
    'Pacific Standard Time': 'America/Los_Angeles', 'Atlantic Standard Time': 'America/Halifax', 'Canada Central Standard Time': 'America/Regina',
    'E. South America Standard Time': 'America/Sao_Paulo', 'SA Pacific Standard Time': 'America/Bogota', 'Argentina Standard Time': 'America/Buenos_Aires',
    'Reunion Standard Time': 'Indian/Reunion', 'Mauritius Standard Time': 'Indian/Mauritius', 'SA Western Standard Time': 'America/La_Paz',
    'Hawaiian Standard Time': 'Pacific/Honolulu', 'Tahiti Standard Time': 'Pacific/Tahiti', 'West Pacific Standard Time': 'Pacific/Port_Moresby'
  };
  const tzOk = new Map();
  const dtfCache = new Map();
  function validTz(tz) {
    if (tzOk.has(tz)) return tzOk.get(tz);
    let ok = false;
    try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); ok = true; } catch { ok = false; }
    if (tzOk.size < 200) tzOk.set(tz, ok);
    return ok;
  }
  /* TZID d'un fichier → nom IANA, 'UTC', ou '' (flottant) */
  function resolveTz(tzid) {
    let t = clean(String(tzid || '').replace(/^"|"$/g, ''), 120);
    if (!t) return '';
    if (WIN_TZ[t]) return WIN_TZ[t];
    if (/^(utc|gmt|z|etc\/utc|etc\/gmt)$/i.test(t)) return 'UTC';
    /* « /mozilla.org/20050126_1/Europe/Paris », « /citadel.org/…/Europe/Paris » : on garde Zone/Ville */
    const m = t.match(/([A-Za-z]+\/[A-Za-z_+-]+(?:\/[A-Za-z_+-]+)?)$/);
    if (m && validTz(m[1])) return m[1];
    if (/^[A-Za-z_]+$/.test(t) && validTz(t)) return t;
    /* Outlook : « (UTC+01:00) Bruxelles, Copenhague, Madrid, Paris » */
    if (/paris|bruxelles|brussels|madrid|copenhag/i.test(t)) return 'Europe/Paris';
    if (/amsterdam|berlin|rome|stockholm|vienne|vienna/i.test(t)) return 'Europe/Berlin';
    if (/london|londres|dublin|lisbon|lisbonne/i.test(t)) return 'Europe/London';
    return '';
  }
  function dtf(tz) {
    let f = dtfCache.get(tz);
    if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); dtfCache.set(tz, f); }
    return f;
  }
  /* décalage (ms) du fuseau à l'instant t */
  const offCache = new Map();   // « fuseau|heure » → décalage : formatToParts est coûteux, et le décalage ne change qu'aux changements d'heure (pile à l'heure)
  function tzOffset(t, tz) {
    const ck = tz + '|' + Math.floor(t / 3600000);
    const hit = offCache.get(ck); if (hit !== undefined) return hit;
    const v = tzOffsetRaw(t, tz);
    if (offCache.size > 50000) offCache.clear();
    offCache.set(ck, v);
    return v;
  }
  function tzOffsetRaw(t, tz) {
    const p = {}; for (const x of dtf(tz).formatToParts(new Date(t))) p[x.type] = x.value;
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return asUtc - Math.floor(t / 1000) * 1000;
  }
  /* heure murale [a, m, j, h, min, s] dans un fuseau → instant (ms) */
  function toInstant(w, tz) {
    if (tz === 'UTC') return Date.UTC(w[0], w[1] - 1, w[2], w[3], w[4], w[5]);
    if (!tz) return new Date(w[0], w[1] - 1, w[2], w[3], w[4], w[5]).getTime();
    const guess = Date.UTC(w[0], w[1] - 1, w[2], w[3], w[4], w[5]);
    const o1 = tzOffset(guess, tz); let t = guess - o1;
    const o2 = tzOffset(t, tz); if (o2 !== o1) t = guess - o2;
    return t;
  }
  /* jours « calendaires » numérotés (indépendants du fuseau) */
  const dayNum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  const fromDayNum = n => { const d = new Date(n * DAY); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
  const wdOf = n => (new Date(n * DAY).getUTCDay() + 6) % 7;   // 0 = lundi
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pad2 = n => String(n).padStart(2, '0');
  const ymdLocal = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

  /* ---------------- analyse ---------------- */
  /* ligne « NOM;PARAM=x;PARAM="a:b":valeur » → { name, params, value } (les « : » entre guillemets ne comptent pas) */
  function parseLine(line) {
    let q = false, i = 0;
    for (; i < line.length; i++) { const c = line[i]; if (c === '"') q = !q; else if (c === ':' && !q) break; }
    if (i >= line.length) return null;
    const head = line.slice(0, i), value = line.slice(i + 1);
    const parts = []; let cur = ''; q = false;
    for (const c of head) { if (c === '"') q = !q; if (c === ';' && !q) { parts.push(cur); cur = ''; } else cur += c; }
    parts.push(cur);
    const name = parts.shift().trim().toUpperCase();
    if (!/^[A-Z0-9-]{1,60}$/.test(name)) return null;
    const params = {};
    for (const p of parts) { const k = p.indexOf('='); if (k > 0) params[p.slice(0, k).trim().toUpperCase()] = p.slice(k + 1).replace(/^"|"$/g, ''); }
    return { name, params, value };
  }
  /* valeur de date : { date: true, w } (journée) ou { w, tz } (heure) */
  function parseDate(value, params) {
    const v = String(value || '').trim();
    let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m) { const w = [+m[1], +m[2], +m[3], 0, 0, 0]; return okWall(w) ? { date: true, w } : null; }
    m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
    if (!m) return null;
    const w = [+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0)];
    if (!okWall(w)) return null;
    const tz = m[7] ? 'UTC' : resolveTz(params && params.TZID);
    if (params && params.VALUE === 'DATE') return { date: true, w: [w[0], w[1], w[2], 0, 0, 0] };
    return { w, tz };
  }
  const okWall = w => w[0] >= 1900 && w[0] <= 2200 && w[1] >= 1 && w[1] <= 12 && w[2] >= 1 && w[2] <= daysInMonth(w[0], w[1]) && w[3] <= 24 && w[4] <= 59 && w[5] <= 60;
  function parseDuration(v) {
    const m = String(v || '').trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
    if (!m) return null;
    const ms = (((+m[2] || 0) * 7 + (+m[3] || 0)) * DAY) + ((+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) * 1000;
    return m[1] === '-' ? 0 : ms;
  }
  const WD = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 };
  function parseRrule(v) {
    const r = {};
    for (const kv of String(v || '').split(';')) { const k = kv.indexOf('='); if (k > 0) r[kv.slice(0, k).trim().toUpperCase()] = kv.slice(k + 1).trim(); }
    const freq = String(r.FREQ || '').toUpperCase();
    if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;
    const out = { freq, interval: Math.min(1000, Math.max(1, parseInt(r.INTERVAL, 10) || 1)) };
    if (r.COUNT) { const c = parseInt(r.COUNT, 10); if (c > 0) out.count = Math.min(c, 5000); }   // revue sécurité : 5 000 au plus
    if (r.UNTIL) { const u = parseDate(r.UNTIL, {}); if (u) out.until = u; }
    if (r.BYDAY) {
      const l = [];
      for (const t of r.BYDAY.split(',')) { const m = t.trim().toUpperCase().match(/^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/); if (m) l.push({ n: m[1] ? parseInt(m[1], 10) : 0, wd: WD[m[2]] }); }
      const seen = new Set(), u = l.filter(b => { const k = b.n + ':' + b.wd; if (seen.has(k)) return false; seen.add(k); return true; });   // dédoublonné
      if (u.length) out.byday = u.slice(0, 14);
    }
    if (r.BYMONTHDAY) { const l = r.BYMONTHDAY.split(',').map(x => parseInt(x, 10)).filter(x => x && x >= -31 && x <= 31); if (l.length) out.bymonthday = l.slice(0, 31); }
    if (r.BYMONTH) { const l = r.BYMONTH.split(',').map(x => parseInt(x, 10)).filter(x => x >= 1 && x <= 12); if (l.length) out.bymonth = l.slice(0, 12); }
    return out;
  }
  /* empreinte courte (FNV-1a 32 bits, base 36) */
  function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }

  /* texte .ics → { name, events, skipped } ; lève une Error lisible si ce n'est pas un calendrier */
  function parse(text, opts) {
    const o = opts || {};
    let src = String(text == null ? '' : text);
    if (src.length > MAX_BYTES) throw new Error('Calendrier trop volumineux (3 Mo au plus).');
    src = src.replace(/^﻿/, '');
    if (!/^\s*BEGIN:VCALENDAR/i.test(src)) throw new Error('Ce fichier n’est pas un calendrier iCal (.ics).');
    /* dépliage : une ligne qui commence par une espace ou une tabulation continue la précédente */
    const raw = src.split(/\r\n|\n|\r/);
    const lines = [];
    for (const l of raw) { if ((l[0] === ' ' || l[0] === '\t') && lines.length) lines[lines.length - 1] += l.slice(1); else lines.push(l); }
    const stack = [];
    let calName = '', cur = null, skipped = 0;
    const vevents = [];
    for (const l of lines) {
      if (!l) continue;
      const p = parseLine(l); if (!p) continue;
      if (p.name === 'BEGIN') { const c = p.value.trim().toUpperCase(); stack.push(c); if (c === 'VEVENT' && stack.length === 2 && stack[0] === 'VCALENDAR') cur = { props: [] }; if (stack.length > 20) break; continue; }
      if (p.name === 'END') {
        const c = p.value.trim().toUpperCase();
        if (c === 'VEVENT' && cur && stack[stack.length - 1] === 'VEVENT') { if (vevents.length < MAX_EVENTS * 2) vevents.push(cur); cur = null; }
        const k = stack.lastIndexOf(c); if (k >= 0) stack.length = k;
        continue;
      }
      if (cur && stack[stack.length - 1] === 'VEVENT') { if (cur.props.length < 400) cur.props.push(p); }
      else if (stack.length === 1 && p.name === 'X-WR-CALNAME' && !calName) calName = clean(unescapeText(p.value), 60);
    }
    const subId = /^[\w-]{1,40}$/.test(o.subId || '') ? o.subId : 'tmp';
    const masters = new Map(), overrides = [], out = [];
    const seen = new Set();
    for (const ve of vevents) {
      let e;
      try { e = readEvent(ve.props); } catch { e = null; }
      if (!e) { skipped++; continue; }
      if (e.cancelled && !e.rid) continue;
      if (e.rid) { overrides.push(e); continue; }
      let key = e.uid || ('noid-' + out.length);
      if (masters.has(key)) key += '#' + out.length;   // UID en double (fichier mal formé) : deux événements distincts
      e.key = key; masters.set(key, e); out.push(e);
    }
    /* RECURRENCE-ID : l'occurrence d'origine est retirée de la série, la version modifiée devient un événement simple */
    for (const ov of overrides) {
      const m = masters.get(ov.uid);
      if (m) { if (ov.rid.date) m.exDays.push(dayNum(ov.rid.w[0], ov.rid.w[1], ov.rid.w[2])); else { m.exMs.push(toInstant(ov.rid.w, ov.rid.tz || m.tz)); m.exDays.push(-1 - dayNum(ov.rid.w[0], ov.rid.w[1], ov.rid.w[2])); } }
      if (ov.cancelled) continue;
      ov.rrule = null; ov.key = (ov.uid || 'noid') + '|' + ov.ridRaw;
      out.push(ov);
    }
    const events = [];
    for (const e of out) {
      if (events.length >= MAX_EVENTS) { skipped++; continue; }
      let id = 'x:' + subId + ':' + hash(e.key);
      while (seen.has(id)) id += 'b';
      seen.add(id);
      if (e.rrule && e.rrule.count) e.rrule.endDay = countEnd(e);   // fin de série calculée une fois (null : trop coûteuse)
      events.push({ id, title: e.title, lieu: e.lieu, desc: e.desc, allDay: e.allDay, w: e.w, tz: e.tz, dur: e.dur, rrule: e.rrule, exMs: e.exMs.slice(0, 2000), exDays: e.exDays.slice(0, 2000) });
    }
    return { name: calName, events, skipped };
  }
  /* VEVENT → événement intermédiaire, ou null s'il est inutilisable */
  function readEvent(props) {
    const get = n => props.find(p => p.name === n);
    const ds = get('DTSTART'); if (!ds) return null;
    const s = parseDate(ds.value, ds.params); if (!s) return null;
    const e = { uid: clean(get('UID') ? get('UID').value : '', 300), title: '', lieu: '', desc: '', allDay: !!s.date, w: s.w, tz: s.date ? '' : s.tz, dur: 0, rrule: null, exMs: [], exDays: [], rid: null, ridRaw: '', cancelled: false };
    const st = get('STATUS'); if (st && /^CANCELLED$/i.test(st.value.trim())) e.cancelled = true;
    const t = get('SUMMARY'); e.title = clean(t ? unescapeText(t.value) : '', 200);
    const loc = get('LOCATION'); e.lieu = clean(loc ? unescapeText(loc.value) : '', 200);
    const d = get('DESCRIPTION'); e.desc = clean(d ? unescapeText(d.value).replace(/<[^>]{0,200}>/g, ' ') : '', 300, true);   // revue juridique : minimisation (300 caractères)
    const de = get('DTEND'), du = get('DURATION');
    if (de) {
      const en = parseDate(de.value, de.params);
      if (en) {
        if (e.allDay) e.dur = Math.max(1, dayNum(en.w[0], en.w[1], en.w[2]) - dayNum(s.w[0], s.w[1], s.w[2]));
        else e.dur = Math.max(0, (en.date ? toInstant([en.w[0], en.w[1], en.w[2], 0, 0, 0], e.tz) : toInstant(en.w, en.tz)) - toInstant(e.w, e.tz));
      }
    } else if (du) { const ms = parseDuration(du.value); if (ms != null) e.dur = e.allDay ? Math.max(1, Math.round(ms / DAY)) : ms; }
    if (e.allDay && !e.dur) e.dur = 1;
    if (!e.allDay) e.dur = Math.min(e.dur, 366 * DAY);
    else e.dur = Math.min(e.dur, 366);
    const rr = get('RRULE'); if (rr) e.rrule = parseRrule(rr.value);
    for (const p of props) {
      if (p.name !== 'EXDATE') continue;
      for (const v of p.value.split(',').slice(0, 500)) {
        const x = parseDate(v, p.params); if (!x) continue;
        if (x.date) e.exDays.push(dayNum(x.w[0], x.w[1], x.w[2]));
        else { e.exMs.push(toInstant(x.w, x.tz)); e.exDays.push(-1 - dayNum(x.w[0], x.w[1], x.w[2])); }
      }
    }
    const rid = get('RECURRENCE-ID');
    if (rid) { const r = parseDate(rid.value, rid.params); if (r) { e.rid = r; e.ridRaw = clean(rid.value, 40); } }
    return e;
  }

  /* ---------------- expansion ---------------- */
  /* 1.66.0 (revue sécurité) : budget de calcul. Une règle pathologique (DTSTART en 1900, BYDAY partout, COUNT énorme) ne doit
     pas geler l'interface : au plus EXPAND_BUDGET dates candidates par appel à expand() (toutes séries confondues) et
     SERIES_BUDGET par série ; au-delà, la série est écartée (marquée _skip, plus recalculée). */
  const EXPAND_BUDGET = 200000, SERIES_BUDGET = 60000;
  class Budget extends Error {}
  class Full extends Error {}
  const MAX_TOTAL_OCC = 20000;   // occurrences par appel (toutes séries) : au-delà, la vue est de toute façon illisible
  /* jours du mois (y, m) retenus par la règle (BYDAY avec ou sans rang, BYMONTHDAY, sinon le jour de DTSTART) —
     arithmétique sur le jour de semaine du 1er (pas de balayage jour par jour) */
  const mdCache = new Map();   // résultats mémorisés (règle, mois) : beaucoup de séries partagent la même règle
  function monthDays(y, m, rr, d0) {
    if (rr._k === undefined && rr !== null) { try { Object.defineProperty(rr, '_k', { value: JSON.stringify([rr.byday || 0, rr.bymonthday || 0]), enumerable: false }); } catch { /* objet gelé */ } }
    const ck = (rr._k || JSON.stringify([rr.byday || 0, rr.bymonthday || 0])) + y + '-' + m + '-' + d0;
    let r = mdCache.get(ck);
    if (!r) { r = monthDaysRaw(y, m, rr, d0); if (mdCache.size > 20000) mdCache.clear(); mdCache.set(ck, r); }
    return r;
  }
  function monthDaysRaw(y, m, rr, d0) {
    const dim = daysInMonth(y, m), w1 = wdOf(dayNum(y, m, 1));
    if (rr.byday) {
      const set = new Set();
      for (const b of rr.byday) {
        const f = 1 + ((b.wd - w1 + 7) % 7);               // premier jour du mois qui tombe ce jour de semaine
        const cnt = Math.floor((dim - f) / 7) + 1;          // nombre de ces jours dans le mois
        if (!b.n) for (let k = 0; k < cnt; k++) set.add(f + 7 * k);
        else { const idx = b.n > 0 ? b.n - 1 : cnt + b.n; if (idx >= 0 && idx < cnt) set.add(f + 7 * idx); }
      }
      let l = [...set];
      if (rr.bymonthday) l = l.filter(x => rr.bymonthday.some(md => (md > 0 ? md : dim + md + 1) === x));
      return l.sort((a, b) => a - b);
    }
    if (rr.bymonthday) return [...new Set(rr.bymonthday.map(md => (md > 0 ? md : dim + md + 1)).filter(x => x >= 1 && x <= dim))].sort((a, b) => a - b);
    return d0 <= dim ? [d0] : [];
  }
  /* parcours d'une série PAR PÉRIODE (jour, semaine, mois ou année) : `period(liste de jours triés)` renvoie false pour
     arrêter. `startAt` : jour à partir duquel on peut sauter (pas de COUNT à respecter) ; `toDay` : dernier jour utile ;
     `tick()` compte le budget */
  function walk(ev, rr, startAt, toDay, period, tick) {
    const startDay = dayNum(ev.w[0], ev.w[1], ev.w[2]);
    const iv = rr.interval, [y0, m0, d0] = ev.w;
    const LOOP = 20000;
    if (rr.freq === 'DAILY') {
      let k = startAt > startDay ? Math.floor((startAt - startDay) / iv) : 0;
      for (let i = 0; i < LOOP; i++, k++) {
        const dn = startDay + k * iv; tick();
        if (dn > toDay) return;
        if (rr.byday && !rr.byday.some(b => b.wd === wdOf(dn))) continue;
        if (!period([dn])) return;
      }
    } else if (rr.freq === 'WEEKLY') {
      const wk0 = startDay - wdOf(startDay);
      const wds = rr.byday ? [...new Set(rr.byday.map(b => b.wd))].sort((a, b) => a - b) : [wdOf(startDay)];
      let k = startAt > wk0 + 7 ? Math.floor((startAt - wk0) / (7 * iv)) : 0;
      for (let i = 0; i < LOOP; i++, k++) {
        const wk = wk0 + k * 7 * iv; tick();
        if (wk > toDay) return;
        if (!period(wds.map(wd => wk + wd))) return;
      }
    } else {
      /* MONTHLY / YEARLY : par mois ou par année */
      const monthly = rr.freq === 'MONTHLY';
      let k = 0;
      if (startAt > startDay) {
        const f = fromDayNum(startAt);
        const diff = monthly ? (f[0] - y0) * 12 + (f[1] - m0) : f[0] - y0;
        if (diff > 1) k = Math.floor((diff - 1) / iv);
      }
      /* YEARLY sans BYDAY / BYMONTHDAY : même jour du même mois (29 février : les années bissextiles seulement) */
      const yrr = monthly || rr.byday || rr.bymonthday ? rr : {};
      for (let i = 0; i < LOOP; i++, k++) {
        const months = [];
        if (monthly) { const mi = (m0 - 1) + k * iv; months.push([y0 + Math.floor(mi / 12), (mi % 12) + 1]); }
        else { const y = y0 + k * iv; for (const mm of (rr.bymonth || [m0])) months.push([y, mm]); months.sort((a, b) => a[1] - b[1]); }
        tick();
        if (dayNum(months[0][0], months[0][1], 1) > toDay) return;
        const list = [];
        for (const [y, mm] of months) { const b = dayNum(y, mm, 1) - 1; for (const d of monthDays(y, mm, yrr, d0)) list.push(b + d); }
        if (!period(list)) return;
      }
    }
  }
  /* fin d'une série (UNTIL en jour / instant) */
  function seriesBounds(ev, rr) {
    let untilDay = Infinity, untilMs = Infinity;
    if (rr.until) { if (rr.until.date) untilDay = dayNum(rr.until.w[0], rr.until.w[1], rr.until.w[2]); else untilMs = toInstant(rr.until.w, rr.until.tz || ev.tz); }
    if (ev.allDay && untilMs !== Infinity) { const u = new Date(untilMs); untilDay = Math.min(untilDay, dayNum(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate())); untilMs = Infinity; }
    return { untilDay, untilMs };
  }
  /* série avec COUNT : dernier jour calculé UNE fois (à l'analyse), stocké dans rr.endDay — l'expansion saute ensuite
     directement à la fenêtre affichée au lieu de recompter depuis DTSTART. Compté par période entière (pas jour par jour).
     null si le budget est dépassé. */
  function countEnd(ev) {
    const rr = ev.rrule; if (!rr || !rr.count) return undefined;
    const startDay = dayNum(ev.w[0], ev.w[1], ev.w[2]);
    const { untilDay, untilMs } = seriesBounds(ev, rr);
    const okMs = dn => untilMs === Infinity || toInstant([...fromDayNum(dn), ev.w[3], ev.w[4], ev.w[5]], ev.tz) <= untilMs;
    if (rr.freq === 'DAILY' && !rr.byday) {
      let last = Math.min(startDay + (rr.count - 1) * rr.interval, untilDay);
      if (untilMs !== Infinity) { let i = 0; while (last > startDay && !okMs(last) && i++ < 400) last -= rr.interval; }
      return last;
    }
    let seq = 0, last = startDay, n = 0;
    try {
      walk(ev, rr, startDay, untilDay, list => {
        let l = list.filter(dn => dn >= startDay && dn <= untilDay);
        if (untilMs !== Infinity) l = l.filter(okMs);
        if (l.length < list.filter(dn => dn >= startDay).length) { if (l.length) last = l[Math.min(l.length, rr.count - seq) - 1]; return false; }   // fin par UNTIL
        if (!l.length) return true;
        if (seq + l.length >= rr.count) { last = l[rr.count - seq - 1]; return false; }
        seq += l.length; last = l[l.length - 1];
        return true;
      }, () => { if (++n > SERIES_BUDGET) throw new Budget(); });
    } catch (e) { if (e instanceof Budget) return null; throw e; }
    return last;
  }
  /* occurrences d'un événement normalisé qui touchent [from, to] (Date) */
  function expandEvent(ev, from, to, view, out, tick) {
    const fromMs = +from, toMs = +to;
    const startDay = dayNum(ev.w[0], ev.w[1], ev.w[2]);
    const exMs = ev._exMs || (ev._exMs = new Set(ev.exMs || []));
    const exDays = ev._exDays || (ev._exDays = new Set(ev.exDays || []));
    const spanDays = ev.allDay ? ev.dur : Math.ceil(ev.dur / DAY) + 1;
    let n = 0;
    /* une date candidate (numéro de jour) → occurrence(s) ; renvoie false pour arrêter */
    const emit = dn => {
      const [y, m, d] = fromDayNum(dn);
      let s, e;
      if (ev.allDay) {
        if (exDays.has(dn) || exDays.has(-1 - dn)) return true;
        s = new Date(y, m - 1, d); e = new Date(y, m - 1, d + ev.dur);
      } else {
        const t = toInstant([y, m, d, ev.w[3], ev.w[4], ev.w[5]], ev.tz);
        if (exMs.has(t) || exDays.has(dn)) return true;
        s = new Date(t); e = new Date(t + ev.dur);
      }
      if (+s > toMs) return false;
      if (+e <= fromMs && !(+e === +s && +s >= fromMs)) return true;
      if (!ev.allDay && ev.dur < DAY) { out.push({ ev: view, start: s, end: e, key: ymdLocal(s), allDay: false }); n++; return n < MAX_OCC; }
      /* journée entière ou événement de 24 h et plus : une occurrence « journée » par jour couvert */
      const last = new Date(+e - 1);
      for (let c = new Date(s.getFullYear(), s.getMonth(), s.getDate()), k = 0; c <= last && k < 400; c.setDate(c.getDate() + 1), k++) {
        const cs = new Date(c), ce = new Date(c.getFullYear(), c.getMonth(), c.getDate() + 1);
        if (+ce <= fromMs || +cs > toMs) continue;
        out.push({ ev: view, start: cs, end: ce, key: ymdLocal(cs), allDay: true, part: { first: +cs <= +s, last: +ce >= +e } });
        if (++n >= MAX_OCC) return false;
      }
      return true;
    };
    const rr = ev.rrule;
    if (!rr) { emit(startDay); return; }
    let { untilDay, untilMs } = seriesBounds(ev, rr);
    if (rr.count) {
      if (rr.endDay === undefined) rr.endDay = countEnd(ev);     // ancien cache : calculé une fois ici
      if (rr.endDay === null) { ev._skip = true; return; }       // série trop coûteuse : écartée
      untilDay = Math.min(untilDay, rr.endDay);                  // COUNT devient une date de fin : on peut sauter
    }
    const toDay = dayNum(to.getFullYear(), to.getMonth() + 1, to.getDate()) + 1;
    const fromDay = dayNum(from.getFullYear(), from.getMonth() + 1, from.getDate()) - spanDays - 1;
    if (fromDay > untilDay) return;
    const cand = dn => {
      tick();
      if (dn < startDay) return true;
      if (dn > untilDay || dn > toDay) return false;
      if (untilMs !== Infinity && toInstant([...fromDayNum(dn), ev.w[3], ev.w[4], ev.w[5]], ev.tz) > untilMs) return false;
      if (dn < fromDay) return true;
      return emit(dn);
    };
    walk(ev, rr, fromDay, Math.min(toDay, untilDay), list => { for (const dn of list) if (!cand(dn)) return false; return true; }, tick);
  }
  /* liste d'événements normalisés → occurrences triées (budget global de EXPAND_BUDGET candidats par appel) */
  function expand(events, from, to, viewOf) {
    const out = [];
    let spent = 0;
    for (const ev of events || []) {
      if (!ev || ev._skip) continue;
      const mark = out.length; let own = 0;
      const tick = () => { if (out.length >= MAX_TOTAL_OCC) throw new Full(); if (++spent > EXPAND_BUDGET || ++own > SERIES_BUDGET) throw new Budget(); };
      try { expandEvent(ev, from, to, viewOf ? viewOf(ev) : ev, out, tick); }
      catch (e) {
        if (e instanceof Full) { out.length = Math.min(out.length, MAX_TOTAL_OCC); break; }
        out.length = mark; if (e instanceof Budget) { if (own > SERIES_BUDGET) ev._skip = true; if (spent > EXPAND_BUDGET) break; }   // série trop coûteuse : écartée ; budget global épuisé : on s'arrête là
      }
    }
    return out.sort((a, b) => a.start - b.start);
  }
  const core = { ICAL_HOSTS, ICAL_ICLOUD, MAX_BYTES, MAX_EVENTS, MAX_OCC, MAX_TOTAL_OCC, normalizeUrl, hostAllowed, serviceOf, parse, expand, resolveTz, toInstant, clean };
  if (typeof module === 'object' && module.exports) module.exports = core;
  if (typeof document === 'undefined' || !root) return;

  /* ============================================================
     Partie navigateur : abonnements, cache, actualisation, fenêtres
     ============================================================ */
  const A = () => root.AlixoApp;
  const H = () => root.AlixoAgendaHost;   // app.js : rafraîchir les vues, ouvrir l'éditeur d'événement
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const PALETTE = ['#3d6bb5', '#2f7d68', '#b3762a', '#a8556f', '#7a6852', '#33658a', '#8c4351', '#6b6b6b'];
  const safeColor = (c, i) => (typeof c === 'string' && root.AlixoSanitize && AlixoSanitize.color(c)) || PALETTE[(i || 0) % PALETTE.length];
  const ID_RE = /^[\w-]{1,40}$/;
  const REFRESH_MS = 30 * 60000, MIN_GAP_MS = 15 * 60000;
  const suffix = () => { try { return root.AlixoAuth && AlixoAuth.storageSuffix ? AlixoAuth.storageSuffix() : ''; } catch { return ''; } };
  const LOCAL_KEY = () => 'alixo.ical.local' + suffix();
  const newId = () => 'cs_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  /* --- abonnements : relus et REVALIDÉS à chaque lecture (les réglages distants sont copiés tels quels) --- */
  function readLocal() { try { const l = JSON.parse(localStorage.getItem(LOCAL_KEY()) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
  function writeLocal(l) { try { localStorage.setItem(LOCAL_KEY(), JSON.stringify(l)); } catch { /* stockage plein */ } }
  function validSub(s, i, file) {
    if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !ID_RE.test(s.id)) return null;
    const o = { id: s.id, name: clean(s.name, 60) || 'Calendrier', color: safeColor(s.color, i), on: s.on !== false, file: !!file };
    if (!file) { const n = normalizeUrl(s.url); if (!n.ok) return null; o.url = n.url; o.service = serviceOf(n.url); }
    return o;
  }
  function settingsSubs() { const st = A() && A().state && A().state.settings; return st && Array.isArray(st.calSubs) ? st.calSubs : []; }
  function subs() {
    const out = [], ids = new Set();
    settingsSubs().forEach((s, i) => { const v = validSub(s, i, false); if (v && !ids.has(v.id) && out.length < MAX_SUBS) { ids.add(v.id); out.push(v); } });
    readLocal().forEach((s, i) => { const v = validSub(s, i + out.length, true); if (v && !ids.has(v.id) && out.length < MAX_SUBS) { ids.add(v.id); out.push(v); } });
    return out;
  }
  /* écriture : on repart de la liste validée (une entrée forgée ne survit pas à une modification) */
  function writeSubs(list) {
    const app = A(); if (!app || !app.state) return;
    const remote = list.filter(s => !s.file).map(s => ({ id: s.id, name: s.name, url: s.url, color: s.color, on: s.on }));
    if (!app.state.settings) app.state.settings = {};
    if (remote.length) app.state.settings.calSubs = remote; else delete app.state.settings.calSubs;
    writeLocal(list.filter(s => s.file).map(s => ({ id: s.id, name: s.name, color: s.color, on: s.on })));
    if (app.save) app.save();
  }

  /* --- cache IndexedDB --- */
  let dbp = null, dbName = '';
  function db() {
    const name = 'alixo-ical' + suffix();
    if (dbp && dbName === name) return dbp;
    dbName = name;
    dbp = new Promise((res, rej) => {
      let r; try { r = indexedDB.open(name, 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => r.result.createObjectStore('subs');
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); dbp = null; }; res(d); };   // effacement (déconnexion) : on libère la base
      r.onerror = () => rej(r.error);
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction('subs', mode); const rq = fn(t.objectStore('subs')); t.oncomplete = () => res(rq ? rq.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  }
  const cache = new Map();          // id → { fetchedAt, etag, events, error, name }
  let loaded = false, version = 0;
  const memo = new Map();
  async function loadCache() {
    try {
      const keys = await idb('readonly', s => s.getAllKeys());
      for (const k of keys || []) { const v = await idb('readonly', s => s.get(k)); if (v && typeof v === 'object' && Array.isArray(v.events)) cache.set(String(k), v); }
    } catch (e) { console.warn('Calendriers : cache illisible', e && e.message); }
    loaded = true; changed();
  }
  async function putCache(id, v) { cache.set(id, v); try { await idb('readwrite', s => s.put(v, id)); } catch (e) { console.warn('Calendriers : cache non enregistré', e && e.message); } }
  async function delCache(id) { cache.delete(id); try { await idb('readwrite', s => s.delete(id)); } catch { /* */ } }
  /* purge : entrées du cache sans abonnement (supprimé ici ou sur un autre appareil, autre compte) */
  function purge() { const ids = new Set(subs().map(s => s.id)); for (const k of [...cache.keys()]) if (!ids.has(k)) delCache(k); }

  /* --- occurrences pour les vues (synchrone, mémorisé par fenêtre) --- */
  const views = new Map();   // id d'événement → objet « ev » vu par app.js
  function viewOf(ev, sub) {
    let v = views.get(ev.id);
    if (!v || v._src !== ev || v.color !== sub.color || v.subName !== sub.name) {
      v = { id: ev.id, ext: true, subId: sub.id, subName: sub.name, color: sub.color, title: ev.title, lieu: ev.lieu, desc: ev.desc, allDay: ev.allDay, rec: !!ev.rrule, _src: ev };
      views.set(ev.id, v);
    }
    return v;
  }
  let lastSig = '';
  function occurrences(from, to) {
    if (!(from instanceof Date) || !(to instanceof Date) || isNaN(from) || isNaN(to)) return [];
    const list = subs();
    const sig = list.map(s => s.id + (s.on ? '1' : '0') + s.color + s.name + (s.url || '')).join('|');
    if (sig !== lastSig) { lastSig = sig; version++; memo.clear(); scheduleCheck(); }
    const key = version + '|' + (+from) + '|' + (+to);
    if (memo.has(key)) return memo.get(key);
    const out = [];
    for (const s of list) {
      if (!s.on) continue;
      const c = cache.get(s.id); if (!c || !c.events.length) continue;
      for (const o of expand(c.events, from, to, ev => viewOf(ev, s))) out.push(o);
    }
    if (memo.size > 40) memo.clear();
    memo.set(key, out);
    return out;
  }
  const hasEvents = () => subs().some(s => s.on && cache.get(s.id) && cache.get(s.id).events.length > 0);
  function changed() { version++; memo.clear(); views.clear(); const h = H(); if (h && h.refresh) { try { h.refresh(); } catch (e) { console.error(e); } } renderManager(); }

  /* --- lecture distante --- */
  const ERR = {
    'bad-url': 'Adresse refusée : seuls Google Agenda, iCloud et Outlook sont acceptés.',
    'not-found': 'Calendrier introuvable : l’adresse a peut-être été réinitialisée ou le partage arrêté.',
    'forbidden': 'Accès refusé par le service : vérifiez que le calendrier est bien publié ou partagé.',
    'too-big': 'Calendrier trop volumineux (3 Mo au plus).',
    'not-ics': 'L’adresse ne renvoie pas un calendrier iCal : vérifiez que c’est bien l’adresse au format iCal (.ics).',
    'timeout': 'Le service ne répond pas (délai dépassé). Réessayez plus tard.',
    'redirects': 'Trop de redirections, ou redirection vers un site non autorisé.',
    'network': 'Service injoignable (hors ligne ?).',
    'rate': 'Trop d’actualisations : réessayez dans une heure.',
    'http': 'Le service a répondu par une erreur. Réessayez plus tard.'
  };
  const canSubscribe = () => !!((root.alixoDesktop && alixoDesktop.ical && alixoDesktop.ical.fetch) || (root.AlixoCloud && AlixoCloud.enabled && AlixoCloud.billing && AlixoCloud.billing.ready && AlixoCloud.billing.ready() && AlixoCloud.billing.ical));
  async function fetchText(url, etag) {
    if (root.alixoDesktop && alixoDesktop.ical && alixoDesktop.ical.fetch) {
      const r = await alixoDesktop.ical.fetch(url, etag || '');
      if (!r || !r.ok) throw new Error(ERR[r && r.error] || ERR.http);
      return r;
    }
    if (root.AlixoCloud && AlixoCloud.enabled && AlixoCloud.billing && AlixoCloud.billing.ical) {
      const r = await AlixoCloud.billing.ical(url, etag || '');
      return { ok: true, text: r && r.text, etag: r && r.etag, notModified: !!(r && r.notModified) };
    }
    throw new Error('Sur le web, l’abonnement à un calendrier demande un compte Alixo. Vous pouvez importer un fichier .ics.');
  }
  const inflight = new Map();
  /* actualise un abonnement ; force : ignore le délai minimal de 15 min */
  function refresh(id, force) {
    if (inflight.has(id)) return inflight.get(id);
    const s = subs().find(x => x.id === id);
    if (!s || s.file) return Promise.resolve(false);
    const c = cache.get(id);
    if (!force && c && c.fetchedAt && Date.now() - c.fetchedAt < MIN_GAP_MS) return Promise.resolve(false);
    const p = (async () => {
      try {
        const r = await fetchText(s.url, c && c.events.length ? c.etag : '');
        if (r.notModified && c) { await putCache(id, Object.assign({}, c, { fetchedAt: Date.now(), error: '' })); return true; }
        const parsed = parse(r.text, { subId: id });
        await putCache(id, { fetchedAt: Date.now(), etag: typeof r.etag === 'string' ? r.etag.slice(0, 200) : '', events: parsed.events, name: parsed.name, skipped: parsed.skipped, error: '' });
        return true;
      } catch (e) {
        const msg = clean(e && e.message, 300) || ERR.http;
        await putCache(id, Object.assign({ events: [] }, c || {}, { fetchedAt: Date.now(), error: msg }));
        return false;
      } finally { inflight.delete(id); changed(); }
    })();
    inflight.set(id, p);
    return p;
  }
  async function refreshAll(force) {
    if (!loaded) return;
    purge();
    for (const s of subs()) if (!s.file && s.on) await refresh(s.id, force);
  }
  let checkTm = 0;
  function scheduleCheck() { if (!loaded) return; clearTimeout(checkTm); checkTm = setTimeout(() => { purge(); for (const s of subs()) if (!s.file && s.on && !cache.has(s.id)) refresh(s.id, false); }, 1500); }

  /* --- import d'un fichier .ics (sur cet appareil seulement) --- */
  async function importFile(file) {
    if (!file) return null;
    if (file.size > MAX_BYTES) throw new Error('Fichier trop volumineux (3 Mo au plus).');
    if (subs().length >= MAX_SUBS) throw new Error('10 calendriers au plus : supprimez-en un d’abord.');
    const text = await file.text();
    const id = newId();
    const parsed = parse(text, { subId: id });
    if (!parsed.events.length) throw new Error('Aucun événement lisible dans ce fichier.');
    const name = parsed.name || clean(String(file.name || '').replace(/\.ics$/i, ''), 60) || 'Calendrier importé';
    const list = subs();
    list.push({ id, name, color: PALETTE[list.length % PALETTE.length], on: true, file: true });
    await putCache(id, { fetchedAt: Date.now(), etag: '', events: parsed.events, name: parsed.name, skipped: parsed.skipped, error: '', imported: true });
    writeSubs(list); changed();
    return { id, name, count: parsed.events.length, skipped: parsed.skipped };
  }
  function addUrl(url, name) {
    const n = normalizeUrl(url); if (!n.ok) throw new Error(n.error);
    const list = subs();
    if (list.length >= MAX_SUBS) throw new Error('10 calendriers au plus : supprimez-en un d’abord.');
    if (list.some(s => s.url === n.url)) throw new Error('Ce calendrier est déjà ajouté.');
    const id = newId();
    list.push({ id, name: clean(name, 60) || serviceOf(n.url) || 'Calendrier', url: n.url, color: PALETTE[list.length % PALETTE.length], on: true });
    writeSubs(list);
    return refresh(id, true).then(ok => ({ id, ok }));
  }
  function updateSub(id, patch) {
    const list = subs(); const s = list.find(x => x.id === id); if (!s) return;
    if ('on' in patch) s.on = !!patch.on;
    if ('color' in patch) s.color = safeColor(patch.color);
    if ('name' in patch) s.name = clean(patch.name, 60) || s.name;
    writeSubs(list); changed();
  }
  async function removeSub(id) {
    writeSubs(subs().filter(x => x.id !== id));
    await delCache(id); changed();
  }

  /* --- fiche d'un événement (lecture seule) --- */
  function findEvent(id) {
    for (const s of subs()) { const c = cache.get(s.id); if (!c) continue; const ev = c.events.find(e => e.id === id); if (ev) return { ev, sub: s }; }
    return null;
  }
  const fmtDay = d => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
  const fmtHm = d => pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  const REP = { DAILY: 'Chaque jour', WEEKLY: 'Chaque semaine', MONTHLY: 'Chaque mois', YEARLY: 'Chaque année' };
  function showDetail(id, el) {
    const f = findEvent(String(id || '')); const app = A();
    if (!f || !app || !app.showPopover) return;
    const { ev, sub } = f;
    /* occurrence cliquée : jour porté par l'élément (case, colonne, section), sinon la prochaine */
    const host = el && el.closest && el.closest('[data-evday], [data-day], [data-tgcol], [data-tgday], [data-date]');
    const dk = host ? (host.dataset.evday || host.dataset.day || host.dataset.tgcol || host.dataset.tgday || host.dataset.date) : '';
    let occ = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dk)) { const [y, m, d] = dk.split('-').map(Number); occ = expand([ev], new Date(y, m - 1, d), new Date(y, m - 1, d, 23, 59, 59, 999)).find(o => o.key === dk) || null; }
    /* sinon : la prochaine dans les 60 jours, sinon la première de la série (jour de DTSTART) — fenêtres bornées */
    if (!occ) { const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate()); occ = expand([ev], t, new Date(t.getFullYear(), t.getMonth(), t.getDate() + 60))[0] || null; }
    if (!occ) { const s0 = new Date(ev.w[0], ev.w[1] - 1, ev.w[2]); occ = expand([ev], s0, new Date(ev.w[0], ev.w[1] - 1, ev.w[2] + 2))[0] || null; }
    let when = '';
    if (occ) {
      if (ev.allDay) { const s = new Date(occ.start); const st = ev.w; const s0 = new Date(st[0], st[1] - 1, st[2]); const len = ev.dur; when = len > 1 ? `Du ${fmtDay(s0)} au ${fmtDay(new Date(st[0], st[1] - 1, st[2] + len - 1))} · journée entière` : `${fmtDay(s)} · journée entière`; }
      else if (ev.dur >= DAY) { const s = new Date(occ.start); when = `À partir du ${fmtDay(s)}`; }
      else when = `${fmtDay(occ.start)} · ${fmtHm(occ.start)}–${fmtHm(occ.end)}`;
    }
    const rep = ev.rrule ? (ev.rrule.interval > 1 ? `Répété (tous les ${ev.rrule.interval} ${({ DAILY: 'jours', WEEKLY: 'semaines', MONTHLY: 'mois', YEARLY: 'ans' })[ev.rrule.freq]})` : REP[ev.rrule.freq]) : '';
    const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: innerWidth / 2 - 160, top: innerHeight / 3, bottom: innerHeight / 3 };
    app.showPopover(`<div class="icd" style="--ec:${esc(sub.color)}">
        <div class="icd-cal"><i aria-hidden="true"></i><span></span><em>Lecture seule</em></div>
        <h4 class="icd-title"></h4>
        <div class="icd-when"></div>
        <div class="icd-rep" ${rep ? '' : 'hidden'}></div>
        <div class="icd-lieu" ${ev.lieu ? '' : 'hidden'}></div>
        <div class="icd-desc" ${ev.desc ? '' : 'hidden'}></div>
        <div class="po-hint">Pour le modifier, passez par ${esc(sub.file ? 'l’application d’origine puis réimportez le fichier' : (sub.service || 'le service d’origine'))}. « Copier dans mon agenda » crée un événement Alixo indépendant (sans répétition).</div>
        <div class="po-row icd-acts"><button type="button" class="cta ghost small" data-icd="close">Fermer</button><button type="button" class="cta small" data-icd="copy">Copier dans mon agenda</button></div>
      </div>`, { left: r.left, top: r.top, bottom: r.bottom }, pop => {
      /* textes du fichier : textContent uniquement */
      pop.querySelector('.icd-cal span').textContent = sub.name;
      pop.querySelector('.icd-title').textContent = ev.title || 'Événement';
      pop.querySelector('.icd-when').textContent = when;
      pop.querySelector('.icd-rep').textContent = rep;
      pop.querySelector('.icd-lieu').textContent = ev.lieu;
      pop.querySelector('.icd-desc').textContent = ev.desc;
      pop.addEventListener('click', e => {
        const b = e.target.closest('[data-icd]'); if (!b) return;
        app.hidePopover && app.hidePopover();
        if (b.dataset.icd !== 'copy') return;
        const s = occ ? occ.start : new Date();
        const preset = { title: (ev.title || 'Événement').slice(0, 200), lieu: ev.lieu || '', date: ymdLocal(s), color: sub.color, folderId: '', repeat: '' };
        if (!ev.allDay && ev.dur < DAY && occ) { preset.start = fmtHm(occ.start); preset.end = ymdLocal(occ.end) === ymdLocal(occ.start) ? fmtHm(occ.end) : '23:59'; }
        else { preset.start = '08:00'; preset.end = '09:00'; }
        const h = H(); if (h && h.newEvent) h.newEvent(preset);
      });
      setTimeout(() => { const c = pop.querySelector('[data-icd="copy"]'); if (c) c.focus(); }, 30);
    });
  }

  /* --- fenêtre « Calendriers » --- */
  const ICO = {
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3L20 8M20 4v4h-4M20 12a8 8 0 0 1-14 5.3L4 16M4 20v-4h4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 20h16"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  };
  const ago = t => { if (!t) return 'jamais'; const m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'à l’instant'; if (m < 60) return `il y a ${m} min`; const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`; return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
  let mgrCard = null;
  function rowHTML(s) {
    const c = cache.get(s.id), busy = inflight.has(s.id);
    const n = c ? c.events.length : 0;
    const meta = s.file ? `Fichier importé · sur cet appareil seulement · ${n} événement${n > 1 ? 's' : ''}`
      : busy ? 'Actualisation…' : c ? `${esc(s.service || 'Calendrier')} · actualisé ${esc(ago(c.fetchedAt))} · ${n} événement${n > 1 ? 's' : ''}` : `${esc(s.service || 'Calendrier')} · en attente`;
    const err = c && c.error ? `<div class="icm-err" role="status"></div>` : '';
    return `<li class="icm-row ${s.on ? '' : 'off'}" data-sub="${esc(s.id)}" style="--ec:${esc(s.color)}">
      <button type="button" class="icm-dot" data-icm="color" title="Changer la couleur" aria-label="Changer la couleur de ${esc(s.name)}"></button>
      <div class="icm-txt"><b class="icm-name"></b><small>${meta}</small>${err}</div>
      <label class="icm-on" title="Afficher dans l’agenda"><input type="checkbox" data-icm="on" ${s.on ? 'checked' : ''}><span>Afficher</span></label>
      ${s.file ? '' : `<button type="button" class="icm-ibtn" data-icm="refresh" title="Actualiser maintenant" aria-label="Actualiser ${esc(s.name)}" ${busy ? 'disabled' : ''}>${ICO.refresh}</button>`}
      <button type="button" class="icm-ibtn del" data-icm="del" title="${s.file ? 'Supprimer ce calendrier importé' : 'Supprimer : l’adresse est effacée de votre compte'}" aria-label="Supprimer ${esc(s.name)}">${ICO.trash}</button>
    </li>`;
  }
  function renderManager() {
    const card = mgrCard; if (!card || !card.isConnected) { mgrCard = null; return; }
    const list = subs(), ul = card.querySelector('#icm-list');
    ul.innerHTML = list.length ? list.map(rowHTML).join('') : '<li class="icm-empty">Aucun calendrier pour l’instant. Ajoutez-en un ci-dessous.</li>';
    /* noms et messages d'erreur : textContent */
    for (const s of list) {
      const li = ul.querySelector(`[data-sub="${s.id}"]`); if (!li) continue;
      li.querySelector('.icm-name').textContent = s.name;
      const e = li.querySelector('.icm-err'); if (e) e.textContent = (cache.get(s.id) || {}).error || '';
    }
    const full = list.length >= MAX_SUBS;
    const can = canSubscribe();
    card.querySelectorAll('#icm-add, #icm-file-btn').forEach(b => { b.disabled = full || (b.id === 'icm-add' && !can); });
    const cnt = card.querySelector('#icm-count'); if (cnt) cnt.textContent = `${list.length} / ${MAX_SUBS}`;
  }
  const HELP = [
    ['google', 'Google Agenda', `<ol><li>Sur un ordinateur, ouvrez <b>calendar.google.com</b>.</li><li>Paramètres (roue dentée) › dans « Paramètres de mes agendas », cliquez sur <b>votre agenda</b>.</li><li>Tout en bas, section « Intégrer l’agenda » : copiez l’<b>Adresse secrète au format iCal</b>.</li></ol>`],
    ['icloud', 'Apple iCloud', `<ol><li>Dans l’app Calendrier (Mac, iPhone) ou sur <b>icloud.com/calendar</b>, touchez l’icône de partage à côté du calendrier.</li><li>Activez <b>Calendrier public</b>.</li><li>Copiez le lien qui commence par <b>webcal://</b>.</li></ol>`],
    ['outlook', 'Outlook / Microsoft 365', `<ol><li>Sur <b>outlook.com</b> ou Outlook sur le web : Paramètres › Calendrier › <b>Calendriers partagés</b>.</li><li>Dans « Publier un calendrier », choisissez le calendrier et « Peut afficher tous les détails », puis <b>Publier</b>.</li><li>Copiez le <b>lien ICS</b> (pas le lien HTML).</li></ol>`]
  ];
  function openManager() {
    const app = A(); if (!app || !app.openDialog) return;
    const web = !(root.alixoDesktop && alixoDesktop.ical);
    const can = canSubscribe();
    /* 1.66 : sur le web, sans compte, l'abonnement propose de se connecter (fenêtre de connexion de l'application) */
    const au = root.AlixoAuth, u = au && au.user ? au.user() : null;
    const login = web && !can && !!(au && au.openAuthOverlay) && !(u && !u.isAnonymous);
    app.openDialog({
      id: 'icalov', cls: 'icm-dlg', eyebrow: 'Agenda', title: 'Calendriers',
      sub: 'Affichez dans Alixo vos cours et rendez-vous de Google Agenda, d’iCloud ou d’Outlook.',
      body: `<div class="icm">
        <div class="icm-ro">${ICO.lock}<div><b>Lecture seule.</b> Alixo affiche ces calendriers mais ne les modifie jamais : ce que vous créez dans Alixo n’est pas envoyé vers Google, iCloud ou Outlook. Actualisation automatique au démarrage puis toutes les 30 minutes environ (bouton <i>Actualiser</i> pour le faire tout de suite) ; Google peut mettre quelques heures à publier vos changements.</div></div>
        <div class="icm-head"><h3>Vos calendriers</h3><span id="icm-count"></span></div>
        <ul class="icm-list" id="icm-list"></ul>
        <div class="icm-msg" id="icm-msg" role="status" aria-live="polite"></div>
        <section class="icm-add icm-byurl" style="order:${can ? 0 : 2}">
          <h3>Ajouter par adresse iCal</h3>
          ${can ? '' : `<p class="icm-note">${web ? 'Sur le web, l’abonnement passe par le serveur d’Alixo et demande d’être connecté à un compte Alixo. Sans compte, importez plutôt un fichier .ics (ci-dessus), ou utilisez l’application pour ordinateur.' : 'Abonnement indisponible sur cet appareil : importez plutôt un fichier .ics (ci-dessus).'}</p>${login ? '<button type="button" class="cta small icm-login" id="icm-login">Se connecter</button>' : ''}`}
          <div class="icm-form">
            <label class="ev-field icm-url"><span>Adresse du calendrier</span><input id="icm-url" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics ou webcal://…" ${can ? '' : 'disabled'}></label>
            <label class="ev-field icm-nm"><span>Nom (facultatif)</span><input id="icm-name" maxlength="60" autocomplete="off" placeholder="Ex. Cours de la fac" ${can ? '' : 'disabled'}></label>
            <button type="button" class="cta" id="icm-add" ${can ? '' : 'disabled'}>Ajouter</button>
          </div>
          <div class="icm-warn"><p><b>Attention :</b> cette adresse secrète permet à quiconque la connaît de lire tout votre agenda. Alixo l’enregistre dans votre compte et s’en sert seulement pour lire le calendrier. En cas de doute, supprimez-la ici et réinitialisez-la chez Google, Apple ou Microsoft.</p>
            <details class="icm-more"><summary>En savoir plus</summary><p>L’adresse est enregistrée dans votre compte (réglages synchronisés entre vos appareils). Sur le web, l’adresse et le contenu de l’agenda passent par le serveur d’Alixo (Cloudflare) le temps de la lecture, sans être enregistrés. Les événements sont gardés seulement sur cet appareil, pour l’affichage, avec une description limitée à 300 caractères. Les fichiers .ics importés restent sur cet appareil. <i>Supprimer</i> l’efface de votre compte ; si elle a pu être vue par quelqu’un d’autre, réinitialisez-la aussi chez Google, Apple ou Microsoft.</p></details></div>
          <div class="icm-help">${HELP.map(([k, t, b]) => `<details data-help="${k}"><summary>Où trouver l’adresse ? <b>${t}</b></summary>${b}</details>`).join('')}</div>
        </section>
        <section class="icm-add icm-byfile" style="order:${can ? 2 : 1}">
          <h3>Importer un fichier .ics</h3>
          <p class="icm-note">Une copie, gardée <b>sur cet appareil seulement</b> et jamais mise à jour (réimportez le fichier pour la rafraîchir). Pratique pour un emploi du temps exporté par la fac.</p>
          <input type="file" id="icm-file" accept=".ics,text/calendar" hidden>
          <button type="button" class="cta ghost" id="icm-file-btn">${ICO.upload}<span>Choisir un fichier .ics</span></button>
        </section>
      </div>`,
      foot: '<span class="dlg-spacer"></span><button type="button" class="cta" data-dlg-close>Terminé</button>',
      onClose: () => { mgrCard = null; },
      onMount: (card, close) => {
        mgrCard = card;
        renderManager();
        const lg = card.querySelector('#icm-login');
        if (lg) lg.addEventListener('click', () => { close(); root.AlixoAuth.openAuthOverlay(); });
        const msg = card.querySelector('#icm-msg');
        const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
        const addBtn = card.querySelector('#icm-add'), urlIn = card.querySelector('#icm-url'), nameIn = card.querySelector('#icm-name');
        const add = async () => {
          if (addBtn.disabled) return;
          let r;
          try { addBtn.disabled = true; say('Lecture du calendrier…'); r = await addUrl(urlIn.value, nameIn.value); }
          catch (e) { say(e && e.message || 'Adresse refusée.', true); addBtn.disabled = false; return; }
          addBtn.disabled = false;
          if (!mgrCard) return;
          urlIn.value = ''; nameIn.value = '';
          const c = cache.get(r.id);
          if (r.ok) say(`Calendrier ajouté : ${c ? c.events.length : 0} événement${c && c.events.length > 1 ? 's' : ''}.`);
          else say('Calendrier ajouté, mais la lecture a échoué : ' + ((c && c.error) || 'erreur inconnue'), true);
        };
        addBtn.addEventListener('click', add);
        urlIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        const fileIn = card.querySelector('#icm-file');
        card.querySelector('#icm-file-btn').addEventListener('click', () => fileIn.click());
        fileIn.addEventListener('change', async () => {
          const f = fileIn.files && fileIn.files[0]; fileIn.value = '';
          if (!f) return;
          try { const r = await importFile(f); say(`« ${r.name} » importé : ${r.count} événement${r.count > 1 ? 's' : ''}${r.skipped ? ` (${r.skipped} illisible${r.skipped > 1 ? 's' : ''} ignoré${r.skipped > 1 ? 's' : ''})` : ''}.`); }
          catch (e) { say(e && e.message || 'Fichier illisible.', true); }
        });
        card.querySelector('#icm-list').addEventListener('change', e => {
          const li = e.target.closest('[data-sub]'); if (li && e.target.matches('[data-icm="on"]')) updateSub(li.dataset.sub, { on: e.target.checked });
        });
        card.querySelector('#icm-list').addEventListener('click', async e => {
          const b = e.target.closest('[data-icm]'), li = e.target.closest('[data-sub]'); if (!b || !li) return;
          const id = li.dataset.sub, s = subs().find(x => x.id === id); if (!s) return;
          if (b.dataset.icm === 'refresh') { refresh(id, true); renderManager(); }
          else if (b.dataset.icm === 'color') { const i = PALETTE.indexOf(s.color); updateSub(id, { color: PALETTE[(i + 1) % PALETTE.length] }); }
          else if (b.dataset.icm === 'del') { await removeSub(id); say(s.file ? `« ${s.name} » supprimé de cet appareil.` : `« ${s.name} » supprimé : l’adresse est effacée de votre compte.`); }
        });
      }
    });
  }

  /* --- démarrage et actualisation périodique --- */
  function start() {
    loadCache().then(() => {
      const idle = root.requestIdleCallback || (f => setTimeout(f, 2000));
      idle(() => refreshAll(false), { timeout: 10000 });
    });
    setInterval(() => refreshAll(false), REFRESH_MS);
    /* retour en ligne / retour sur la fenêtre : actualisation si la dernière date de plus de 30 min */
    root.addEventListener('online', () => refreshAll(false));
  }
  root.AlixoIcal = Object.assign({}, core, { subs, occurrences, hasEvents, refresh, refreshAll, importFile, addUrl, removeSub, updateSub, showDetail, openManager, canSubscribe });
  start();
})(typeof window !== 'undefined' ? window : null);
