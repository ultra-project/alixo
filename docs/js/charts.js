/* ============================================================
   Alixo — graphiques de données (barres, courbes, aires, secteurs)
   Bloc { type:'chart', ck, title, labels:[…], series:[{name, data:[…], color}], opts:{legend, values, stack, ymin, ymax, unit} }
   Rendu SVG (viewBox 640×360) : couleurs du thème à l'écran, palette
   fixe pour l'export (plain).
   ============================================================ */
'use strict';

window.AlixoCharts = (() => {
  const W = 640, H = 360;
  const PALETTE = ['#3d6bb5', '#c04343', '#2e8b6a', '#b3762a', '#7a6852', '#a8556f', '#33658a', '#5b6b8c', '#d06a3a', '#674ea7'];
  const TYPES = {
    bar: { name: 'Barres', ico: 'chart-bar' },
    hbar: { name: 'Barres horizontales', ico: 'list' },
    line: { name: 'Courbes', ico: 'chart-line' },
    area: { name: 'Aires', ico: 'wave' },
    pie: { name: 'Secteurs', ico: 'pi' },
    donut: { name: 'Anneau', ico: 'target' }
  };
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /* 1.59 : valeurs bornées à ±1e15 (au-delà : saisie refusée, valeur chargée ramenée à la borne) ; grands nombres en notation
     compacte (« 1,2 M », « 3,4 Md ») au lieu d'une suite de chiffres qui débordait ou d'un « 0 » trompeur */
  const LIM = 1e15;
  const fmt = (v, unit) => {
    if (v === null || v === undefined || typeof v === 'object' || !isFinite(v)) return '';
    const a = Math.abs(v);
    const s = a >= 1e6 ? new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 2 }).format(v)
      : a >= 1000 ? Math.round(v).toLocaleString('fr-FR') : (Math.round(v * 100) / 100).toLocaleString('fr-FR');
    return s + (unit ? (unit === '%' ? ' %' : ' ' + unit) : '');
  };
  /* valeur d'une case telle qu'un document (même corrompu ou hostile) la fournit : nombre fini borné, sinon NaN (case ignorée) */
  const val = v => {
    if (typeof v === 'number') return isFinite(v) ? Math.max(-LIM, Math.min(LIM, v)) : NaN;
    if (typeof v !== 'string' || !v.trim()) return NaN;
    const r = parseNum(v); return r.err === 'nan' || r.v === null ? NaN : Math.max(-LIM, Math.min(LIM, r.v));
  };
  /* saisie d'une valeur : { v, err } — err = null (valide ou vide), 'nan' (pas un nombre), 'range' (|v| > 1e15).
     Strict : « 12abc » n'est plus lu comme 12 ; « 1 234,5 », « −3 », « 45 % », « 2e3 » sont acceptés. */
  function parseNum(s) {
    const t = String(s ?? '').trim().replace(/[\s\u00a0\u202f]/g, '').replace(/%$/, '').replace(/^[\u2212\u2013]/, '-');
    if (!t) return { v: null, err: null };
    const u = t.replace(',', '.');
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(u)) return { v: null, err: 'nan' };
    const v = +u;
    if (!isFinite(v) || Math.abs(v) > LIM) return { v: null, err: 'range' };
    return { v, err: null };
  }
  const NUM_ERR = { nan: 'Nombre attendu', range: 'Nombre trop grand' };
  /* saisie refusée d'une case (texte brut + motif), gardée à côté de la série de travail — jamais dans le document : la case la
     réaffiche, marquée invalide, à chaque rendu de la grille tant que le pop-over est ouvert (+ Ligne, + Série, ×, collage) */
  const RAW = new WeakMap();
  const rawOf = (s, i) => { const a = s && RAW.get(s); return a && a[i] ? a[i] : null; };
  const setRaw = (s, i, t, err) => { let a = RAW.get(s); if (!a) { if (!err) return; a = []; RAW.set(s, a); } if (err) a[i] = { t: String(t), err }; else delete a[i]; };
  /* nombre de cases refusées (non vides mais illisibles ou trop grandes) dans un modèle de travail */
  const rejected = w => { let n = 0; (w && Array.isArray(w.series) ? w.series : []).forEach(s => { const a = RAW.get(s); if (a) a.forEach((x, i) => { if (x && i < w.labels.length && (s.data[i] === null || s.data[i] === undefined)) n++; }); }); return n; };

  function defaults() {
    return { ck: 'bar', title: '', labels: ['T1', 'T2', 'T3', 'T4'], series: [{ name: 'Série 1', data: [12, 19, 7, 15] }], opts: { legend: true, values: false } };
  }
  /* 1.54.0 (sécurité) : la couleur d'une série n'entre dans fill="…" que si c'est une couleur CSS simple (hex, rgb(a), nom) — un
     document importé ou partagé hostile ne peut pas fermer l'attribut ; sinon la palette */
  const COLOR_OK = /^(?:#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]{5,40}\)|[a-z]{3,24})$/i;
  const colorOf = (s, i) => (s && typeof s.color === 'string' && COLOR_OK.test(s.color.trim()) ? s.color.trim() : PALETTE[i % PALETTE.length]);

  /* « joli » pas d'axe */
  function niceTicks(min, max, n = 5) {
    if (!isFinite(min)) min = 0;
    if (!isFinite(max) || !(max > min)) max = min + Math.max(1, Math.abs(min) * 0.1);
    const raw = (max - min) / n;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    return { lo, hi, ticks };
  }

  function svg(b, { plain = false } = {}) {
    const ck = Object.prototype.hasOwnProperty.call(TYPES, b.ck) ? b.ck : 'bar';   // 1.51 : propriété propre (« constructor »… ne désigne aucun type)
    const ink = plain ? '#1a1a1a' : 'var(--ink)', ink2 = plain ? '#5f6368' : 'var(--ink-2)', hair = plain ? '#d5d8dc' : 'var(--border)', paper = plain ? '#ffffff' : 'var(--paper)';
    const font = plain ? 'Arial, Helvetica, sans-serif' : 'var(--font-ui)';
    const labels = (Array.isArray(b.labels) ? b.labels : []).map(l => (typeof l === 'string' || typeof l === 'number' ? String(l) : ''));
    const series = (Array.isArray(b.series) ? b.series : []).filter(s => s && typeof s === 'object' && Array.isArray(s.data));
    const opts = b.opts && typeof b.opts === 'object' ? b.opts : {};
    let out = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="${font}" font-size="12">`;
    if (plain) out += `<rect width="${W}" height="${H}" fill="${paper}"/>`;
    let top = 14;
    if (b.title) { out += `<text x="${W / 2}" y="24" text-anchor="middle" font-size="15" font-weight="600" fill="${ink}">${esc(b.title)}</text>`; top = 40; }
    const showLegend = opts.legend !== false && series.length > 1 && ck !== 'pie' && ck !== 'donut';
    if (showLegend) {
      let x = 40;
      let leg = '';
      series.forEach((s, i) => { const name = s.name || 'Série ' + (i + 1); leg += `<rect x="${x}" y="${top + 2}" width="11" height="11" rx="2" fill="${colorOf(s, i)}"/><text x="${x + 15}" y="${top + 12}" fill="${ink2}">${esc(name)}</text>`; x += 22 + name.length * 6.6 + 14; });
      out += leg; top += 24;
    }
    if (!labels.length || !series.length) return out + `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="${ink2}">Aucune donnée — cliquer sur « Données… »</text></svg>`;

    if (ck === 'pie' || ck === 'donut') {
      /* 1.59 : chaque secteur est tracé en deux demi-arcs — un arc SVG dont le début et la fin coïncident (une seule part, ou
         une part écrasante) n'était pas dessiné : disque absent, « 100 % » seul en bas. Parts nulles ou négatives ignorées. */
      const s = series[0]; const data = labels.map((_, i) => { const v = val(s.data[i]); return v > 0 ? v : 0; }); const tot = data.reduce((a, v) => a + v, 0);
      const cx = 230, cy = top + (H - top) / 2, R = Math.min(130, (H - top) / 2 - 16), r0 = ck === 'donut' ? R * 0.55 : 0;
      const p = (a, rr) => `${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`;
      if (!tot) out += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${hair}" stroke-width="1.5" stroke-dasharray="4 4"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${ink2}">Aucune valeur positive</text>`;
      let a0 = -Math.PI / 2;
      data.forEach((v, i) => {
        if (!v || !tot) return;
        const a1 = a0 + v / tot * 2 * Math.PI, am = (a0 + a1) / 2, pct = v / tot * 100;
        const d = `M${p(a0, R)} A${R} ${R} 0 0 1 ${p(am, R)} A${R} ${R} 0 0 1 ${p(a1, R)} ` + (r0 ? `L${p(a1, r0)} A${r0} ${r0} 0 0 0 ${p(am, r0)} A${r0} ${r0} 0 0 0 ${p(a0, r0)} Z` : `L${cx} ${cy} Z`);
        out += `<path d="${d}" fill="${colorOf({ color: (s.colors || [])[i] }, i)}" stroke="${paper}" stroke-width="${pct >= 99.95 ? 0 : 1.5}"/>`;
        const lr = pct >= 99.95 && !r0 ? 0 : r0 ? (R + r0) / 2 : R * 0.62;   // part unique : pourcentage au centre du disque
        if (pct >= 4) out += `<text x="${(cx + lr * Math.cos(am)).toFixed(1)}" y="${(cy + lr * Math.sin(am) + 4).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#fff">${Math.round(pct)} %</text>`;
        a0 = a1;
      });
      if (r0 && tot && opts.values !== false) out += `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="${ink}">${esc(fmt(tot, opts.unit))}</text>`;
      /* légende : nom à gauche, valeur à droite ; le nom est tronqué (« … ») pour ne jamais passer sous la valeur, texte complet
         dans <title> (survol) ; au-delà de la hauteur disponible, « + n autres » */
      const cw = 7, LX = 408, RX = 630, clip = (t, max) => (t.length > max ? t.slice(0, Math.max(1, max - 1)) + '…' : t);
      const rows = Math.max(1, Math.floor((H - 8 - (top + 18)) / 20) + 1);
      let ly = top + 18;
      labels.forEach((l, i) => {
        if (i >= rows || (i === rows - 1 && labels.length > rows)) { if (i === rows - 1) out += `<text x="${LX}" y="${ly}" fill="${ink2}">+ ${labels.length - i} autres</text>`; return; }
        const vt = fmt(data[i], opts.unit) + (data[i] ? ` · ${Math.round(data[i] / tot * 100)} %` : '');
        const vShown = clip(vt, 20), lMax = Math.max(4, Math.floor((RX - LX - vShown.length * cw - 12) / cw)), lShown = clip(l, lMax);
        out += `<rect x="${LX - 16}" y="${ly - 10}" width="11" height="11" rx="2" fill="${colorOf({ color: (s.colors || [])[i] }, i)}"/><text x="${LX}" y="${ly}" fill="${ink}">${lShown !== l ? `<title>${esc(l)}</title>` : ''}${esc(lShown)}</text><text x="${RX}" y="${ly}" text-anchor="end" fill="${ink2}">${vShown !== vt ? `<title>${esc(vt)}</title>` : ''}${esc(vShown)}</text>`;
        ly += 20;
      });
      return out + '</svg>';
    }

    const horizontal = ck === 'hbar';
    const stack = !!opts.stack && (ck === 'bar' || ck === 'hbar' || ck === 'area');
    const ML = horizontal ? 24 + Math.min(150, Math.max(...labels.map(l => String(l).length)) * 6.8) : 54, MR = 20, MT = top + 10, MB = 40;
    const PW = W - ML - MR, PH = H - MT - MB;
    let vmin = 0, vmax = 0;
    for (let i = 0; i < labels.length; i++) {
      if (stack) { let pos = 0, neg = 0; series.forEach(s => { const v = val(s.data[i]) || 0; if (v >= 0) pos += v; else neg += v; }); vmax = Math.max(vmax, pos); vmin = Math.min(vmin, neg); }
      else series.forEach(s => { const v = val(s.data[i]); if (isFinite(v)) { vmax = Math.max(vmax, v); vmin = Math.min(vmin, v); } });
    }
    /* 1.59 : bornes d'axe choisies prises seulement si elles forment un intervalle (min < max) — sinon axe automatique
       (min 100 / max −100 donnait un axe 100 → 101 et un graphique vide) */
    const bound = k => (typeof opts[k] === 'number' || (typeof opts[k] === 'string' && opts[k].trim())) && isFinite(+opts[k]) ? Math.max(-LIM, Math.min(LIM, +opts[k])) : null;
    const umin = bound('ymin'), umax = bound('ymax');
    const wmin = umin !== null ? umin : vmin, wmax = umax !== null ? umax : vmax;
    if (wmax > wmin) { vmin = wmin; vmax = wmax; }
    const nt = niceTicks(vmin, vmax);
    const lo = nt.lo, hi = nt.hi > nt.lo ? nt.hi : nt.lo + 1;
    const val2px = v => { v = Math.max(lo, Math.min(hi, v)); return horizontal ? ML + (v - lo) / (hi - lo) * PW : MT + PH - (v - lo) / (hi - lo) * PH; };   // hors des bornes choisies : coupé au bord du tracé
    // grille + graduations
    nt.ticks.forEach(t => {
      if (horizontal) out += `<line x1="${val2px(t).toFixed(1)}" y1="${MT}" x2="${val2px(t).toFixed(1)}" y2="${MT + PH}" stroke="${hair}" stroke-width="${t === 0 ? 1.2 : 0.7}"/><text x="${val2px(t).toFixed(1)}" y="${MT + PH + 16}" text-anchor="middle" fill="${ink2}" font-size="11">${esc(fmt(t, opts.unit))}</text>`;
      else out += `<line x1="${ML}" y1="${val2px(t).toFixed(1)}" x2="${ML + PW}" y2="${val2px(t).toFixed(1)}" stroke="${hair}" stroke-width="${t === 0 ? 1.2 : 0.7}"/><text x="${ML - 8}" y="${(val2px(t) + 4).toFixed(1)}" text-anchor="end" fill="${ink2}" font-size="11">${esc(fmt(t, opts.unit))}</text>`;
    });
    const n = labels.length, slot = (horizontal ? PH : PW) / n;
    // étiquettes de catégories
    labels.forEach((l, i) => {
      const c = (horizontal ? MT : ML) + slot * (i + 0.5);
      if (horizontal) out += `<text x="${ML - 8}" y="${(c + 4).toFixed(1)}" text-anchor="end" fill="${ink}" font-size="11.5">${esc(l)}</text>`;
      else {
        const txt = String(l);
        const rot = n > 8 || txt.length > 12;
        out += rot ? `<text transform="translate(${c.toFixed(1)} ${MT + PH + 8}) rotate(-35)" text-anchor="end" fill="${ink}" font-size="11">${esc(txt.slice(0, 22))}</text>` : `<text x="${c.toFixed(1)}" y="${MT + PH + 18}" text-anchor="middle" fill="${ink}" font-size="11.5">${esc(txt)}</text>`;
      }
    });
    if (ck === 'bar' || ck === 'hbar') {
      const gw = slot * 0.72, bw = stack ? gw : gw / series.length;
      for (let i = 0; i < n; i++) {
        let posAcc = 0, negAcc = 0;
        series.forEach((s, k) => {
          const v = val(s.data[i]); if (!isFinite(v)) return;
          const base = stack ? (v >= 0 ? posAcc : negAcc) : 0;
          const a = val2px(base), z = val2px(base + v);
          const c0 = (horizontal ? MT : ML) + slot * i + (slot - gw) / 2 + (stack ? 0 : k * bw);
          const fill = colorOf(s, k);
          if (horizontal) out += `<rect x="${Math.min(a, z).toFixed(1)}" y="${c0.toFixed(1)}" width="${Math.abs(z - a).toFixed(1)}" height="${bw.toFixed(1)}" fill="${fill}" rx="2"/>`;
          else out += `<rect x="${c0.toFixed(1)}" y="${Math.min(a, z).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.abs(z - a).toFixed(1)}" fill="${fill}" rx="2"/>`;
          if (opts.values) {
            if (horizontal) out += `<text x="${(Math.max(a, z) + 4).toFixed(1)}" y="${(c0 + bw / 2 + 4).toFixed(1)}" fill="${ink}" font-size="10.5">${esc(fmt(v, opts.unit))}</text>`;
            else out += `<text x="${(c0 + bw / 2).toFixed(1)}" y="${(Math.min(a, z) - 4).toFixed(1)}" text-anchor="middle" fill="${ink}" font-size="10.5">${esc(fmt(v, opts.unit))}</text>`;
          }
          if (stack) { if (v >= 0) posAcc += v; else negAcc += v; }
        });
      }
    } else {
      // courbes / aires
      let acc = new Array(n).fill(0);
      series.forEach((s, k) => {
        const pts = [];
        for (let i = 0; i < n; i++) { const v = val(s.data[i]); if (!isFinite(v)) { pts.push(null); continue; } const y = stack ? acc[i] + v : v; pts.push([ML + slot * (i + 0.5), val2px(y), v, y]); if (stack) acc[i] = y; }
        const fill = colorOf(s, k);
        let d = '', started = false;
        pts.forEach(p => { if (!p) { started = false; return; } d += (started ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); started = true; });
        if (ck === 'area' && d) {
          const first = pts.find(Boolean), last = [...pts].reverse().find(Boolean);
          out += `<path d="${d} L${last[0].toFixed(1)} ${val2px(stack ? acc[pts.indexOf(last)] - last[2] : 0).toFixed(1)} L${first[0].toFixed(1)} ${val2px(stack ? 0 : 0).toFixed(1)} Z" fill="${fill}" opacity="${stack ? 0.55 : 0.18}" stroke="none"/>`;
        }
        out += `<path d="${d}" fill="none" stroke="${fill}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
        pts.forEach(p => { if (!p) return; out += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="${paper}" stroke="${fill}" stroke-width="2"/>`; if (opts.values) out += `<text x="${p[0].toFixed(1)}" y="${(p[1] - 8).toFixed(1)}" text-anchor="middle" fill="${ink}" font-size="10.5">${esc(fmt(p[2], opts.unit))}</text>`; });
      });
    }
    // axes
    out += horizontal ? `<line x1="${ML}" y1="${MT}" x2="${ML}" y2="${MT + PH}" stroke="${ink2}" stroke-width="1"/>` : `<line x1="${ML}" y1="${MT + PH}" x2="${ML + PW}" y2="${MT + PH}" stroke="${ink2}" stroke-width="1"/>`;
    return out + '</svg>';
  }

  /* ---------- données ↔ texte tabulaire (collage depuis Excel / Sheets : tabulations) ---------- */
  function toText(b) {
    const series = b.series || [], labels = b.labels || [];
    const head = ['', ...series.map((s, i) => s.name || 'Série ' + (i + 1))].join('\t');
    const rows = labels.map((l, i) => [l, ...series.map(s => { const v = s.data[i]; return v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','); })].join('\t'));
    return [head, ...rows].join('\n');
  }
  const num = s => parseNum(s).v;   // 1.59 : lecture stricte et bornée (voir parseNum)
  function parseText(text, prev) {
    const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/\s+$/, '')).filter(l => l.trim());
    if (!lines.length) return null;
    const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : (lines[0].split(',').length > 2 && !/\d,\d/.test(lines[0]) ? ',' : (lines[0].includes(';') ? ';' : /\t/.test(text) ? '\t' : ';'));
    const cells = lines.map(l => l.split(sep).map(c => c.trim()));
    const nc = Math.max(...cells.map(r => r.length));
    if (nc < 2) return null;
    // première ligne = noms de séries si sa 2e colonne n'est pas un nombre
    const hasHead = num(cells[0][1]) === null && cells.length > 1;
    const names = hasHead ? cells[0].slice(1) : [];
    const body = hasHead ? cells.slice(1) : cells;
    const labels = body.map(r => r[0]);
    const series = [], bad = [];
    for (let c = 1; c < nc; c++) {
      const raws = [];
      const data = body.map((r, i) => { const x = parseNum(r[c]); if (x.err) { bad.push({ row: i + 1 + (hasHead ? 1 : 0), col: c + 1, err: x.err }); raws[i] = x.err; } return x.v; });
      if (data.every(v => v === null) && !names[c - 1] && !raws.length) continue;
      const old = prev && prev.series && prev.series[c - 1];
      const ns = Object.assign({}, old && old.color ? { color: old.color } : {}, { name: names[c - 1] || (old && old.name) || 'Série ' + c, data });
      raws.forEach((err, i) => setRaw(ns, i, body[i][c], err));
      series.push(ns);
    }
    if (!series.length) return null;
    return { labels, series, bad };   // bad : cases illisibles ou hors limites, ignorées (signalées par l'appelant)
  }

  /* ---------- 1.22 : tableau dynamique des données (catégories en lignes, séries en colonnes) ----------
     gridHTML(w) rend la grille d'un modèle de travail { labels, series } ; bindGrid(root, w, onChange) la rend vivante :
     saisie, ajout / suppression de lignes et de séries, Entrée / Tab / flèches de case en case, collage d'une plage
     Excel / Sheets à partir de la case courante, bascule vers le mode texte. onChange(w) après chaque modification. */
  const cell = v => (v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v))) ? '' : String(v).replace('.', ',');
  function gridHTML(w) {
    const labels = Array.isArray(w.labels) ? w.labels : [], series = Array.isArray(w.series) ? w.series : [];
    const head = series.map((s, k) => `<th><div class="cg-head"><input class="cg-ser" data-c="${k}" value="${esc(s.name || '')}" placeholder="Série ${k + 1}" aria-label="Nom de la série ${k + 1}"><button type="button" class="cg-x cg-delcol" data-c="${k}" tabindex="-1" title="Supprimer cette série">×</button></div></th>`).join('');
    const rows = labels.map((l, i) => `<tr><th scope="row"><div class="cg-head"><input class="cg-lab" data-r="${i}" value="${esc(l)}" placeholder="Catégorie ${i + 1}" aria-label="Catégorie ${i + 1}"><button type="button" class="cg-x cg-delrow" data-r="${i}" tabindex="-1" title="Supprimer cette ligne">×</button></div></th>${series.map((s, k) => { const raw = (s.data || [])[i] === null || (s.data || [])[i] === undefined ? rawOf(s, i) : null; return `<td><input class="cg-val" inputmode="decimal" data-r="${i}" data-c="${k}" value="${esc(raw ? raw.t : cell((s.data || [])[i]))}" aria-label="${esc(l || 'Catégorie ' + (i + 1))}, ${esc(s.name || 'série ' + (k + 1))}"${raw ? ` aria-invalid="true" data-err="${raw.err}" title="${esc(NUM_ERR[raw.err])}" aria-describedby="cg-msg"` : ''}></td>`; }).join('')}</tr>`).join('');
    return `<div class="cg-wrap"><table class="cg"><thead><tr><th class="cg-corner" title="Collez ici une plage complète (en-têtes compris) depuis Excel ou Sheets">Catégorie</th>${head}<th class="cg-addcol"><button type="button" class="cg-addser" title="Ajouter une série">＋</button></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="cg-actions"><button type="button" class="cg-addrow">＋ Ligne</button><button type="button" class="cg-addser">＋ Série</button><span class="cg-sp"></span><button type="button" class="cg-text" title="Saisir ou coller les données sous forme de texte (une ligne par catégorie)">Mode texte</button></div>
      <p class="cg-msg" id="cg-msg" role="status" hidden></p>`;
  }
  function bindGrid(root, w, onChange, { onText } = {}) {
    w.labels = Array.isArray(w.labels) ? w.labels : []; w.series = Array.isArray(w.series) ? w.series : [];
    w.series.forEach(s => { s.data = Array.isArray(s.data) ? s.data : []; });
    const fit = () => w.series.forEach(s => { while (s.data.length < w.labels.length) s.data.push(null); s.data.length = w.labels.length; });
    fit();
    const changed = () => { if (onChange) onChange(w); };
    const render = (focus) => {
      root.innerHTML = gridHTML(w); msg();
      if (focus) { const el = root.querySelector(focus.sel); if (el) { el.focus(); if (focus.end) el.setSelectionRange(el.value.length, el.value.length); else el.select(); } }
    };
    const selOf = (r, c) => c === -1 ? `.cg-lab[data-r="${r}"]` : c === -2 ? `.cg-ser[data-c="${r}"]` : `.cg-val[data-r="${r}"][data-c="${c}"]`;
    /* 1.59 : case non numérique ou hors limites marquée invalide (aria-invalid, message sous la grille) : valeur non enregistrée */
    const msg = () => {
      const bad = root.querySelectorAll('.cg-val[aria-invalid="true"]'), m = root.querySelector('.cg-msg'); if (!m) return;
      const first = bad[0];
      m.textContent = !bad.length ? '' : (bad.length > 1 ? bad.length + ' cases ignorées — ' : 'Case ignorée — ') + (first.dataset.err === 'nan' ? 'nombre attendu (ex. 12 ; −3,5 ; 1 200)' : 'nombre trop grand');
      m.hidden = !bad.length;
    };
    const mark = (t, err) => {
      if (err) { t.setAttribute('aria-invalid', 'true'); t.dataset.err = err; t.title = NUM_ERR[err]; t.setAttribute('aria-describedby', 'cg-msg'); }
      else { t.removeAttribute('aria-invalid'); delete t.dataset.err; t.removeAttribute('title'); t.removeAttribute('aria-describedby'); }
      msg();
    };
    root.addEventListener('input', e => {
      const t = e.target; if (!t.matches('input')) return;
      if (t.classList.contains('cg-ser')) w.series[+t.dataset.c].name = t.value;
      else if (t.classList.contains('cg-lab')) w.labels[+t.dataset.r] = t.value;
      else { const x = parseNum(t.value), s = w.series[+t.dataset.c]; s.data[+t.dataset.r] = x.v; setRaw(s, +t.dataset.r, t.value, x.err); mark(t, x.err); }
      changed();
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('cg-addrow')) { w.labels.push(''); fit(); render({ sel: selOf(w.labels.length - 1, -1) }); changed(); }
      else if (b.classList.contains('cg-addser')) { w.series.push({ name: '', data: w.labels.map(() => null) }); render({ sel: selOf(w.series.length - 1, -2) }); changed(); }
      else if (b.classList.contains('cg-delrow')) { const r = +b.dataset.r; w.labels.splice(r, 1); w.series.forEach(s => { s.data.splice(r, 1); const a = RAW.get(s); if (a) a.splice(r, 1); }); render({ sel: selOf(Math.min(r, w.labels.length - 1), -1) }); changed(); }
      else if (b.classList.contains('cg-delcol')) { const c = +b.dataset.c; w.series.splice(c, 1); render({ sel: w.series.length ? selOf(Math.min(c, w.series.length - 1), -2) : '.cg-lab' }); changed(); }
      else if (b.classList.contains('cg-text')) { if (onText) onText(); }
    });
    root.addEventListener('keydown', e => {
      const t = e.target; if (!t.matches('input')) return;
      const isSer = t.classList.contains('cg-ser'), isLab = t.classList.contains('cg-lab');
      const r = isSer ? -1 : +t.dataset.r, c = isSer ? +t.dataset.c : isLab ? -1 : +t.dataset.c;
      const go = (nr, nc) => { const el = root.querySelector(nr === -1 ? selOf(nc, -2) : selOf(nr, nc)); if (el) { e.preventDefault(); el.focus(); el.select(); return true; } return false; };
      if (e.key === 'Enter') {
        e.preventDefault();
        if (r + 1 >= w.labels.length) { w.labels.push(''); fit(); render({ sel: selOf(w.labels.length - 1, isSer ? c : c) }); changed(); }
        else go(r + 1, isSer ? c : c);
        return;
      }
      if (e.key === 'ArrowDown') { if (r + 1 < w.labels.length) go(r + 1, c); return; }
      if (e.key === 'ArrowUp') { if (r > 0) go(r - 1, c); else if (r === 0 && c >= 0) go(-1, c); return; }
      if (e.key === 'ArrowRight' && t.selectionStart === t.value.length) { if (c + 1 < w.series.length) go(r, c + 1); return; }
      if (e.key === 'ArrowLeft' && t.selectionStart === 0) { if (c > 0) go(r, c - 1); else if (c === 0 && r >= 0) go(r, -1); return; }
    });
    root.addEventListener('paste', e => {
      const t = e.target; if (!t.matches('input')) return;
      const text = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
      if (!/[\n\t;]/.test(text)) return;   // une seule valeur : collage normal
      e.preventDefault();
      const isSer = t.classList.contains('cg-ser'), isLab = t.classList.contains('cg-lab');
      const r0 = isSer ? -1 : +t.dataset.r, c0 = isSer ? +t.dataset.c : isLab ? -1 : +t.dataset.c;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      if (!lines.length) return;
      const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
      let nbad = 0;
      const grid = lines.map(l => l.split(sep).map(x => x.trim()));
      // plage complète collée dans la première case (en-têtes + catégories) : on remplace tout
      if (r0 === 0 && c0 === -1 && grid.length > 1 && grid[0].length > 1 && num(grid[0][1]) === null) {
        const parsed = parseText(text, w);
        if (parsed) { w.labels = parsed.labels; w.series = parsed.series; fit(); render({ sel: selOf(0, -1) }); pasted(parsed.bad.length); changed(); return; }
      }
      grid.forEach((cells, i) => {
        const r = r0 + i;
        cells.forEach((v, j) => {
          const c = c0 + j;
          if (r === -1) { if (c >= 0) { while (w.series.length <= c) w.series.push({ name: '', data: w.labels.map(() => null) }); w.series[c].name = v; } return; }
          while (w.labels.length <= r) w.labels.push('');
          if (c === -1) { w.labels[r] = v; return; }
          while (w.series.length <= c) w.series.push({ name: '', data: w.labels.map(() => null) });
          fit(); const x = parseNum(v); if (x.err) nbad++; w.series[c].data[r] = x.v; setRaw(w.series[c], r, v, x.err);
        });
      });
      fit(); render({ sel: isSer ? selOf(c0, -2) : selOf(r0, c0) }); pasted(nbad); changed();
    });
    const pasted = n => { const m = root.querySelector('.cg-msg'); if (m && n) { m.textContent = n > 1 ? n + ' cases collées ignorées : ce ne sont pas des nombres valables' : '1 case collée ignorée : ce n’est pas un nombre valable'; m.hidden = false; } };
    render();
    return { render, model: w };
  }
  /* copie de travail d'un graphique (étiquettes et séries), pour l'aperçu en direct */
  /* 1.59 : un document chargé (corrompu ou hostile) ne fait entrer dans la copie que des nombres finis bornés (sinon case vide) */
  const workCopy = b => ({ labels: (Array.isArray(b.labels) ? b.labels : []).map(l => (typeof l === 'string' || typeof l === 'number' ? String(l) : '')), series: (Array.isArray(b.series) ? b.series : []).filter(s => s && typeof s === 'object').map(s => Object.assign({}, s, { data: (Array.isArray(s.data) ? s.data : []).map(v => { const x = val(v); return isFinite(x) ? x : null; }), colors: Array.isArray(s.colors) ? s.colors.slice() : undefined })) });
  /* nettoie un modèle de travail avant enregistrement : lignes entièrement vides retirées, noms par défaut */
  function cleanWork(w) {
    const keep = w.labels.map((l, i) => String(l || '').trim() !== '' || w.series.some(s => s.data[i] !== null && s.data[i] !== undefined && s.data[i] !== ''));
    const labels = w.labels.filter((_, i) => keep[i]);
    const series = w.series.map((s, k) => { const o = Object.assign({}, s, { name: String(s.name || '').trim() || 'Série ' + (k + 1), data: s.data.filter((_, i) => keep[i]) }); if (o.colors === undefined) delete o.colors; return o; });
    return { labels, series };
  }

  return { W, H, TYPES, PALETTE, LIM, NUM_ERR, rejected, defaults, svg, toText, parseText, parseNum, gridHTML, bindGrid, workCopy, cleanWork };
})();
