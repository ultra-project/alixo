/* ============================================================
   Alixo — grammaire sur l'appareil (1.43), sans IA ni carte graphique
   ------------------------------------------------------------
   Quelques règles sûres, choisies pour ne JAMAIS signaler une phrase correcte : homophones grammaticaux sans
   ambiguïté (il à → il a, il et → il est, ils on → ils ont, jusqu'a → jusqu'à…), « si il » → « s'il », « quelque soit »
   → « quel(le) que soit », « sa va » → « ça va », mot outil répété (« le le »), et, au niveau « strict » seulement,
   l'espace avant ; : ! ?. Dans le doute, rien : une faute manquée vaut mieux qu'une phrase juste « corrigée ».
   1.52 : « tout les » → « tous les », « quand à » → « quant à », « est-ce-que », « bien sur » → « bien sûr », « A » en début
   de phrase → « À », « peut être que » → « peut-être que », « d'avantage » → « davantage », « ces sont » → « ce sont »,
   « sa sera » → « ça sera » ; typographie au niveau standard : espace avant la virgule, « ,, », « ;; », « .. » ;
   minuscule après un point quand le mot précédent a au moins quatre lettres (« art. », « civ. », « etc. » ne comptent pas).
   Écartés car trop ambigus sans analyse complète : ces / ses, ou / où, la / là, « de le » (« de le faire »)…
   Les cas limites sont gérés à part : inversion (« dit-il à », « pense-t-on à »), pronom tonique après une préposition
   (« pour elle à », « chez elles on »), incises (« il, à son tour, … »), noms communs (« la grâce a été »).
   Complète le correcteur orthographique natif du navigateur (soulignement rouge) et les fautes de frappe de corr.js.
   API (window.AlixoGrammar) :
     check(text, { level }) → [{ avant, apres, kind: 'grammaire' | 'typographie', regle, at }]
                              at = position de `avant` dans `text` ; level 'leger' | 'standard' | 'strict'
     tokens(text)           découpe (exposée pour les tests)
   ============================================================ */
'use strict';

window.AlixoGrammar = (() => {
  /* ---------------- découpe en mots ----------------
     Mot = lettres (accents compris), éventuellement suivies d'une apostrophe d'élision (« qu' », « c' », « jusqu' ») ;
     nombre ; ou signe isolé. Chaque jeton garde sa position (s, e) et sa forme minuscule à apostrophe droite (k). */
  const RE_TOK = /[A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+['’]?|\d+(?:[.,]\d+)?|[^\sA-Za-zÀ-ÖØ-öø-ÿŒœÆæ\d]/g;
  function tokens(text) {
    const out = []; let m; RE_TOK.lastIndex = 0;
    while ((m = RE_TOK.exec(text))) out.push({ w: m[0], s: m.index, e: m.index + m[0].length, k: m[0].toLowerCase().replace(/’/g, "'") });
    return out;
  }
  const isWord = t => !!t && /^[a-zà-ÿœæ]/i.test(t.w);
  const isCap = t => !!t && /^[A-ZÀ-ÖØ-ÞŒÆ]/.test(t.w);
  const BOUNDARY = new Set(['.', '!', '?', '…', ':', ';', '«', '"', '“', '(', '[', '—', '–', '•']);
  /* début de phrase : rien avant, ou une ponctuation forte (le tiret ne compte que s'il n'est pas collé à un mot) */
  const atStart = (T, i) => { const p = T[i - 1]; if (!p) return true; if (BOUNDARY.has(p.w)) return true; if (p.w === '-' && !(T[i - 2] && T[i - 2].e === p.s)) return true; return false; };
  /* inversion du sujet : « dit-il », « pense-t-on », « a-t-elle » (trait d'union collé des deux côtés) */
  const inverted = (T, i) => { const p = T[i - 1]; return !!p && p.w === '-' && p.e === T[i].s && !!T[i - 2] && T[i - 2].e === p.s; };
  const sameCase = (word, fix) => (/^[A-ZÀ-ÖØ-ÞŒÆ]/.test(word) ? fix[0].toUpperCase() + fix.slice(1) : fix);
  /* extrait du texte entre deux jetons (garde l'espace et l'apostrophe tels que tapés) */
  const span = (text, a, b) => text.slice(a.s, b.e);

  /* ---------------- contextes ---------------- */
  /* « elle(s) » est sujet (et non tonique : « pour elle », « plus qu'elle », « c'est elle ») : début de phrase, virgule,
     coordination ou subordination qui introduit une proposition */
  const SUBJ_BEFORE = new Set(['mais', 'car', 'donc', 'or', 'quand', "lorsqu'", "puisqu'", 'lorsque', 'puisque', 'comme', ',']);
  const QU_INTRO = new Set(['parce', 'alors', 'bien', 'afin', 'pour', 'tandis', 'dès', 'sans', 'avant', 'après', 'ce', 'ainsi', 'si']);
  function subjectContext(T, i) {
    if (atStart(T, i)) return true;
    const p = T[i - 1];
    if (SUBJ_BEFORE.has(p.k)) return true;
    if (p.k === "qu'" && T[i - 2] && QU_INTRO.has(T[i - 2].k)) return true;   // parce qu'elle, alors qu'elle, est-ce qu'elle
    return false;
  }
  /* locutions adverbiales qui peuvent s'intercaler entre le sujet et le verbe : « il, à son tour, … » écrit sans virgules,
     « elle à peine arrivée » — on ne touche à rien */
  const INCISES = [
    ['peine'], ['tort'], ['raison'], ['nouveau'], ['savoir'], ['propos'], ['terme'], ['priori'], ['posteriori'], ['part'], ['travers'], ['titre'], ['défaut'], ['vrai'],
    ['son', 'tour'], ['leur', 'tour'], ['mon', 'tour'], ['ton', 'tour'], ['notre', 'tour'], ['votre', 'tour'], ['son', 'avis'], ['leur', 'avis'], ['mon', 'avis'], ['son', 'insu'], ['leur', 'insu'], ['son', 'image'],
    ['cet', 'égard'], ['ce', 'titre'], ['ce', 'sujet'], ['ce', 'propos'], ['ce', 'moment'], ['ce', 'stade'], ['cet', 'instant'], ['cette', 'époque'], ['cette', 'occasion'], ['cette', 'fin'], ['cette', 'date'],
    ["l'", 'inverse'], ["l'", 'instar'], ["l'", 'époque'], ["l'", 'origine'], ["l'", 'occasion'], ["l'", 'unanimité'], ["l'", 'issue'], ["l'", 'heure'], ["l'", 'avenir'], ["l'", 'évidence'], ["l'", 'oral'], ["l'", 'écrit'], ["l'", 'image'], ["l'", 'intérieur'], ["l'", 'extérieur'],
    ['la', 'fois'], ['la', 'suite'], ['la', 'place'], ['la', 'rigueur'], ['la', 'limite'], ['la', 'lettre'], ['la', 'fin'], ['la', 'demande'], ['la', 'différence'], ['la', 'manière'], ['la', 'française'],
    ['ce', 'jour'], ['ce', 'niveau'], ['ce', 'point'], ['cette', 'étape'], ['mon', 'sens'], ['son', 'sens'], ['première', 'vue'], ['son', 'retour'], ['leur', 'retour'], ['un', 'moment'], ['chaque'], ['côté'], ['partir'],
    ["l'", 'aide'], ["l'", 'âge'], ["l'", 'égard'], ["l'", 'avance'], ["l'", 'heure'], ['la', 'majorité'], ['la', 'lumière'], ['la', 'base'], ['la', 'veille'], ['la', 'longue'], ['plein', 'temps'],
    ['juste', 'titre'], ['court', 'terme'], ['long', 'terme'], ['moyen', 'terme'], ['plusieurs', 'reprises'], ['chaque', 'fois'], ['tout', 'prix'], ['tout', 'moment'], ['nouveau'], ['présent'], ['jamais'], ['cause']
  ];
  const isIncise = (T, j) => INCISES.some(seq => seq.every((w, n) => T[j + n] && T[j + n].k === w));
  /* mots qui peuvent suivre « a » (avoir) : déterminants, adverbes fréquents, participes ; sinon on ne touche pas à « à » */
  const AFTER_AVOIR = new Set(['un', 'une', 'des', 'le', 'la', 'les', "l'", 'du', 'de', "d'", 'son', 'sa', 'ses', 'leur', 'leurs', 'ce', 'cet', 'cette', 'ces', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'notre', 'nos', 'votre', 'vos',
    'plusieurs', 'aucun', 'aucune', 'beaucoup', 'peu', 'toujours', 'déjà', 'pas', 'rien', 'souvent', 'encore', 'bien', 'trop', 'tout', 'tous', 'toutes', 'été', 'eu', 'fait', 'dit', 'pu', 'dû', 'vu', 'su', 'pris', 'mis', 'cru', 'voulu', 'reçu', 'perdu', 'obtenu', 'tenu', 'ouvert', 'offert', 'écrit', 'compris', 'appris', 'besoin', 'droit', 'lieu', 'tendance', 'intérêt', 'raison', 'tort']);
  const participle = t => !!t && isWord(t) && !isCap(t) && /(?:é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|it|ite|its|ites|ert|erte|erts|ertes|int|inte|ints|aint|ort|orte|ait|aite|aits|aites|ris|rise|mis|mise)$/.test(t.k) && t.k.length > 2;
  const avoirFollows = (T, j) => { const n = T[j]; if (!n || !isWord(n) || isCap(n)) return false; if (isIncise(T, j)) return false; return AFTER_AVOIR.has(n.k) || participle(n); };
  /* « il et … » : ce qui suit « est » — tout sauf un pronom ou un nom propre (« lui et elle » s'écrit avec « lui ») */
  const PRONOUNS = new Set(['il', 'ils', 'elle', 'elles', 'on', 'lui', 'eux', 'moi', 'toi', 'nous', 'vous', 'je', 'tu', "j'", 'ou', 'et', 'ni']);
  const DETS = new Set(['un', 'une', 'des', 'le', 'la', 'les', "l'", 'du', 'de', "d'", 'son', 'sa', 'ses', 'leur', 'leurs', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'notre', 'nos', 'votre', 'vos', 'ce', 'cet', 'cette', 'ces', 'chaque', 'plusieurs', 'certains', 'certaines', 'quelques', 'aucun', 'aucune', 'tout', 'tous', 'toute', 'toutes']);
  /* « elle et … » : seulement devant un adverbe, un adjectif ou un participe au féminin (« elle et son mari » est juste) */
  const ELLE_EST = new Set(['très', 'trop', 'toujours', 'souvent', 'déjà', 'encore', 'parfois', 'bien', 'mal', 'pas', 'aussi', 'donc', 'ainsi', 'désormais', 'alors', 'vraiment', 'assez', 'si', 'plutôt', 'tout', 'toute', 'née', 'nées', 'seule', 'seules', 'libre', 'libres', 'capable', 'capables', 'responsable', 'responsables', 'nécessaire', 'nécessaires', 'possible', 'impossible', 'enceinte', 'morte', 'mortes', 'importante', 'importantes', 'différente', 'différentes', 'valable', 'valables', 'nulle', 'nulles', 'soumise', 'soumises', 'tenue', 'tenues', 'prise', 'prises', 'mise', 'mises', 'faite', 'faites', 'dite', 'dites', 'contrainte', 'composée', 'définie', 'prévue', 'interdite', 'applicable', 'applicables', 'inférieure', 'supérieure', 'égale', 'opposable', 'opposables', 'en', 'ici', 'là']);
  const elleEst = n => !!n && isWord(n) && !isCap(n) && (ELLE_EST.has(n.k) || /(?:ée|ées)$/.test(n.k));
  const PREP = new Set(['à', 'de', "d'", 'du', 'sur', 'sous', 'en', 'pour', 'par', 'avec', 'sans', 'entre', 'vers', 'chez', 'contre', 'le', 'la', 'les', "l'", 'un', 'une', 'des', 'mot', 'pronom']);
  /* « quelque soit » : le genre vient du déterminant qui suit */
  const MASC = new Set(['le', 'un', 'son', 'ce', 'cet', 'mon', 'ton', 'notre', 'votre', 'leur', 'du']);
  const FEM = new Set(['la', 'une', 'sa', 'cette', 'ma', 'ta']);
  /* mots outils dont la répétition immédiate est une faute de frappe (« nous nous », « vous vous », « en en » sont justes) */
  const DUP = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'au', 'aux', 'et', 'est', 'dans', 'pour', 'par', 'sur', 'avec', 'sans', 'ce', 'cette', 'ces', 'sa', 'son', 'ses', 'leur', 'leurs', 'il', 'ils', 'que', 'ne', 'se', 'mais', 'donc', 'car', 'entre', 'vers', 'chez', 'contre', 'selon', 'lorsque', 'puisque', 'quand', 'comme']);   // pas « très très », « plus plus » (insistance)
  /* déterminants avant « grâce » / « face » : ce sont alors des noms (« la grâce a été accordée », « la face a changé ») */
  const DET = new Set(['la', 'le', 'une', 'un', 'sa', 'son', 'ma', 'ta', 'cette', 'de', 'du', 'des', 'leur', 'notre', 'votre', 'quelle', 'en', 'volte', 'pile', 'droit', 'recours', 'demande', 'mesure', 'mesures']);

  /* 1.52 : après « A » majuscule en début de phrase, ces mots font de « A » la préposition « À » (jamais le verbe avoir) */
  const AFTER_A_PREP = new Set(['la', 'le', 'les', "l'", 'ce', 'cet', 'cette', 'ces', 'un', 'une', 'des', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs',
    'partir', 'propos', 'titre', 'défaut', 'travers', 'terme', 'savoir', 'noter', 'retenir', 'voir', 'lire', 'suivre', 'condition', 'cause', 'chaque', 'tout', 'tous', 'toutes', 'quoi', 'qui', 'quel', 'quelle', 'quelles', 'quels',
    'moi', 'nous', 'vous', 'lui', 'elle', 'eux', 'peine', 'côté', 'droite', 'gauche', 'présent', 'plusieurs', 'cet', 'cette', 'force', 'juste', 'court', 'long', 'moyen', 'première', 'quelques', "d'", 'demi', 'nouveau', 'bientôt', 'jamais', 'vrai', 'bas', 'haut', 'bord', 'contre', 'mesure', 'raison', 'tort', 'moins', 'part', 'temps', 'domicile', 'distance']);
  /* 1.52 : mots qui peuvent précéder « d'avantage » (nom : « pas d'avantage fiscal ») — on ne touche pas */
  const DAVANTAGE_NO = new Set(['pas', 'plus', 'peu', 'point', 'trop', 'assez', 'beaucoup', 'tant', 'autant', 'moins', 'aucun', 'aucune', 'quel', 'quelle', 'type', 'sorte', 'genre', 'forme', 'espèce', 'notion', 'perte', 'absence', 'sans', 'guère', "l'", 'un', 'une', 'cet', 'ce', 'cette', 'de', "d'", 'et', 'ou', 'ni', 'comme']);
  /* 1.52 : ce qui suit « davantage » (adverbe) ; un adjectif qui suit (« d'avantage fiscal ») ferait un nom */
  const DAVANTAGE_AFTER = new Set(['de', "d'", 'que', "qu'", 'encore', 'pour', 'sur', 'dans', 'en', 'à', 'au', 'aux', 'les', 'la', 'le', 'et', 'ou', 'ni', 'mais', 'car', 'donc', 'si', 'quand', 'lorsque', 'avec', 'sans', 'par', 'chez', 'vers', 'depuis', 'pendant', 'afin', 'alors', 'puis', 'ensuite', 'aujourd\'hui', 'demain', 'ici', 'là', 'chaque', 'ces', 'cette', 'ce', 'cet', 'ses', 'sa', 'son', 'leur', 'leurs', 'nos', 'notre', 'vos', 'votre', 'mes', 'ma', 'mon']);
  /* 1.52 : abréviations usuelles suivies d'un point : la minuscule qui suit n'est pas un début de phrase */
  const ABBR = new Set(['etc', 'art', 'arts', 'cass', 'civ', 'com', 'soc', 'crim', 'chap', 'sect', 'suiv', 'préc', 'prec', 'resp', 'fasc', 'ibid', 'idem', 'trad', 'coll', 'spéc', 'spec', 'édit', 'janv', 'févr', 'fevr', 'sept', 'sep', 'oct', 'nov', 'déc', 'dec', 'juil', 'juill', 'plén', 'plen', 'réq', 'req', 'rép', 'rep', 'obs', 'note', 'comm', 'comp', 'cont', 'conf', 'contra', 'concl', 'doctr', 'somm', 'panor', 'chron', 'bull', 'gaz', 'rec', 'mixte', 'min', 'max', 'env', 'approx', 'boul', 'fig', 'tabl', 'ann', 'adde', 'sqq', 'infra', 'supra', 'loc', 'cit', 'vol', 'tome', 'paragr', 'parag', 'alin', 'num', 'nos', 'http', 'https', 'www', 'exp', 'sup', 'inf', 'cf', 'ex', 'vs', 'cad', 'dir', 'éd', 'ed', 'ouvr', 'colloq', 'univ', 'fac', 'prof', 'dr', 'me', 'mme', 'mlle', 'mr', 'mgr', 'st', 'ste', 'sté', 'cie', 'ets', 'sarl', 'sas', 'eurl', 'bd', 'av', 'imp', 'pl', 'rte', 'ch', 'cedex', 'tél', 'tel', 'fax', 'mob', 'port', 'kg', 'mg', 'ml', 'cl', 'km', 'cm', 'mm', 'hab', 'habit', 'pers', 'moy', 'tot', 'nb', 'nbre', 'qté', 'pdt', 'cpdt', 'cpt', 'ms', 'ns', 'vs', 'tjs', 'bcp', 'svt', 'pcq', 'pr', 'ds', 'ac', 'mdr']);

  /* ============================================================
     1.66 : règles supplémentaires (homophones, conjugaison, accords, participe / infinitif)
     Toujours le même principe : un contexte qui ne laisse AUCUN doute, sinon rien. Les règles qui demandent de savoir si
     un mot existe (« mangent », « parties », « mangé ») consultent le dictionnaire complet (js/dico.js) ou, avant son
     chargement, le lexique courant (js/lexique.js) ; sans l'un ni l'autre, elles se taisent.
     Les règles marquées « sûres » (SURE) peuvent être appliquées d'office par corr.js (réglage « Corriger d'office ») :
     orthographe pure, sans lecture possible autre que la faute (« d'ou », « si il », « je peut », « a partir de »…).
     ============================================================ */
  let LEXSET = null;
  function known(w) {
    const D = window.AlixoDico;
    if (D && D.ready && D.ready()) return D.has(w);
    if (!LEXSET) { const src = window.ALIXO_LEXIQUE; if (!src) return false; LEXSET = new Set(String(src).split(' ')); }
    return LEXSET.has(w);
  }
  const SURE = new Set();                       // textes des règles sûres (corr.js : sureTypo)
  const low = t => !!t && isWord(t) && !isCap(t);
  const S = words => new Set(words.split(' '));
  /* pronoms clitiques qui peuvent s'intercaler entre le sujet et le verbe (« ils ne le mangent ») */
  const CLIT = S("ne n' se s' le la les l' y en me m' te t' lui leur nous vous");
  /* conjugaisons irrégulières fautives : sujet → forme tapée → forme juste */
  const CONJ = {
    je: { peut: 'peux', veut: 'veux', vaut: 'vaux', fait: 'fais', dit: 'dis', doit: 'dois', sait: 'sais', voit: 'vois', vas: 'vais', prend: 'prends', met: 'mets', vient: 'viens', tient: 'tiens', peu: 'peux' },
    tu: { peut: 'peux', veut: 'veux', vaut: 'vaux', fait: 'fais', dit: 'dis', doit: 'dois', sait: 'sais', voit: 'vois', va: 'vas', est: 'es', a: 'as', ai: 'as', prend: 'prends', met: 'mets', vient: 'viens', tient: 'tiens', peu: 'peux' },
    il: { peux: 'peut', veux: 'veut', fais: 'fait', dois: 'doit', sais: 'sait', vais: 'va', vas: 'va', suis: 'est', ai: 'a', as: 'a', prends: 'prend', viens: 'vient', tiens: 'tient', mets: 'met' },
    ils: { peut: 'peuvent', peux: 'peuvent', veut: 'veulent', doit: 'doivent', fait: 'font', va: 'vont', a: 'ont', est: 'sont', sait: 'savent', dit: 'disent', prend: 'prennent', vient: 'viennent', tient: 'tiennent', met: 'mettent', voit: 'voient' }
  };
  CONJ.elle = CONJ.on = CONJ.il; CONJ.elles = CONJ.ils;
  const CONJ_SURE = S('peux peut veux veut dois doit');
  /* « tu » participe de « se taire » (« il s'est tu ») : pas un sujet */
  const TU_NOT_SUBJ = S("est était sont ont a avait été fut se s' soit ai as avons avez");
  /* mots en -e après « ils » qui ne sont pas des verbes (« ils comme… ») */
  const NOT_VERB_E = S('comme même mêmes ensemble presque encore entre contre parce que quoi lorsque puisque quelque autre autres seule seules simple tout toute');
  /* auxiliaire avoir (+ participe passé, jamais l'infinitif) */
  const AVOIR = S('ai as a avons avez ont avais avait avions aviez avaient aurai auras aura aurons aurez auront aurais aurait aurions auriez auraient ayant avoir');
  const A_SUBJ = S("il elle on qui n' l' m' t' cela ça");   // « a » est le verbe seulement après un sujet sûr (sinon : préposition « a manger » → « à manger »)
  const ADV1 = S('pas bien mal déjà toujours jamais souvent beaucoup trop enfin vraiment encore aussi tout rien plus point');
  /* noms et adjectifs en -er dont la forme en -é existe aussi (jamais des infinitifs après « avoir ») */
  const NOUN_ER = S('hier cher fier amer hiver mer fer enfer ver léger premier dernier entier foyer loyer papier dossier quartier métier danger cancer laser poster leader manager starter super master boxer cocker bunker revolver scooter joker sweater blazer cluster polder éther cuiller clocher rocher boucher plancher berger fermier banquier routier ouvrier officier grenier courrier collier soulier atelier cahier chantier sentier panier pommier palier verger');
  /* verbes de modalité / futur proche suivis d'un infinitif */
  const MODAL = S('peux peut peuvent pouvons pouvez pouvait pouvaient pourrait pourraient pourra pourront dois doit doivent devons devez devait devaient devrait devraient devra devront vais vas va vont allons allez allait allaient veux veut veulent voulons voulez voulait voulaient voudrait voudraient faut fallait faudrait faudra');
  /* noms ou adjectifs en -é dont l'infinitif en -er existe (« pour marché » n'est pas « pour marcher ») */
  const NOUN_E = S('marché passé député salarié employé associé délégué préposé assuré intéressé condamné accusé blessé invité abonné retraité allié attaché chargé fiancé émigré immigré réfugié licencié diplômé handicapé intimé appelé concerné donné risqué procédé résumé cliché légué curé aîné protégé privé arrêté décédé mandaté libéré été côté gré pré degré carré péché comité café thé bébé clé pâté doigté canapé jeté raté pavé fossé lycée musée né mêlé usé âgé aisé osé rosé fâché décidé dévoué sensé censé doué aimé gâté inné inusité séparé marié divorcé veuf obligé engagé avisé averti averé avéré élevé buté entêté indiqué conseillé recommandé déconseillé contre-indiqué approprié adapté requis préjugé congé liseré');
  const POUR_INF = S('pour sans');
  const INF_CPL = S("à au aux en ce cela ça ceci leur lui y que qu' avec sur par dans");
  /* déterminants pluriels : le nom qui suit prend la marque du pluriel */
  const DET_PL = S('des ces mes tes ses nos vos aux quelques leurs');
  const LES_AFTER = S('pour par sur sous dans avec sans entre vers chez contre selon parmi après avant pendant depuis malgré tous toutes');
  const NO_PLURAL = S('tout bien mal très trop peu assez si tant aussi ainsi mieux que qui quoi lors dont un une deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt trente quarante cinquante soixante cent mille data media curriculum vitae quorum minimum maximum optimum alibi aparté leur plupart');
  const AIL = { travail: 'travaux', bail: 'baux', corail: 'coraux', émail: 'émaux', vitrail: 'vitraux', soupirail: 'soupiraux' };
  /* homophones */
  const SUBJ_OU = S("il ils elle elles on je j' tu nous vous l'on");
  const OU_NOUNS = S('moment jour époque cas instant endroit mesure pays ville année mois semaine soir matin temps période lieu');
  const PREP_SON = S('pour par dans avec sans sur sous de à chez contre selon malgré vers entre depuis pendant');
  const ON_VERB = S('peut doit va sait est a pourrait devrait voit trouve parle utilise appelle remarque constate observe considère retrouve obtient ne');
  const ON_BEFORE = S(', si et mais donc car quand lorsque puis ensuite alors');
  const CE_NOT = S("matin soir jour midi mois moment week lundi mardi mercredi jeudi vendredi samedi dimanche faisant que qui qu' dont sont n' ne est était sera fut - , .");
  const SES_CEST = S("un une le la ça cela pourquoi");
  const MES_MAIS = S("il elle on ils elles je j' nous vous tu ce c' cela ça si pas plutôt aussi surtout non oui alors encore également quand lorsque pourquoi comment");
  const PREP_MES = S('avec pour sur chez par dans entre contre vers selon');
  const PEU_PEUT = S("être avoir ne n' se s' y en le la les l' lui leur nous vous me m' te t' faire dire aller voir");
  const PEUT_PEU = S('un très trop assez depuis sous quelque');
  const SA_CA = S('fait dépend veut peut doit permet suffit sert montre prouve signifie explique arrive devient reste semble vaut coûte prend existe concerne correspond implique consiste');
  const LEURS_SUBJ = S("je tu il on ils ne n'");
  const LEUR_INVAR = S('biais gros mois fois fils cours os sens temps corps bras dos cas pas tas gras bois poids prix voix choix taux propos repos avis pays procès succès accès progrès excès recours parcours discours concours secours remords puits mépris refus abus');
  const QUELLE_QU = S('parce alors tandis dès afin');
  const QUELLE_VERB = S('pense pensent pensait crois croit croient estime estiment considère considèrent affirme affirment soutient prétend dit disent explique précise rappelle');
  const QUELLE_NEXT = S("ne n' se s' y en lui leur me m' te t'");
  const QUI_EST = S('très trop toujours souvent déjà parfois désormais vraiment assez plutôt né née nés nées');
  const X_A_X = S('peu petit pas mot goutte face côte tête coude nez bout porte main un deux trois jour pied corps');
  const A_LOC = { partir: S("de du des d'"), travers: S("le la les l' un une des ce cet cette ces son sa ses leur leurs") };

  function rules166(T, i, text, add) {
    const t = T[i], n = T[i + 1], n2 = T[i + 2], p = T[i - 1];
    const k = t.k;
    const gl = (a, b) => !!a && !!b && a.e === b.s - 1 && text[a.e] === ' ';
    const midCap = isCap(t) && !atStart(T, i);
    const subjOk = j => { const s = T[j]; if (!s || inverted(T, j) || (isCap(s) && !atStart(T, j))) return false; if (T[j - 1] && PREP.has(T[j - 1].k)) return false; if (s.k === 'elle' || s.k === 'elles') return subjectContext(T, j); return true; };
    /* skip : saute les clitiques après le jeton j (au plus 3) et renvoie l'indice du verbe */
    const skipClit = j => { let m = j + 1, c = 0; while (T[m] && CLIT.has(T[m].k) && c < 3 && (gl(T[m - 1], T[m]) || T[m - 1].e === T[m].s)) { m++; c++; } return m; };

    /* « d'ou », « jusqu'ou » → « d'où », « jusqu'où » */
    if ((k === "d'" || k === "jusqu'") && n && n.k === 'ou' && t.e === n.s) { add(t, n, t.w + (n.w === 'Ou' ? 'Où' : 'où'), '« Où » (le lieu) prend un accent : « d’où », « jusqu’où »', 'grammaire', true); return 1; }
    /* « n'et » → « n'est » */
    if (k === "n'" && n && n.k === 'et' && t.e === n.s) { add(t, n, t.w + 'est', 'Verbe être : « n’est »', 'grammaire', true); return 1; }
    /* « des que / des lors / des qu'il » → « dès » */
    if (k === 'des' && n && gl(t, n) && (n.k === 'que' || n.k === "qu'" || n.k === 'lors')) { add(t, t, sameCase(t.w, 'dès'), '« Dès que », « dès lors » : préposition « dès » (accent grave)', 'grammaire', true); return 1; }
    /* « se qui / se que / se dont » → « ce » */
    if (k === 'se' && n && gl(t, n) && (n.k === 'qui' || n.k === 'que' || n.k === "qu'" || n.k === 'dont')) { add(t, t, sameCase(t.w, 'ce'), '« Ce qui », « ce que » : pronom démonstratif « ce »', 'grammaire', true); return 1; }
    /* « peu a peu », « petit a petit », « pas a pas » : X a X → « à » */
    if (n && n.k === 'a' && n.w === 'a' && n2 && low(t) && n2.k === k && X_A_X.has(k) && gl(t, n) && gl(n, n2)) { add(t, n2, t.w + ' à ' + n2.w, `Locution « ${k} à ${k} » : préposition « à »`, 'grammaire', true); return 2; }
    /* « au fur et a mesure » */
    if (k === 'fur' && n && n.k === 'et' && n2 && n2.w === 'a' && T[i + 3] && T[i + 3].k === 'mesure') { add(n2, n2, 'à', '« Au fur et à mesure » : préposition « à »', 'grammaire', true); return 3; }
    /* « a partir de », « a travers le » → « à » ; « a peu près » ; « a cause de » en tête de proposition */
    if (t.w === 'a' && n && gl(t, n) && !(p && A_SUBJ.has(p.k))) {
      if (A_LOC[n.k] && n2 && A_LOC[n.k].has(n2.k)) { add(t, n, 'à ' + n.w, `Préposition « à » : « à ${n.k} »`, 'grammaire', true); return 1; }
      if (n.k === 'peu' && n2 && n2.k === 'près') { add(t, n2, 'à peu près', '« À peu près » : préposition « à »', 'grammaire', true); return 2; }
      if ((n.k === 'côté' || n.k === 'cote' || n.k === 'coté') && n2 && (n2.k === 'de' || n2.k === 'du' || n2.k === 'des' || n2.k === "d'")) { add(t, n, 'à côté', '« À côté de » : préposition « à », « côté » avec accents', 'grammaire'); return 1; }
      if (n.k === 'cause' && n2 && (n2.k === 'de' || n2.k === 'du' || n2.k === 'des' || n2.k === "d'") && (atStart(T, i) || (p && [',', 'et', 'mais', 'ou', 'donc', 'notamment', 'surtout', 'justement', 'seulement', 'uniquement', 'ni', 'est', 'était', 'sont', 'étaient', 'pas', 'non'].includes(p.k)))) { add(t, n, 'à cause', '« À cause de » : préposition « à »', 'grammaire'); return 1; }
      if (n.k === 'propos' && n2 && (n2.k === 'de' || n2.k === 'du' || n2.k === 'des' || n2.k === "d'")) { add(t, n, 'à propos', '« À propos de » : préposition « à »', 'grammaire'); return 1; }
    }
    /* « qui à été / eu / fait… » → « qui a » */
    if (k === 'qui' && n && n.k === 'à' && gl(t, n) && n2 && ['été', 'eu', 'fait', 'pu', 'dû', 'su', 'vu', 'dit', 'pris', 'mis', 'permis', 'rendu', 'obtenu', 'reçu', 'subi', 'commis'].includes(n2.k)) { add(t, n, t.w + ' a', 'Verbe avoir : « qui a » (on peut dire « qui avait »)', 'grammaire'); return 1; }
    /* « là ou il », « au moment ou elle », « dans le cas ou on » → « où » */
    if (n && n.k === 'ou' && n.w === 'ou' && gl(t, n) && n2 && SUBJ_OU.has(n2.k) && (k === 'là' || (OU_NOUNS.has(k) && low(t) && p && ['le', 'la', 'l\'', 'du', 'au', 'ce', 'cette', 'un', 'une', 'même', 'dernier', 'premier', 'jour', 'à'].includes(p.k)))) { add(t, n, t.w + ' où', '« Où » (le lieu, le moment) prend un accent', 'grammaire'); return 1; }

    /* conjugaison : sujet + forme fautive d'un verbe irrégulier (« je peut » → « je peux », « ils va » → « ils vont ») */
    if (CONJ[k] && n && !midCap && subjOk(i) && !(k === 'tu' && p && TU_NOT_SUBJ.has(p.k)) && !(k === 'je' && p && ['le', 'du', 'un', 'ce', 'au', 'mon', 'son'].includes(p.k))) {
      const j = skipClit(i), v = T[j];
      if (v && low(v) && (gl(T[j - 1], v) || T[j - 1].e === v.s) && !(T[j + 1] && T[j + 1].w === '-' && T[j + 1].s === v.e)) {
        const fix = CONJ[k][v.k];
        if (fix && j === i + 1) { add(t, v, t.w + ' ' + fix, `Conjugaison : « ${k} ${fix} »`, 'grammaire', CONJ_SURE.has(v.k) && (k === 'je' || k === 'tu' || k === 'il' || k === 'on')); return 1; }
        if (fix) { add(v, v, fix, `Conjugaison : « ${k} … ${fix} »`, 'grammaire'); return j - i; }
        if (k === 'je' && v.k === 'a' && j === i + 1) { add(t, v, sameCase(t.w, 'j’ai'), 'Conjugaison : « j’ai »', 'grammaire', true); return 1; }
      }
    }
    /* conjugaison des verbes réguliers (dictionnaire) : « ils mange » → « mangent », « ils mangeait » → « mangeaient »,
       « tu mange » → « manges », « je manges » → « mange » */
    if ((k === 'ils' || k === 'elles' || k === 'tu' || k === 'je') && n && !midCap && subjOk(i) && !(k === 'tu' && p && TU_NOT_SUBJ.has(p.k)) && !(k === 'je' && p && ['le', 'du', 'un', 'ce', 'au', 'mon', 'son'].includes(p.k))) {
      const j = skipClit(i); const v = T[j];
      if (v && low(v) && v.k.length >= 3 && (j === i + 1 ? gl(t, v) : gl(T[j - 1], v) || T[j - 1].e === v.s) && !NOT_VERB_E.has(v.k) && !CLIT.has(v.k) && !DETS.has(v.k) && !(T[j + 1] && T[j + 1].w === '-' && T[j + 1].s === v.e) && !(T[j + 1] && /^['’]/.test(T[j + 1].w))) {
        let fix = '';
        const w = v.k;
        if (k === 'ils' || k === 'elles') {
          if (/[^é]e$/.test(w) && known(w) && known(w + 'nt')) fix = w + 'nt';
          else if (/[^é]es$/.test(w) && known(w) && known(w.slice(0, -1) + 'nt')) fix = w.slice(0, -1) + 'nt';
          else if (/ait$/.test(w) && known(w) && known(w.slice(0, -3) + 'aient')) fix = w.slice(0, -3) + 'aient';
        } else if (k === 'tu') {
          if (/[^é]e$/.test(w) && known(w) && known(w + 's') && w !== 'me' ) fix = w + 's';
        } else if (/[^é]es$/.test(w) && known(w) && known(w.slice(0, -1)) && !DET_PL.has(w)) fix = w.slice(0, -1);
        if (fix) { add(v, v, v.w.slice(0, 1) + fix.slice(1), `Conjugaison : « ${k} ${fix} »`, 'grammaire'); return j - i; }
      }
    }
    /* participe passé après « avoir » : « il a manger » → « il a mangé » (on peut dire « il a pris ») */
    if (AVOIR.has(k) && (k !== 'a' || (p && A_SUBJ.has(p.k))) && n) {
      let j = i + 1; if (T[j] && ADV1.has(T[j].k) && T[j + 1] && gl(T[j], T[j + 1])) j++;
      const v = T[j];
      if (v && low(v) && gl(T[j - 1], v) && /er$/.test(v.k) && v.k.length >= 4 && !NOUN_ER.has(v.k) && !(T[j + 1] && (T[j + 1].w === '-' || /^['’]/.test(T[j + 1].w)) && T[j + 1].s === v.e) && known(v.k) && known(v.k.slice(0, -2) + 'é')) {
        const fix = v.w.slice(0, -2) + 'é';
        add(v, v, fix, `Participe passé après « avoir » : « ${k} ${fix} » (on peut dire « ${k} pris »)`, 'grammaire'); return j - i;
      }
    }
    /* infinitif après un verbe de modalité ou « pour / sans / afin de » : « il va mangé » → « manger » (on peut dire « il va prendre ») */
    {
      let ok = false, j = i + 1;
      if (MODAL.has(k) && low(t) && !(p && p.w === '-' && p.e === t.s) && !(n && n.w === '-' && n.s === t.e)) { ok = true; while (T[j] && CLIT.has(T[j].k) && j < i + 3) j++; }
      else if (POUR_INF.has(k) && low(t)) { ok = 'cpl'; if (T[j] && (T[j].k === 'se' || T[j].k === "s'")) j++; }
      else if (k === 'de' && p && (p.k === 'afin' || p.k === 'avant') && gl(p, t)) ok = true;
      const v = T[j];
      if (ok === 'cpl' && !(T[j + 1] && gl(T[j], T[j + 1]) && (DETS.has(T[j + 1].k) || INF_CPL.has(T[j + 1].k)))) ok = false;   // « pour validé son semestre » ; « sans liseré blanc » (nom) reste
      if (ok && v && low(v) && (gl(T[j - 1], v) || T[j - 1].e === v.s) && /[^é]é$/.test(v.k) && v.k.length >= 4 && !NOUN_E.has(v.k) && !(T[j + 1] && (T[j + 1].w === '-' || /^['’]/.test(T[j + 1].w)) && T[j + 1].s === v.e) && known(v.k) && known(v.k.slice(0, -1) + 'er')) {
        const fix = v.w.slice(0, -1) + 'er';
        add(v, v, fix, `Infinitif après « ${k} » : « ${fix} » (on peut dire « ${k} prendre »)`, 'grammaire'); return j - i;
      }
    }
    /* accord : déterminant pluriel + nom au singulier (« les partie » → « les parties », « des contrat ») */
    if ((DET_PL.has(k) || (k === 'les' && (atStart(T, i) || (p && LES_AFTER.has(p.k))))) && !midCap && n && low(n) && gl(t, n) && !(k === 'leurs' && !atStart(T, i) && !(p && PREP_SON.has(p.k)))) {
      const w = n.k;
      const nx = T[i + 2];
      const glued = nx && nx.s === n.e && (nx.w === '-' || nx.w === '.' || /^['’]/.test(nx.w));   // « chef-d'œuvre », « art. » (abréviation)
      if (w.length >= 3 && !/[sxz]$/.test(w) && !NO_PLURAL.has(w) && !glued && !(k === 'les' && /(?:er|ir|oir|re)$/.test(w)) && known(w)) {
        let pl = '';
        if (AIL[w]) pl = AIL[w];
        else if (known(w + 's')) pl = w + 's';
        else if (/al$/.test(w) && known(w.slice(0, -2) + 'aux')) pl = w.slice(0, -2) + 'aux';
        else if (/(?:eau|eu)$/.test(w) && known(w + 'x')) pl = w + 'x';
        if (pl) { add(n, n, n.w.slice(0, 1) + pl.slice(1), `Accord : « ${k} » est pluriel, le nom aussi (« ${k} ${pl} »)`, 'grammaire'); return 1; }
      }
    }
    /* « ils son » → « ils sont » ; « pour sont livre » → « pour son livre » */
    if ((k === 'ils' || k === 'elles') && n && n.k === 'son' && gl(t, n) && subjOk(i)) { add(t, n, t.w + ' sont', `Verbe être : « ${k} sont »`, 'grammaire'); return 1; }
    if (PREP_SON.has(k) && low(t) && n && n.k === 'sont' && gl(t, n) && n2 && low(n2) && !CLIT.has(n2.k)) { add(n, n, 'son', '« Son » (possessif), pas « sont » (verbe être)', 'grammaire'); return 1; }
    /* « Ont peut » → « On peut » (en tête de proposition) */
    if (k === 'ont' && n && gl(t, n) && ON_VERB.has(n.k) && !(n2 && n2.w === '-' && n2.s === n.e) && (atStart(T, i) || (p && ON_BEFORE.has(p.k)))) { add(t, t, sameCase(t.w, 'on'), '« On » (pronom sujet), pas « ont » (verbe avoir)', 'grammaire'); return 1; }
    /* « il ce trompe » → « il se trompe » */
    if ((k === 'il' || k === 'ils' || k === 'elle' || k === 'elles' || k === 'on') && n && n.k === 'ce' && gl(t, n) && n2 && low(n2) && gl(n, n2) && !CE_NOT.has(n2.k) && !DETS.has(n2.k) && subjOk(i)) { add(n, n, 'se', '« Se » (pronom réfléchi devant un verbe), pas « ce »', 'grammaire'); return 1; }
    /* « S'est un » en tête de phrase → « C'est un » */
    if (k === "s'" && n && n.k === 'est' && t.e === n.s && atStart(T, i) && n2 && gl(n, n2) && (DETS.has(n2.k) || ['ça', 'cela', 'pourquoi', 'vrai', 'faux', 'important', 'possible', 'impossible', 'nécessaire', 'là', 'ici', 'pas'].includes(n2.k))) { add(t, n, (t.w[0] === 'S' ? 'C' : 'c') + t.w.slice(1) + n.w, '« C’est » (cela est), pas « s’est »', 'grammaire'); return 1; }
    /* « ses un… », « ces la… » → « c'est » */
    if ((k === 'ses' || k === 'ces') && n && gl(t, n) && SES_CEST.has(n.k) && !(n2 && n2.w === '-' && n2.s === n.e)) { add(t, t, sameCase(t.w, 'c’est'), '« C’est » (cela est), pas « ' + k + ' »', 'grammaire'); return 1; }
    /* « mes il » → « mais il » ; « avec mais amis » → « avec mes amis » */
    if (k === 'mes' && n && gl(t, n) && MES_MAIS.has(n.k) && !(n2 && n2.w === '-' && n2.s === n.e)) { add(t, t, sameCase(t.w, 'mais'), '« Mais » (conjonction), pas le possessif « mes »', 'grammaire'); return 1; }
    if (PREP_MES.has(k) && low(t) && n && n.k === 'mais' && gl(t, n) && n2 && low(n2) && gl(n, n2) && !MES_MAIS.has(n2.k) && !CLIT.has(n2.k) && !DETS.has(n2.k) && !['ni', 'non', 'aussi', 'plutôt', 'encore', 'bien', 'sans', 'avec', 'pour', 'pas'].includes(n2.k)) { add(n, n, 'mes', '« Mes » (possessif), pas « mais »', 'grammaire'); return 1; }
    /* « il peu venir » → « il peut venir » ; « un peut » → « un peu » ; « à peut près » ; « peu à peut » */
    if ((k === 'il' || k === 'elle' || k === 'on' || k === 'ça' || k === 'cela') && n && n.k === 'peu' && gl(t, n) && n2 && low(n2) && gl(n, n2) && (PEU_PEUT.has(n2.k) || /(?:er|ir|re|oir)$/.test(n2.k) && n2.k.length >= 4) && (k === 'ça' || k === 'cela' || subjOk(i))) { add(n, n, 'peut', 'Verbe pouvoir : « ' + k + ' peut »', 'grammaire'); return 1; }
    if (k === 'peut' && p && gl(p, t) && !(n && n.w === '-' && n.s === t.e)) {
      if (PEUT_PEU.has(p.k) && !(p.k === 'un' && (atStart(T, i - 1) || (T[i - 2] && T[i - 2].k === "l'")))) { if (p.k === 'très' || p.k === 'trop') add(t, t, 'peu', `« ${p.k === 'très' ? 'Très' : 'Trop'} peu » : adverbe « peu », pas « peut » (verbe pouvoir)`, 'grammaire', true); else add(t, t, 'peu', '« Peu » (adverbe de quantité), pas « peut » (verbe pouvoir)', 'grammaire'); return 0; }
      if (p.k === 'à' && n && n.k === 'près') { add(t, t, 'peu', '« À peu près » : adverbe « peu »', 'grammaire', true); return 0; }
      if (p.k === 'à' && T[i - 2] && T[i - 2].k === 'peu') { add(t, t, 'peu', '« Peu à peu » : adverbe « peu »', 'grammaire', true); return 0; }
    }
    /* « sa fait », « sa dépend » → « ça » */
    if (k === 'sa' && n && gl(t, n) && SA_CA.has(n.k) && !(n2 && n2.w === '-' && n2.s === n.e)) { add(t, t, sameCase(t.w, 'ça'), '« Ça » (cela), pas le possessif « sa »', 'grammaire'); return 1; }
    /* « il leurs donne » → « leur » (pronom, invariable) */
    if (k === 'leurs' && p && gl(p, t) && n && low(n) && (LEURS_SUBJ.has(p.k) || ((p.k === 'elle' || p.k === 'elles') && subjectContext(T, i - 1))) && !inverted(T, i - 1)) { add(t, t, 'leur', '« Leur » devant un verbe est un pronom : il ne prend jamais de « s »', 'grammaire'); return 0; }
    /* « pour leur enfants » → « leurs » (possessif devant un nom pluriel) */
    if (k === 'leur' && p && PREP_SON.has(p.k) && gl(p, t) && n && low(n) && gl(t, n) && /s$/.test(n.k) && n.k.length >= 4 && !LEUR_INVAR.has(n.k) && !/(?:ons|ez)$/.test(n.k) && known(n.k) && known(n.k.slice(0, -1)) && !/(?:er|ir|re|oir)$/.test(n.k)) { add(t, t, 'leurs', '« Leurs » : possessif devant un nom pluriel', 'grammaire'); return 0; }
    /* « parce quelle » → « parce qu'elle » ; « il pense quelle ne » → « qu'elle » */
    if (k === 'quelle' && p && gl(p, t) && n && gl(t, n) && low(n) && n.k !== 'que' && n.k !== "qu'" && (QUELLE_QU.has(p.k) || (QUELLE_VERB.has(p.k) && QUELLE_NEXT.has(n.k)))) { add(t, t, 'qu’elle', '« Qu’elle » (que + elle), pas « quelle »', 'grammaire'); return 0; }
    /* « qui et très… » → « qui est » */
    if (k === 'qui' && n && n.k === 'et' && gl(t, n) && n2 && low(n2) && QUI_EST.has(n2.k)) { add(t, n, t.w + ' est', 'Verbe être : « qui est »', 'grammaire'); return 1; }
    /* « quelques soit » → « quel(le) que soit » */
    if (k === 'quelques' && n && n.k === 'soit' && gl(t, n) && n2 && (MASC.has(n2.k) || FEM.has(n2.k))) { add(t, n, sameCase(t.w, (FEM.has(n2.k) ? 'quelle' : 'quel') + ' que soit'), '« Quel(le) que soit » s’accorde avec le nom qui suit', 'grammaire'); return 1; }
    /* « celui la », « ce jour la » en fin de groupe → « celui-là », « ce jour-là » */
    if (n && n.w === 'la' && gl(t, n) && (!n2 || /^[,.;:!?)»]$/.test(n2.w))) {
      if (['celui', 'celle', 'ceux', 'celles'].includes(k)) { add(t, n, t.w + '-là', '« Celui-là » : trait d’union et accent sur « là »', 'grammaire'); return 1; }
      if (low(t) && p && ['ce', 'cet', 'cette', 'ces'].includes(p.k) && gl(p, t) && !['que', 'qui', 'dont', 'sont', 'est', 'fut', 'sera', 'était', 'serait'].includes(k)) { add(t, n, t.w + '-là', '« Ce ' + k + '-là » : trait d’union et accent sur « là »', 'grammaire'); return 1; }
    }
    /* « tout a fait » → « tout à fait » */
    if (k === 'tout' && n && n.w === 'a' && n2 && n2.k === 'fait' && gl(t, n) && gl(n, n2) && !atStart(T, i) && !(p && (DETS.has(p.k) || p.w === ',')) && !(T[i + 3] && (DETS.has(T[i + 3].k) || T[i + 3].k === "l'"))) { add(n, n, 'à', '« Tout à fait » : préposition « à »', 'grammaire'); return 2; }
    return -1;
  }

  /* ---------------- règles ---------------- */
  function check(text, opts) {
    text = String(text || ''); const level = (opts && opts.level) || 'standard';
    const T = tokens(text); const out = [];
    const add = (a, b, apres, regle, kind, sure) => { const avant = span(text, a, b); if (avant === apres) return; if (sure) SURE.add(regle); out.push(sure ? { avant, apres, kind: kind || 'grammaire', regle, at: a.s, sure: true } : { avant, apres, kind: kind || 'grammaire', regle, at: a.s }); };
    for (let i = 0; i < T.length; i++) {
      const t = T[i], n = T[i + 1], n2 = T[i + 2];
      if (!isWord(t)) continue;
      const k = t.k;
      const midCap = isCap(t) && !atStart(T, i);   // « Il Sole », « On » au milieu d'une phrase : nom propre, titre
      const glue = n && t.e === n.s - 1 && text[t.e] === ' ';   // un seul espace entre les deux mots
      const afterPrep = !!T[i - 1] && PREP.has(T[i - 1].k);       // « sur on et off », « de il » : pas un sujet

      /* il / elle / on + « à » → « a » ; « il y à » → « il y a » */
      if (n && n.k === 'à' && glue && (k === 'il' || k === 'on' || k === 'elle') && !inverted(T, i) && !midCap && !afterPrep) {
        const ok = (k === 'elle' ? subjectContext(T, i) : true) && avoirFollows(T, i + 2);
        if (ok) { add(t, n, t.w + ' a', `Verbe avoir : « ${k} a » (on peut dire « ${k} avait »)`); continue; }
      }
      if (k === 'y' && n && n.k === 'à' && glue && T[i - 1] && (T[i - 1].k === 'il' || T[i - 1].k === "n'") && !inverted(T, i - 1)) {
        add(t, n, t.w + ' a', 'Locution « il y a » : verbe avoir'); continue;
      }
      /* il / on / elle + « et » → « est » — jamais devant un déterminant : « il et sa femme » (pour « lui et sa femme ») */
      if (n && n.k === 'et' && glue && (k === 'il' || k === 'on' || k === 'elle') && !inverted(T, i) && !midCap && !afterPrep && n2 && isWord(n2) && !isCap(n2) && !PRONOUNS.has(n2.k) && !DETS.has(n2.k)) {
        const ok = k === 'elle' ? subjectContext(T, i) && elleEst(n2) : true;
        if (ok) { add(t, n, t.w + ' est', `Verbe être : « ${k} est » (on peut dire « ${k} était »)`); continue; }
      }
      /* « c'et » → « c'est » */
      if (k === "c'" && n && n.k === 'et' && t.e === n.s) { add(t, n, t.w + 'est', 'Verbe être : « c’est »'); continue; }
      /* ils / elles + « on » → « ont » */
      if (n && n.k === 'on' && glue && (k === 'ils' || k === 'elles') && !inverted(T, i) && !midCap && n2 && isWord(n2) && !isCap(n2)) {
        const ok = k === 'elles' ? subjectContext(T, i) && !['y', 'en', 'se', "s'", 'ne', "n'", 'le', 'la', 'les', "l'", 'lui', 'leur', 'nous', 'vous', 'me', "m'", 'te', "t'", 'a', 'est', 'peut', 'doit', 'va', 'sait'].includes(n2.k)
          : !['y', 'en', 'se', "s'", 'ne', "n'", 'a', 'est', 'peut', 'doit', 'va', 'sait', 'dit'].includes(n2.k);
        if (ok) { add(t, n, t.w + ' ont', `Verbe avoir : « ${k} ont » (on peut dire « ${k} avaient »)`); continue; }
      }
      /* il / on / elle + « c'est » + participe → « s'est » (« il c'est trompé ») */
      if (n && n.k === "c'" && glue && n2 && n2.k === 'est' && n.e === n2.s && (k === 'il' || k === 'on' || k === 'elle') && !inverted(T, i) && !midCap && participle(T[i + 3]) && (k !== 'elle' || subjectContext(T, i))) {
        add(n, n2, (n.w[0] === 'C' ? 'S' : 's') + n.w.slice(1) + n2.w, 'Verbe pronominal : « s’est » (« se » + être), pas « c’est »'); continue;
      }
      /* « si il(s) » → « s'il(s) » */
      if (k === 'si' && n && glue && (n.k === 'il' || n.k === 'ils') && !inverted(T, i + 1)) {
        add(t, n, sameCase(t.w, 's’' + n.w.toLowerCase()), 'Élision obligatoire : « s’il », « s’ils »'); continue;
      }
      /* « quelque soit » → « quel / quelle que soit » (selon le déterminant qui suit) */
      if ((k === 'quelque') && n && n.k === 'soit' && glue && n2 && (MASC.has(n2.k) || FEM.has(n2.k))) {
        add(t, n, sameCase(t.w, (FEM.has(n2.k) ? 'quelle' : 'quel') + ' que soit'), '« Quel(le) que soit » s’accorde avec le nom qui suit'); continue;
      }
      /* « sa va » → « ça va » */
      if (k === 'sa' && n && n.k === 'va' && glue && !(T[i + 2] && T[i + 2].w === '-')) {
        add(t, n, sameCase(t.w, 'ça') + ' ' + n.w, '« Ça » (cela), pas le possessif « sa »'); continue;
      }
      /* préposition « à » après grâce / face / quant / jusqu' / par rapport */
      if (n && n.k === 'a' && n2) {
        const prev = T[i - 1];
        let hit = '';
        if (k === "jusqu'" && t.e === n.s) hit = 'jusqu’';
        else if (k === 'quant' && glue) hit = 'quant';
        else if (k === 'rapport' && glue && prev && prev.k === 'par') hit = 'rapport';
        else if ((k === 'grâce' || k === 'face') && glue && isWord(n2) && !(prev && (DET.has(prev.k) || prev.k === "l'" || prev.k === "d'")) && !(k === 'face' && n2.k === 'face') && AFTER_AVOIR.has(n2.k) && !participle(n2) && !['été', 'eu', 'fait', 'pas', 'rien', 'toujours', 'déjà', 'souvent', 'encore', 'bien', 'trop', 'beaucoup', 'peu', 'besoin', 'droit', 'lieu', 'tendance', 'intérêt', 'raison', 'tort', 'tout', 'tous', 'toutes', 'plusieurs', 'aucun', 'aucune'].includes(n2.k)) hit = k;
        if (hit) { const a = k === 'rapport' ? prev : t; add(a, n, span(text, a, t) + (t.e === n.s ? '' : ' ') + (n.w === 'A' ? 'À' : 'à'), `Préposition « à » : « ${k === 'rapport' ? 'par rapport' : k === "jusqu'" ? 'jusqu’' : k} à »`); continue; }
      }
      /* 1.52 : « tout les » → « tous les », « toute les » → « toutes les » */
      if ((k === 'tout' || k === 'toute') && n && n.k === 'les' && glue && !midCap) {
        add(t, n, sameCase(t.w, k === 'tout' ? 'tous' : 'toutes') + ' les', '« Tous les », « toutes les » : « tout » s’accorde devant un déterminant pluriel'); continue;
      }
      /* 1.52 : « quand à / aux » → « quant à / aux » (pas devant un nombre ni une heure : « il vient quand à midi ») */
      if (k === 'quand' && n && glue && (n.k === 'à' || n.k === 'aux' || n.k === 'au') && n2 && isWord(n2) && !isCap(n2) && !/^\d/.test(n2.w) && !['midi', 'minuit', 'quelle', 'quel', 'nouveau', 'peu', 'peine', 'présent', 'partir', 'propos', 'nouveau', 'moins', 'plus', 'tort', 'raison', 'temps', 'moitié', 'côté', 'mi', 'demi', 'force', 'juste', 'titre', 'terme', 'ce', 'cet', 'cette', 'ces', 'son', 'sa', 'ses', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'leur', 'leurs', 'notre', 'nos', 'votre', 'vos', 'lui', 'elle', 'eux', 'elles', 'moi', 'toi', 'nous', 'vous', 'tout', 'tous', 'toute', 'toutes', 'chaque'].includes(n2.k) && (n.k !== 'au' || ['moins', 'plus', 'contraire', 'sujet', 'surplus', 'demeurant', 'reste', 'fond', 'principe'].includes(n2.k)) && (n.k !== 'aux' || !/^(?:dernières|premières|alentours|environs|alentour)$/.test(n2.k))) {
        add(t, n, sameCase(t.w, 'quant') + ' ' + n.w, '« Quant à » (en ce qui concerne), pas « quand » (le moment)'); continue;
      }
      /* 1.52 : « quant » qui n'est pas suivi de « à / au / aux » → « quand » (« quant il arrive ») */
      if (k === 'quant' && n && glue && !['à', 'a', 'au', 'aux', '-'].includes(n.k) && isWord(n) && !isCap(n) && !midCap) {
        add(t, t, sameCase(t.w, 'quand'), '« Quand » (le moment) ; « quant » ne s’emploie que dans « quant à »'); continue;
      }
      /* 1.52 : « est-ce-que » → « est-ce que » */
      if (k === 'est' && n && n.w === '-' && n.e === T[i + 2]?.s && t.e === n.s && T[i + 2].k === 'ce' && T[i + 3] && T[i + 3].w === '-' && T[i + 3].s === T[i + 2].e && T[i + 4] && T[i + 4].k === 'que' && T[i + 4].s === T[i + 3].e) {
        add(t, T[i + 4], sameCase(t.w, 'est-ce que'), '« Est-ce que » : un seul trait d’union, entre « est » et « ce »'); i += 4; continue;
      }
      /* 1.52 : « bien sur » → « bien sûr » (locution : début de phrase, entre virgules, ou suivie de « que ») — « il compte bien sur lui » reste */
      if (k === 'bien' && n && n.k === 'sur' && glue && !midCap && (atStart(T, i) || (T[i - 1] && T[i - 1].w === ',') || !n2 || n2.w === ',' || n2.k === 'que' || n2.k === "qu'" || n2.w === '.' || n2.w === '!')) {
        add(t, n, t.w + ' sûr', '« Bien sûr » (évidemment) prend un accent circonflexe'); continue;
      }
      /* 1.52 : « A » en début de phrase devant un déterminant ou un pronom → « À » */
      if (t.w === 'A' && atStart(T, i) && n && glue && AFTER_A_PREP.has(n.k)) {
        add(t, t, 'À', 'La préposition « à » garde son accent en majuscule : « À »'); continue;
      }
      /* 1.52 : « peut être que » / « , peut être » / « Peut être … » → « peut-être » ; « il peut être utile » reste */
      if (k === 'peut' && n && n.k === 'être' && glue && !midCap && (atStart(T, i) || (T[i - 1] && T[i - 1].w === ',') || (n2 && (n2.k === 'que' || n2.k === "qu'")))) {
        add(t, n, sameCase(t.w, 'peut-être'), '« Peut-être » (adverbe) prend un trait d’union ; « il peut être » (verbe) n’en prend pas'); continue;
      }
      /* 1.52 : « d'avantage » → « davantage » (adverbe) — « pas d'avantage fiscal » (nom) reste */
      if (k === "d'" && n && n.k === 'avantage' && t.e === n.s && !(T[i - 1] && (DAVANTAGE_NO.has(T[i - 1].k) || !isWord(T[i - 1]))) && (!n2 || !isWord(n2) || DAVANTAGE_AFTER.has(n2.k))) {
        add(t, n, sameCase(t.w, 'davantage'), '« Davantage » (plus) s’écrit en un mot'); continue;
      }
      /* 1.52 : « ces sont » → « ce sont », « ces fut » → « ce fut » */
      if (k === 'ces' && n && glue && ['sont', 'fut', 'furent', 'sera', 'seront', 'serait', 'seraient', 'soit', 'soient', 'étaient', 'était'].includes(n.k)) {
        add(t, n, sameCase(t.w, 'ce') + ' ' + n.w, '« Ce sont », « ce fut » : « ce » (pronom), pas « ces » (démonstratif pluriel)'); continue;
      }
      /* 1.52 : « sa sera / serait / été / ne » → « ça » */
      if (k === 'sa' && n && glue && ['sera', 'serait', 'été', 'ne', "n'"].includes(n.k) && !(T[i + 2] && T[i + 2].w === '-')) {
        const rep = n.k === 'été' ? sameCase(t.w, 'ça') + ' a été' : sameCase(t.w, 'ça') + (n.k === "n'" ? ' ' : ' ') + n.w;
        add(t, n, rep, '« Ça » (cela), pas le possessif « sa »'); continue;
      }
      /* 1.66 : règles supplémentaires (voir rules166) */
      { const r = rules166(T, i, text, add); if (r >= 0) { i += r; continue; } }
      /* mot outil répété : « le le », « de de » (même casse, ou majuscule de début de phrase) */
      if (n && glue && DUP.has(k) && n.k === k && (n.w === t.w || (atStart(T, i) && n.w === t.w.toLowerCase()))) {
        out.push({ avant: span(text, t, n), apres: t.w, kind: 'grammaire', regle: 'Mot répété', at: t.s }); i++; continue;
      }
    }
    /* 1.52 : mot qui finit en `end` — cherché dans une fenêtre de 60 caractères (avant : regex « …+$ » sur tout le début
       du texte à chaque signe trouvé, quadratique : 200 Ko de « mot , » figeaient la page) */
    const wordEnding = (text, end, dflt) => { const ws = text.slice(Math.max(0, end - 60), end).match(/[A-Za-zÀ-ÖØ-öø-ÿŒœ»)\]'’-]+$/); return ws ? ws[0] : dflt; };
    /* 1.52 : typographie (niveau standard) — espace avant la virgule, signes doublés « ,, » « ;; », « .. » (pas « … » ni « ... ») */
    {
      let re = /([A-Za-zÀ-ÖØ-öø-ÿŒœ»)\]'’]) ,(?=\s|$)/g, m;
      while ((m = re.exec(text))) {
        const word = wordEnding(text, m.index + 1, m[1]);
        out.push({ avant: word + ' ,', apres: word + ',', kind: 'typographie', regle: 'Pas d’espace avant la virgule', at: m.index + 1 - word.length });
      }
      re = /([A-Za-zÀ-ÖØ-öø-ÿŒœ»)\]])(,,|;;)(?=\s|$)/g;
      while ((m = re.exec(text))) {
        const word = wordEnding(text, m.index + 1, m[1]);
        out.push({ avant: word + m[2], apres: word + m[2][0], kind: 'typographie', regle: 'Signe de ponctuation doublé', at: m.index + 1 - word.length });
      }
      re = /([A-Za-zÀ-ÖØ-öø-ÿŒœ»)\]])\.\.(?=\s|$)/g;
      while ((m = re.exec(text))) {
        if (text[m.index + 3] === '.') continue;
        const word = wordEnding(text, m.index + 1, m[1]);
        out.push({ avant: word + '..', apres: word + '.', kind: 'typographie', regle: 'Deux points à la suite : un seul point (ou des points de suspension « … »)', at: m.index + 1 - word.length });
      }
    }
    /* 1.66 : typographie (niveaux standard et strict) — doubles espaces entre deux mots, espace avant le point,
       virgule collée entre deux mots (jamais entre deux chiffres : « 1,5 ») */
    if (level !== 'leger') {
      const nextWord = from => { const w = text.slice(from, from + 60).match(/^[A-Za-zÀ-ÖØ-öø-ÿŒœ\d'’-]+/); return w ? w[0] : ''; };
      /* exactement deux espaces entre deux mots (trois ou plus, ou après un chiffre ou « : » : alignement voulu) */
      let re = /([A-Za-zÀ-ÖØ-öø-ÿŒœ.,;!?»)\]'’]) {2}(?=[A-Za-zÀ-ÖØ-öø-ÿŒœ«(])/g, m;
      while ((m = re.exec(text))) {
        const word = /[A-Za-zÀ-ÖØ-öø-ÿŒœ]/.test(m[1]) ? wordEnding(text, m.index + 1, m[1]) : m[1];
        if (/[\s]/.test(text[m.index - 1] || '') && !/[A-Za-zÀ-ÖØ-öø-ÿŒœ]/.test(m[1])) continue;
        const after = nextWord(m.index + m[0].length);
        const regle = 'Double espace : une seule espace entre deux mots';
        SURE.add(regle);
        out.push({ avant: word + m[0].slice(1) + after, apres: word + ' ' + after, kind: 'typographie', regle, at: m.index + 1 - word.length, sure: true });
      }
      re = /([A-Za-zÀ-ÖØ-öø-ÿŒœ]) \.(?=\s*$|\s+[A-ZÀ-ÖØ-ÞŒ«"“(])/g;   // fin de phrase seulement (pas « serve-web.js . 4180 »)
      while ((m = re.exec(text))) {
        const word = wordEnding(text, m.index + 1, m[1]);
        out.push({ avant: word + ' .', apres: word + '.', kind: 'typographie', regle: 'Pas d’espace avant le point', at: m.index + 1 - word.length });
      }
      re = /(^|[^A-Za-zÀ-ÖØ-öø-ÿŒœ\d.\/@:_-])([A-Za-zÀ-ÖØ-öø-ÿŒœ]{2,}),([A-Za-zÀ-ÖØ-öø-ÿŒœ]{2,})(?=[\s.;:!?)]|$)/g;
      while ((m = re.exec(text))) {
        const at = m.index + m[1].length;
        out.push({ avant: m[2] + ',' + m[3], apres: m[2] + ', ' + m[3], kind: 'typographie', regle: 'Une espace après la virgule', at });
      }
    }
    /* 1.52 : minuscule après un point — quand le mot d'avant a au moins quatre lettres et n'est pas une abréviation
       (« art. 1240 », « C. civ. », « etc. », « Cass. soc. »), que le point est suivi d'un seul espace puis d'un mot en minuscules */
    for (let i = 1; i < T.length - 1; i++) {
      const dot = T[i]; if (dot.w !== '.') continue;
      const p = T[i - 1], n = T[i + 1];
      if (!isWord(p) || p.e !== dot.s || p.k.length < 4 || ABBR.has(p.k) || p.w === p.w.toUpperCase() || /\d/.test(p.w)) continue;
      if (!isWord(n) || n.k !== n.w || n.w.length < 2 || !/^[a-zà-ÿœæ]/.test(n.w) || dot.e !== n.s - 1 || text[dot.e] !== ' ') continue;
      if (ABBR.has(n.k) || /\d/.test(n.w) || (T[i + 2] && T[i + 2].w === '.' && T[i + 2].s === n.e)) continue;   // « etc. » après, « p. 12 »…
      out.push({ avant: n.w, apres: n.w[0].toUpperCase() + n.w.slice(1), kind: 'typographie', regle: 'Majuscule en début de phrase', at: n.s });
    }
    /* typographie française (niveau strict) : espace avant ; : ! ? — pas dans « 10:30 », « http:// », « :) » */
    if (level === 'strict') {
      const re = /([A-Za-zÀ-ÖØ-öø-ÿŒœ»)\]])([;:!?]+)(?=\s|$)/g; let m;
      while ((m = re.exec(text))) {
        if (m[2] === ':' && /\d/.test(text[m.index])) continue;
        const word = wordEnding(text, m.index + 1, m[1]);
        const at = m.index + 1 - word.length;
        out.push({ avant: word + m[2], apres: word + ' ' + m[2], kind: 'typographie', regle: 'Typographie française : espace insécable avant « ' + m[2] + ' »', at });
      }
    }
    out.sort((a, b) => a.at - b.at);
    return out;
  }
  return { check, tokens, SURE, known };
})();
