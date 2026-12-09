/* ============================================================
   Alixo — complétion des fins de mot et de phrase par Tab (1.66.0)
   Moteur entièrement local : aucun appel réseau, aucune IA, rien n'est stocké (l'index est reconstruit à chaque session).
   Trois sources, de la plus sûre à la plus générale :
     1. expressions toutes faites par spécialité (PHRASES, filtrées par le profil : specAllowed) — « il convient de distinguer »,
        « en l’espèce », « le diagnostic différentiel »… proposées dès que les deux derniers mots tapés en forment le début ;
     2. suite de la phrase apprise sur les séances de l'utilisateur (trigrammes, repli bigrammes, seuils de confiance) ;
     3. fin du mot en cours (vocabulaire de l'utilisateur, termes de spécialité, lexique de fréquence js/lexique.js ;
        js/dico.js sert seulement à valider).
   Affichage : texte fantôme #complete-ghost (position: fixed, HORS de #blocks — sur le modèle de #calc-ghost), à la police,
   la taille, la graisse et l'interligne exacts du texte au curseur. Tab l'insère (execCommand insertText : événement input
   normal, donc historique, co-édition, correcteur et pages suivent), Échap ou toute autre frappe le retire.
   Branchement dans app.js : gestionnaire input (onInput) et keydown des blocs (visibleFor / canAccept / accept / dismiss).
   ============================================================ */
'use strict';

window.AlixoComplete = (() => {
  /* ---------------- expressions par spécialité ----------------
     Clés : celles du profil (OB_SPECIALITES) regroupées comme specAllowed — 'sante' couvre médecine, pharmacie, odontologie,
     maïeutique, kiné ; 'economie' couvre économie, gestion, finance ; 'sciences' couvre aussi maths ; 'agriculture' est prête
     pour la spécialité du même nom. 'general' vaut pour tout le monde. */
  const PHRASES = {
    general: [
      'dans un premier temps', 'dans un second temps', 'dans un troisième temps', 'en premier lieu', 'en second lieu', 'en dernier lieu',
      'il convient de distinguer', 'il convient de rappeler que', 'il convient de souligner que', 'il convient de préciser que',
      'il convient de s’interroger sur', 'il convient de nuancer', 'il importe de souligner que', 'il apparaît ainsi que',
      'il en résulte que', 'il en va de même pour', 'force est de constater que', 'dans la mesure où', 'en ce qui concerne',
      'à cet égard', 'à titre d’exemple', 'en d’autres termes', 'autrement dit', 'par conséquent', 'en conséquence',
      'par ailleurs', 'de surcroît', 'd’une part', 'd’autre part', 'du point de vue de', 'au regard de', 'à l’inverse',
      'à l’instar de', 'au sein de', 'à la lumière de', 'compte tenu de', 'dans le cadre de', 'tout au long de',
      'en définitive', 'pour conclure', 'il est nécessaire de', 'il est important de noter que', 'on peut se demander si',
      'on peut en déduire que', 'ce qui signifie que', 'ce qui explique que', 'de manière générale', 'd’une manière générale',
      'la question se pose de savoir si', 'nous verrons dans un premier temps', 'il faut toutefois nuancer', 'la mise en œuvre',
      'la prise en compte', 'un certain nombre de', 'de plus en plus', 'de moins en moins', 'en tout état de cause',
      'à plus forte raison', 'sans pour autant', 'quant à la question de', 'il s’agit avant tout de'
    ],
    droit: [
      'en l’espèce', 'en l’état actuel du droit', 'il résulte de ce qui précède que', 'aux termes de l’article',
      'en vertu de l’article', 'en application de l’article', 'au visa de l’article', 'sur le fondement de l’article',
      'au sens de l’article', 'la Cour de cassation considère que', 'la Cour de cassation a jugé que',
      'la Cour de cassation rejette le pourvoi', 'la Cour de cassation casse et annule', 'la cour d’appel a retenu que',
      'la chambre commerciale de la Cour de cassation', 'la première chambre civile', 'la deuxième chambre civile',
      'la troisième chambre civile', 'la chambre sociale', 'la chambre criminelle', 'l’assemblée plénière', 'le Conseil d’État',
      'le Conseil constitutionnel', 'la Cour européenne des droits de l’homme', 'la Cour de justice de l’Union européenne',
      'il est de jurisprudence constante que', 'selon une jurisprudence constante', 'un revirement de jurisprudence',
      'la portée de l’arrêt', 'le sens de l’arrêt', 'la valeur de l’arrêt', 'le problème de droit', 'les faits sont les suivants',
      'la solution retenue par', 'les juges du fond', 'le pouvoir souverain d’appréciation des juges du fond', 'la charge de la preuve',
      'la responsabilité civile délictuelle', 'la responsabilité contractuelle', 'la responsabilité du fait des choses',
      'le fait générateur', 'le lien de causalité', 'le préjudice subi', 'la force majeure', 'l’ordre public', 'les bonnes mœurs',
      'le principe de légalité', 'le principe de la liberté contractuelle', 'la force obligatoire du contrat',
      'l’effet relatif des contrats', 'les vices du consentement', 'l’erreur sur les qualités essentielles', 'la nullité relative',
      'la nullité absolue', 'le recours pour excès de pouvoir', 'le juge administratif', 'le juge judiciaire',
      'la séparation des pouvoirs', 'le bloc de constitutionnalité', 'la question prioritaire de constitutionnalité',
      'le droit positif', 'la doctrine majoritaire', 'sous réserve de', 'à peine de nullité', 'de plein droit', 'à titre subsidiaire',
      'le cas échéant', 'il appartient au juge de', 'sauf disposition contraire', 'l’obligation de moyens', 'l’obligation de résultat',
      'la théorie de l’imprévision', 'le Code civil dispose que', 'la Convention européenne des droits de l’homme',
      'le principe du contradictoire', 'l’autorité de la chose jugée', 'les droits de la défense'
    ],
    sante: [
      'le diagnostic différentiel', 'le diagnostic positif', 'le diagnostic étiologique', 'l’examen clinique retrouve',
      'l’interrogatoire retrouve', 'les antécédents personnels et familiaux', 'les facteurs de risque cardiovasculaire',
      'le motif de consultation', 'l’histoire de la maladie', 'la prise en charge thérapeutique', 'la prise en charge initiale',
      'le traitement de première intention', 'en première intention', 'en deuxième intention', 'en l’absence de contre-indication',
      'les effets indésirables', 'les interactions médicamenteuses', 'la balance bénéfice-risque', 'le mécanisme d’action',
      'le tableau clinique', 'les signes cliniques', 'les signes de gravité', 'les examens complémentaires', 'le bilan biologique',
      'la numération formule sanguine', 'l’ionogramme sanguin', 'la fonction rénale', 'le bilan hépatique', 'l’électrocardiogramme',
      'la radiographie thoracique', 'le scanner thoraco-abdomino-pelvien', 'l’échographie abdominale', 'le pronostic vital',
      'le pronostic fonctionnel', 'la surveillance clinique et biologique', 'l’éducation thérapeutique du patient',
      'une insuffisance cardiaque', 'une insuffisance rénale aiguë', 'l’hypertension artérielle', 'le diabète de type 2',
      'l’infarctus du myocarde', 'l’accident vasculaire cérébral', 'l’embolie pulmonaire', 'la thrombose veineuse profonde',
      'la fréquence cardiaque', 'la pression artérielle', 'la saturation en oxygène', 'la fréquence respiratoire', 'le choc septique',
      'une antibiothérapie probabiliste', 'adaptée à l’antibiogramme', 'la voie d’administration', 'la demi-vie d’élimination',
      'le volume de distribution', 'la clairance rénale', 'l’accouchement par voie basse', 'la rééducation fonctionnelle',
      'les amplitudes articulaires', 'le bilan diagnostique kinésithérapique', 'la prévention primaire', 'la prévention secondaire',
      'selon les recommandations de la HAS', 'les recommandations de bonne pratique', 'le consentement libre et éclairé',
      'la iatrogénie médicamenteuse', 'la surveillance de la tolérance'
    ],
    economie: [
      'toutes choses égales par ailleurs', 'à court terme', 'à moyen terme', 'à long terme', 'le taux de croissance',
      'le produit intérieur brut', 'le taux de chômage', 'le taux d’intérêt', 'le taux d’inflation', 'la politique monétaire',
      'la politique budgétaire', 'la Banque centrale européenne', 'l’offre et la demande', 'le marché du travail',
      'la concurrence pure et parfaite', 'les rendements d’échelle', 'le coût marginal', 'la productivité du travail',
      'le pouvoir d’achat', 'la balance commerciale', 'la balance des paiements', 'la dette publique', 'le déficit public',
      'les agents économiques', 'l’équilibre de marché', 'l’élasticité-prix de la demande', 'la courbe de Phillips',
      'l’effet d’éviction', 'les défaillances de marché', 'les externalités négatives', 'l’asymétrie d’information',
      'l’aléa moral', 'la sélection adverse', 'la théorie des jeux', 'l’équilibre de Nash', 'la valeur ajoutée',
      'le chiffre d’affaires', 'le résultat net', 'le résultat d’exploitation', 'l’excédent brut d’exploitation',
      'la capacité d’autofinancement', 'le besoin en fonds de roulement', 'le fonds de roulement', 'la trésorerie nette',
      'le compte de résultat', 'les capitaux propres', 'les dotations aux amortissements', 'le seuil de rentabilité',
      'la rentabilité économique', 'la rentabilité financière', 'l’effet de levier', 'le coût du capital', 'la valeur actuelle nette',
      'le taux de rentabilité interne', 'les flux de trésorerie', 'le plan de financement', 'le contrôle de gestion',
      'les parties prenantes', 'la création de valeur', 'la division internationale du travail', 'les avantages comparatifs',
      'les marchés financiers', 'la politique de change', 'les anticipations rationnelles', 'la main invisible du marché'
    ],
    commerce: [
      'la stratégie marketing', 'le marketing mix', 'la segmentation du marché', 'la part de marché', 'la zone de chalandise',
      'la politique de prix', 'la politique de distribution', 'la politique de communication', 'le cycle de vie du produit',
      'la notoriété de la marque', 'l’image de marque', 'la fidélisation de la clientèle', 'la relation client',
      'la satisfaction client', 'l’expérience client', 'le parcours client', 'le comportement du consommateur', 'le panier moyen',
      'le taux de conversion', 'le taux de marge', 'le taux de marque', 'le prix de vente hors taxes',
      'le prix de vente toutes taxes comprises', 'le coût d’acquisition client', 'la force de vente', 'la négociation commerciale',
      'l’argumentaire de vente', 'le traitement des objections', 'la prospection commerciale', 'l’étude de marché',
      'l’analyse SWOT', 'l’analyse PESTEL', 'les cinq forces de Porter', 'la matrice BCG', 'l’avantage concurrentiel',
      'le marketing digital', 'le commerce en ligne', 'la grande distribution', 'la chaîne logistique', 'le point de vente',
      'la proposition de valeur', 'le plan d’action commercial', 'la cible de clientèle', 'le positionnement de la marque'
    ],
    staps: [
      'l’activité physique et sportive', 'l’éducation physique et sportive', 'la fréquence cardiaque maximale',
      'la fréquence cardiaque de repos', 'la consommation maximale d’oxygène', 'la vitesse maximale aérobie',
      'la puissance maximale aérobie', 'le seuil anaérobie', 'la filière aérobie', 'la filière anaérobie lactique',
      'la filière anaérobie alactique', 'la contraction musculaire', 'les fibres musculaires', 'l’unité motrice',
      'le système nerveux central', 'la récupération active', 'la charge d’entraînement', 'la planification de l’entraînement',
      'le cycle d’entraînement', 'le travail fractionné', 'la préparation physique', 'la préparation mentale',
      'la performance sportive', 'les qualités physiques', 'la force maximale', 'la coordination motrice',
      'l’apprentissage moteur', 'les habiletés motrices', 'le développement moteur', 'la sociologie du sport',
      'le sport de haut niveau', 'l’activité physique adaptée', 'la prévention des blessures', 'les situations d’apprentissage',
      'le contenu d’enseignement', 'le retour au calme', 'la dépense énergétique', 'le métabolisme de base'
    ],
    histgeo: [
      'au lendemain de la Seconde Guerre mondiale', 'la Première Guerre mondiale', 'la Seconde Guerre mondiale', 'la guerre froide',
      'la Révolution française', 'la révolution industrielle', 'l’Ancien Régime', 'la IIIe République', 'la Ve République',
      'le régime de Vichy', 'la construction européenne', 'la chute du mur de Berlin', 'l’entre-deux-guerres',
      'l’époque contemporaine', 'au début du XXe siècle', 'à la fin du XIXe siècle', 'dans la seconde moitié du',
      'dans la première moitié du', 'le contexte historique', 'les sources historiques', 'l’aménagement du territoire',
      'les dynamiques territoriales', 'les espaces ruraux', 'les espaces urbains', 'la métropolisation', 'l’étalement urbain',
      'les flux migratoires', 'les inégalités socio-spatiales', 'le développement durable', 'les acteurs territoriaux',
      'à différentes échelles', 'à l’échelle mondiale', 'à l’échelle nationale', 'à l’échelle locale', 'les puissances émergentes',
      'le croquis de synthèse', 'la légende du croquis', 'la nature du document', 'le contexte de production du document'
    ],
    lettres: [
      'le registre lyrique', 'le registre pathétique', 'le registre tragique', 'le registre comique', 'le registre épique',
      'les figures de style', 'la métaphore filée', 'le champ lexical de', 'le point de vue interne', 'le point de vue omniscient',
      'le point de vue externe', 'le discours indirect libre', 'le schéma narratif', 'le personnage principal',
      'la double énonciation', 'le mouvement littéraire', 'le siècle des Lumières', 'la thèse défendue par l’auteur',
      'l’auteur cherche à', 'l’auteur met en évidence', 'dans cet extrait', 'dans ce passage', 'cet extrait met en évidence',
      'on peut se demander dans quelle mesure', 'dans quelle mesure', 'en quoi ce texte', 'le commentaire composé',
      'l’explication de texte', 'le sujet invite à', 'les termes du sujet', 'la condition humaine', 'le libre arbitre',
      'la conscience de soi', 'l’impératif catégorique', 'le contrat social', 'l’état de nature', 'l’existence précède l’essence',
      'je pense donc je suis', 'l’allégorie de la caverne', 'on peut objecter que', 'il semble pourtant que',
      'le lecteur est invité à', 'la portée argumentative du texte'
    ],
    sciences: [
      'on en déduit que', 'on en conclut que', 'd’après le théorème de', 'd’après le théorème de Pythagore',
      'd’après le théorème de Thalès', 'd’après le théorème des valeurs intermédiaires', 'démontrons par récurrence que',
      'supposons par l’absurde que', 'pour tout entier naturel', 'pour tout réel', 'la fonction est continue sur',
      'la fonction est dérivable sur', 'la fonction est strictement croissante sur', 'la fonction est strictement décroissante sur',
      'le tableau de variations', 'la suite est convergente', 'l’ensemble des solutions', 'l’équation admet une unique solution',
      'la loi normale', 'la loi binomiale', 'l’intervalle de confiance', 'l’hypothèse nulle', 'le seuil de significativité',
      'la quantité de matière', 'la concentration molaire', 'la masse molaire', 'le principe fondamental de la dynamique',
      'la conservation de l’énergie', 'l’énergie cinétique', 'l’énergie potentielle', 'la deuxième loi de Newton',
      'le champ électrique', 'le champ magnétique', 'la longueur d’onde', 'la vitesse de la lumière', 'l’équation de la réaction',
      'l’avancement de la réaction', 'le réactif limitant', 'la constante d’équilibre', 'la synthèse des protéines',
      'la membrane plasmique', 'la division cellulaire', 'la respiration cellulaire', 'la sélection naturelle',
      'l’évolution des espèces', 'le protocole expérimental', 'les résultats expérimentaux', 'l’incertitude de mesure',
      'les conditions expérimentales', 'le système international d’unités'
    ],
    info: [
      'la complexité en temps', 'la complexité en espace', 'la complexité algorithmique', 'en temps linéaire', 'en temps constant',
      'en temps logarithmique', 'les structures de données', 'la table de hachage', 'l’arbre binaire de recherche',
      'le parcours en largeur', 'le parcours en profondeur', 'la liste chaînée', 'la programmation orientée objet',
      'la programmation dynamique', 'l’algorithme de Dijkstra', 'l’algorithme glouton', 'diviser pour régner',
      'la base de données relationnelle', 'la clé primaire', 'la clé étrangère', 'le système d’exploitation',
      'le système de gestion de base de données', 'l’interface utilisateur', 'le langage de programmation',
      'la gestion des erreurs', 'la gestion de version', 'le cahier des charges', 'les tests unitaires', 'l’intégration continue',
      'le modèle client-serveur', 'l’architecture logicielle', 'la sécurité informatique', 'l’apprentissage automatique',
      'l’intelligence artificielle', 'le réseau de neurones', 'les données d’entraînement', 'le jeu de données',
      'la machine virtuelle', 'le passage par référence', 'le passage par valeur', 'la variable locale', 'la variable globale',
      'la fonction récursive', 'le cas de base', 'l’appel récursif', 'la fonction renvoie'
    ],
    agriculture: [
      'l’exploitation agricole', 'les exploitations agricoles', 'la surface agricole utile', 'la politique agricole commune',
      'l’agriculture biologique', 'l’agriculture raisonnée', 'l’agriculture de conservation', 'la rotation des cultures',
      'la fertilisation azotée', 'les produits phytosanitaires', 'la protection des cultures', 'le rendement à l’hectare',
      'les grandes cultures', 'les cultures intermédiaires', 'le travail du sol', 'la fertilité des sols',
      'la matière organique du sol', 'la structure du sol', 'le cycle de l’azote', 'la ressource en eau', 'l’élevage bovin',
      'l’élevage laitier', 'la production laitière', 'l’alimentation animale', 'la ration alimentaire', 'le bien-être animal',
      'la conduite du troupeau', 'la marge brute', 'le revenu agricole', 'la filière agroalimentaire', 'les circuits courts',
      'la vente directe', 'la chambre d’agriculture', 'les aides de la PAC', 'les mesures agroenvironnementales',
      'la biodiversité fonctionnelle', 'les auxiliaires de culture', 'la lutte biologique', 'le changement climatique',
      'l’installation des jeunes agriculteurs', 'le machinisme agricole', 'la qualité de l’eau'
    ]
  };
  const SPEC_KEYS = Object.keys(PHRASES).filter(k => k !== 'general');

  /* mots-outils : seuls, ils ne suffisent jamais à déclencher une expression (« il est de… » ne propose rien) */
  const STOP = new Set(('le la les l’ un une des du de d’ au aux à en et ou ni mais donc or car que qu’ qui quoi dont où ce cet cette ces c’ ' +
    'se s’ sa son ses leur leurs il ils elle elles on nous vous je j’ tu me m’ te t’ ne n’ pas plus par pour sur sous dans avec ' +
    'sans est sont a ont être avoir y lui eux soit si comme ainsi aussi très tout tous toute toutes même cela ça ici là').split(' '));
  const ELISION = /^(l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu|quoiqu|presqu)’(.+)$/i;
  const TOKEN_RE = /[\p{L}\p{M}]+(?:[’'-][\p{L}\p{M}]+)*[’']?|\d+(?:[.,]\d+)*|,|[^\s\p{L}\p{M}\d]/gu;
  const BREAK_RE = /^[.!?;:…()[\]{}«»"“”/\\|<>=+*#@&%$€£§~^_¤\uFFFC-]+$/;
  const SENT_END = /[.!?;:…]/;
  const isWord = t => /^[\p{L}\p{M}\d]/u.test(t);

  /* découpe en jetons ; « l’espèce » → « l’ », « espèce » ; apostrophe droite → typographique */
  function tokenize(text) {
    const out = [];
    const src = String(text || '').replace(/'/g, '’');
    for (const m of src.matchAll(TOKEN_RE)) {
      let t = m[0];
      for (;;) {
        const e = t.match(ELISION);
        if (!e) break;
        out.push(e[1] + '’'); t = e[2];
      }
      out.push(t);
    }
    return out;
  }
  /* jetons → texte (« l’ » colle au mot suivant, la virgule au précédent) */
  function joinTokens(toks) {
    let s = '';
    toks.forEach((t, i) => {
      if (i === 0) { s += t; return; }
      const prev = toks[i - 1];
      if (t === ',' || /’$/.test(prev)) s += t; else s += ' ' + t;
    });
    return s;
  }

  /* ============================================================
     moteur (sans DOM : testable sous Node)
     ============================================================ */
  function createEngine(opts = {}) {
    const lexSrc = opts.lexique || '';
    const dicoHas = opts.dicoHas || (() => null);   // true / false / null (pas encore chargé)
    const MAX_ENTRIES = opts.maxEntries || 150000;

    /* ---- n-grammes : Map<contexte, Map<suivant, n>> ---- */
    const tri = new Map(), bi = new Map();
    let entries = 0;
    const seen = new Set();          // phrases déjà apprises (une phrase recopiée dans dix séances ne compte qu'une fois)
    /* ---- vocabulaire de l'utilisateur : mot en minuscules → { n, cap, form } ---- */
    const vocab = new Map();
    let vocabSorted = null, vocabDirty = true;

    const bump = (map, k, w) => {
      let m = map.get(k); if (!m) { m = new Map(); map.set(k, m); }
      const v = m.get(w) || 0; if (!v) entries++;
      m.set(w, v + 1);
    };
    function prune() {
      for (const map of [tri, bi]) for (const [k, m] of map) {
        for (const [w, n] of m) if (n <= 1) { m.delete(w); entries--; }
        if (!m.size) map.delete(k);
      }
    }
    function learnSentence(raw) {
      const s = raw.replace(/\s+/g, ' ').trim();
      if (s.length < 8 || s.length > 600) return;
      const key = s.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const toks = tokenize(s);
      let seq = ['^'];
      const flush = () => {
        for (let i = 1; i < seq.length; i++) {
          bump(bi, seq[i - 1], seq[i]);
          if (i >= 2) bump(tri, seq[i - 2] + ' ' + seq[i - 1], seq[i]);
        }
        seq = [];
      };
      toks.forEach((t, i) => {
        if (BREAK_RE.test(t) && t !== ',') { flush(); return; }
        const low = t.toLowerCase();
        seq.push(low);
        if (isWord(t) && !/^\d/.test(t) && low.length >= 3) {
          let v = vocab.get(low); if (!v) { v = { n: 0, cap: 0, form: '' }; vocab.set(low, v); vocabDirty = true; }
          v.n++;
          if (i > 0 && t !== low) { v.cap++; v.form = t; }
        }
      });
      flush();
      if (entries > MAX_ENTRIES) prune();
    }
    function learnText(text) {
      const parts = String(text || '').split(/(?<=[.!?…])\s+|\n+/);
      for (const p of parts) learnSentence(p);
    }
    const formOf = low => { const v = vocab.get(low); return v && v.form && v.cap * 2 > v.n ? v.form : low; };

    /* ---- lexique de fréquence (rang) ---- */
    let lexSorted = null, lexRank = null;
    function lex() {
      if (lexSorted) return;
      lexRank = new Map();
      const words = lexSrc ? lexSrc.split(' ') : [];
      words.forEach((w, i) => { if (w && !lexRank.has(w)) lexRank.set(w, i); });
      lexSorted = [...lexRank.keys()].sort();
    }
    const lowerBound = (arr, p) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < p) lo = m + 1; else hi = m; } return lo; };
    function* withPrefix(arr, p) { for (let i = lowerBound(arr, p); i < arr.length && arr[i].startsWith(p); i++) yield arr[i]; }

    /* ---- expressions et termes des spécialités actives ---- */
    let specKey = '', phraseList = [], specTerms = [], specSet = new Set();
    function setSpecs(keys) {
      const k = keys.slice().sort().join(',');
      if (k === specKey) return;
      specKey = k;
      phraseList = []; specSet = new Set();
      for (const key of keys) for (const p of PHRASES[key] || []) {
        const toks = tokenize(p);
        phraseList.push({ toks, low: toks.map(t => t.toLowerCase()) });
        for (const t of toks) { const low = t.toLowerCase(); if (low.length >= 6 && isWord(t) && !low.includes('’')) specSet.add(low); }
      }
      specTerms = [...specSet].sort();
    }
    setSpecs(['general', ...SPEC_KEYS]);

    /* ---- analyse de la ligne avant le curseur ---- */
    function parse(line) {
      const s = String(line || '').replace(/[\u00A0\u202F\u2009]/g, ' ').replace(/'/g, '’').replace(/\u200B/g, '');
      if (!s.trim()) return null;
      const last = s.slice(-1);
      let partial = '', head = s;
      if (/[\p{L}\p{M}]/u.test(last)) {
        const m = s.match(/[\p{L}\p{M}]+$/u); partial = m[0];
        head = s.slice(0, -partial.length);
        const before = head.slice(-1);
        if (before && !/[\s’]/.test(before)) return null;            // milieu d'un mot composé, d'un nombre…
      } else if (!/[\s’]/.test(last)) return null;                   // juste après une ponctuation : rien
      if (last === '’' && !/(^|[\s(])(l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu|quoiqu|presqu)’$/i.test(s)) return null;
      // la phrase en cours : après la dernière ponctuation forte
      let start = 0;
      for (let i = head.length - 1; i >= 0; i--) if (SENT_END.test(head[i])) { start = i + 1; break; }
      const toks = tokenize(head.slice(start));
      let ctx = [], fromStart = true;
      for (const t of toks) { if (BREAK_RE.test(t) && t !== ',') { ctx = []; fromStart = false; } else ctx.push(t); }
      if (!ctx.length && !partial) return null;
      return { ctx, low: ctx.map(t => t.toLowerCase()), partial, pLow: partial.toLowerCase(), fromStart, afterSpace: !partial && /\s$/.test(s) };
    }

    const upperIfShout = (p, text) => (p.length >= 2 && p === p.toUpperCase() && p !== p.toLowerCase() ? text.toUpperCase() : text);

    /* ---- 1. expressions ---- */
    function phraseSuggest(P) {
      let best = 0; let rems = [];
      for (const ph of phraseList) {
        const n = ph.low.length;
        for (let j = Math.min(n - 1, P.low.length); j >= 1; j--) {
          let okm = true;
          for (let i = 0; i < j; i++) if (P.low[P.low.length - j + i] !== ph.low[i]) { okm = false; break; }
          if (!okm) continue;
          const nextLow = ph.low[j];
          if (P.pLow && !nextLow.startsWith(P.pLow)) continue;
          // garde-fous : au moins deux mots en jeu, dont un mot plein ; assez de texte déjà tapé
          const content = ph.low.slice(0, j).some(t => !STOP.has(t) && t.length >= 3) || (P.pLow.length >= 3 && !STOP.has(nextLow));
          const typed = ph.low.slice(0, j).join(' ').length + (P.pLow ? 1 + P.pLow.length : 0);
          if (j + (P.pLow ? 1 : 0) < 2 || !content || typed < 7) continue;
          const rest = [ph.toks[j].slice(P.partial.length), ...ph.toks.slice(j + 1)];
          if (P.pLow && P.pLow === nextLow) rest[0] = '';
          if (j > best) { best = j; rems = [rest]; } else if (j === best) rems.push(rest);
          break;
        }
      }
      if (!rems.length) return null;
      // plusieurs expressions possibles : seulement la partie commune (en mots entiers)
      let common = rems[0].slice();
      for (const r of rems.slice(1)) {
        let k = 0; while (k < common.length && k < r.length && common[k].toLowerCase() === r[k].toLowerCase()) k++;
        common = common.slice(0, k);
      }
      if (!common.length) return null;
      while (common.length > 1 && (/’$/.test(common[common.length - 1]) || common[common.length - 1] === ',')) common.pop();
      const [first, ...others] = common;
      let text;
      if (!P.partial) text = joinTokens(common);
      else if (first === '') text = others.length ? ' ' + joinTokens(others) : '';
      else text = first + (others.length ? (/’$/.test(first) ? '' : ' ') + joinTokens(others) : '');
      if (P.partial ? text.trim().length < 2 : text.length < 4) return null;
      return upperIfShout(P.partial, text);
    }

    /* ---- 2. n-grammes ---- */
    function pick(m, minN, minP, prefix) {
      if (!m) return null;
      let tot = 0, bw = null, bn = 0, tie = false;
      for (const [w, n] of m) {
        if (prefix && !(w.startsWith(prefix) && w.length > prefix.length)) continue;
        tot += n;
        if (n > bn) { bn = n; bw = w; tie = false; } else if (n === bn) tie = true;
      }
      if (!bw || tie || bn < minN || bn / tot < minP) return null;   // deux suites aussi probables : on ne choisit pas au hasard
      return { w: bw, p: bn / tot };
    }
    function nextWord(c2, c1, prefix) {
      if (c2 !== null) { const r = pick(tri.get(c2 + ' ' + c1), 2, 0.4, prefix); if (r) return r; }
      // repli sur le seul mot précédent : jamais après un mot-outil (« de », « est »… suivis de tout et n'importe quoi)
      if (STOP.has(c1) || c1 === '^' || c1 === ',') return null;
      return pick(bi.get(c1), 3, 0.6, prefix);
    }
    function ngramSuggest(P) {
      const seq = (P.fromStart ? ['^'] : []).concat(P.low);
      if (!seq.length) return null;
      const out = []; let prob = 1;
      for (let step = 0; step < 6; step++) {
        const c1 = seq[seq.length - 1], c2 = seq.length >= 2 ? seq[seq.length - 2] : null;
        const r = nextWord(c2, c1, step === 0 ? P.pLow : '');
        if (!r) break;
        if (BREAK_RE.test(r.w) && r.w !== ',') break;
        if (step === 0 && r.w === ',' ) break;
        if (step > 0 && (r.p < 0.6 || prob * r.p < 0.4)) break;     // au-delà du premier mot : suite nettement majoritaire
        prob *= r.p; out.push(r.w); seq.push(r.w);
      }
      // jamais de mot-outil en suspens à la fin (« …le gardien de la » → « …le gardien »)
      while (out.length && (out[out.length - 1] === ',' || /’$/.test(out[out.length - 1]) || (out.length > 1 && STOP.has(out[out.length - 1])))) out.pop();
      if (!out.length) return null;
      const toks = out.map(formOf);
      let text;
      if (P.pLow) {
        text = toks[0].slice(P.partial.length) + (toks.length > 1 ? (/’$/.test(toks[0]) ? '' : ' ') + joinTokens(toks.slice(1)) : '');
        if (toks[0].length - P.partial.length < 2 && toks.length === 1) return null;
      } else text = joinTokens(toks);
      if (!P.pLow && text.replace(/\s/g, '').length < 4) return null;
      return upperIfShout(P.partial, text);
    }

    /* ---- 3. fin du mot ---- */
    function vocabIndex() {
      if (vocabDirty || !vocabSorted) { vocabSorted = [...vocab.keys()].sort(); vocabDirty = false; }
      return vocabSorted;
    }
    function wordSuggest(P, frenchOk) {
      const p = P.pLow;
      if (p.length < 3 || !/^[\p{L}\p{M}]+$/u.test(p)) return null;
      const W = new Map(), from = new Map();
      const add = (w, x, src) => { W.set(w, (W.get(w) || 0) + x); if (!from.has(w)) from.set(w, src); };
      for (const w of withPrefix(vocabIndex(), p)) {
        const v = vocab.get(w); const known = dicoHas(w);
        if (v.n >= (known === false ? 3 : 2)) add(w, 2 * v.n, 'u');
      }
      if (frenchOk) {
        for (const w of withPrefix(specTerms, p)) add(w, 1.5, 's');
        lex();
        for (const w of withPrefix(lexSorted, p)) {
          const r = lexRank.get(w); const known = dicoHas(w);
          if (known === false || (known === null && r > 5000)) continue;
          add(w, 1000 / (r + 100), 'l');
        }
        if (!W.has(p) && dicoHas(p)) W.set(p, 0.5);          // le préfixe est déjà un mot : « pour » ne devient pas « pourtant »
      }
      let tot = 0, best = null, bw = 0;
      for (const [w, x] of W) { tot += x; if (w !== p && x > bw) { bw = x; best = w; } }
      if (!best) return null;
      const share = bw / tot;
      const minAdd = from.get(best) === 'l' ? 3 : 2;
      if (best.length < 6 || best.length - p.length < minAdd) return null;
      if (share < (p.length <= 3 ? 0.65 : 0.5)) return null;
      if (bw < 0.2 && p.length < 5) return null;
      const form = formOf(best);
      return upperIfShout(P.partial, (form.toLowerCase() === best ? form : best).slice(p.length));
    }

    /* opts : { lang: 'fr' | autre | null, apos: '’' | "'" } → { text, kind } ou null */
    function suggest(line, o = {}) {
      const P = parse(line); if (!P) return null;
      const frenchOk = !o.lang || o.lang === 'fr';
      let text = null, kind = '';
      if (frenchOk && (text = phraseSuggest(P))) kind = 'phrase';
      else if ((text = ngramSuggest(P))) kind = 'ngram';
      else if ((text = wordSuggest(P, frenchOk))) kind = 'mot';
      if (!text) return null;
      if (o.apos === "'") text = text.replace(/’/g, "'");
      return { text, kind };
    }
    const stats = () => ({ entries, sentences: seen.size, vocab: vocab.size, tri: tri.size, bi: bi.size, phrases: phraseList.length });
    return { learnText, learnSentence, setSpecs, suggest, parse, stats, prune };
  }

  const api = { createEngine, PHRASES, SPEC_KEYS, tokenize };
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return api;   // Node (tests du moteur)

  /* ============================================================
     interface : fantôme, délais, apprentissage au repos
     ============================================================ */
  const DELAY = 120;
  const engine = createEngine({
    lexique: window.ALIXO_LEXIQUE || '',
    dicoHas: w => (window.AlixoDico && AlixoDico.ready() ? AlixoDico.has(w) : null)
  });
  let ghost = null;
  let cur = null;            // proposition affichée : { field, blockId, node, off, line, text }
  let pending = null;        // { field, blockId, node, off } : calcul prévu dans DELAY ms
  let timer = 0, accepting = false, lastBlock = null;
  const rejected = new Set();
  const rejectKey = (line, text) => line.replace(/\u00A0/g, ' ').slice(-40) + '|' + text;
  const g$ = () => ghost || (ghost = document.getElementById('complete-ghost') || (() => {
    const d = document.createElement('div'); d.id = 'complete-ghost'; d.hidden = true; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); return d;
  })());
  const coarse = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } })();
  /* globales d'app.js (portée de script partagée) : lues avec garde, pour ne jamais casser l'éditeur */
  const st = () => (typeof state !== 'undefined' ? state : null);
  function enabled() {
    const s = st(); if (!s || !s.settings || s.settings.complete === false) return false;
    if (coarse || document.body.classList.contains('mobile')) return false;
    if (typeof readOnly !== 'undefined' && readOnly) return false;
    return true;
  }
  const OK_TYPES = ['p', 'li', 'quote', 'callout'];

  /* ---- apprentissage : séances récentes, par tranches au repos ---- */
  let built = false;
  function buildIndex() {
    if (built) return; built = true;
    const s = st(); if (!s || !Array.isArray(s.docs)) return;
    const special = typeof isSpecialDoc === 'function' ? isSpecialDoc : () => false;
    const docs = s.docs.filter(d => d && Array.isArray(d.blocks) && !special(d)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 300);
    let budget = 2 * 1024 * 1024, di = 0, bi = 0;
    const plain = b => { try { return typeof blockPlain === 'function' ? blockPlain(b) : String(b.text || '').replace(/<[^>]*>/g, ' '); } catch { return ''; } };
    const idle = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 2000 }) : f => setTimeout(() => f({ timeRemaining: () => 8 }), 50);
    const chunk = deadline => {
      const t0 = Date.now();
      while (di < docs.length && budget > 0) {
        const d = docs[di];
        if (bi >= d.blocks.length) { di++; bi = 0; continue; }
        const b = d.blocks[bi++];
        if (b && OK_TYPES.includes(b.type)) { const t = plain(b); budget -= t.length; engine.learnText(t); }
        if ((deadline && deadline.timeRemaining && deadline.timeRemaining() < 2) || Date.now() - t0 > 12) break;
      }
      if (di < docs.length && budget > 0) idle(chunk);
    };
    idle(chunk);
  }

  /* ---- ligne avant / après le curseur ---- */
  function afterCaretOnLine(field) {
    const sel = getSelection(); if (!sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    const post = document.createRange(); post.selectNodeContents(field); post.setStart(r.endContainer, r.endOffset);
    const frag = post.cloneContents();
    frag.querySelectorAll('br').forEach((br, i, all) => br.replaceWith(i === all.length - 1 && !br.nextSibling ? '' : '\n'));
    const t = (frag.textContent || '').replace(/\u200B/g, '');
    return t.split('\n')[0];
  }
  function lineBefore(field) {
    const t = typeof plainBeforeCaret === 'function' ? plainBeforeCaret(field) : null;
    if (t == null) return null;
    return t.slice(t.lastIndexOf('\n') + 1);
  }
  const caretPos = () => { const s = getSelection(); return s.rangeCount ? { node: s.focusNode, off: s.focusOffset, collapsed: s.isCollapsed } : null; };

  function specKeys() {
    const ok = typeof specAllowed === 'function' ? specAllowed : () => true;
    const keys = ['general'];
    for (const k of SPEC_KEYS) {
      let a = false;
      try { a = k === 'sciences' ? (ok('sciences') || ok('maths')) : ok(k); } catch { a = false; }
      if (a) keys.push(k);
    }
    return keys;
  }

  /* ---- affichage ---- */
  /* annonce aux lecteurs d'écran (région #complete-live, hors du document comme le fantôme) : une fois par nouvelle
     proposition, après un court délai — rien pendant que la frappe raccourcit la même proposition */
  let liveTm = 0, announced = '';
  const live$ = () => document.getElementById('complete-live') || (() => {
    const d = document.createElement('div'); d.id = 'complete-live'; d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'polite'); d.setAttribute('aria-atomic', 'true'); document.body.appendChild(d); return d;
  })();
  function announce(text) {
    clearTimeout(liveTm);
    liveTm = setTimeout(() => {
      liveTm = 0;
      if (!cur || cur.text !== text || announced === text) return;
      announced = text;
      live$().textContent = `Suggestion : ${text.trim()}. Tab pour accepter.`;
    }, 600);
  }
  function hide() {
    clearTimeout(liveTm); liveTm = 0; announced = '';
    const lv = document.getElementById('complete-live'); if (lv && lv.textContent) lv.textContent = '';
    clearTimeout(timer); timer = 0; pending = null;
    cur = null;
    const el = ghost; if (el && !el.hidden) { el.hidden = true; el.textContent = ''; }
  }
  function caretRectNow() {
    const sel = getSelection(); if (!sel.rangeCount) return null;
    const r = sel.getRangeAt(0).cloneRange();
    const rects = r.getClientRects();
    if (rects.length) return rects[rects.length - 1];
    // curseur juste après un élément (gras, lien…) : bord droit de son dernier caractère
    if (r.startContainer.nodeType === 1) {
      const prev = r.startContainer.childNodes[r.startOffset - 1];
      if (prev && prev.nodeType === 3 && prev.length) { const r2 = document.createRange(); r2.setStart(prev, prev.length - 1); r2.setEnd(prev, prev.length); const q = r2.getClientRects(); if (q.length) { const x = q[q.length - 1]; return { left: x.right, right: x.right, top: x.top, bottom: x.bottom, height: x.height }; } }
    }
    return null;
  }
  function styleNode() {
    const sel = getSelection(); const n = sel.focusNode;
    if (!n) return null;
    if (n.nodeType === 3) return n.parentElement;
    const prev = n.childNodes[sel.focusOffset - 1];
    if (prev && prev.nodeType === 1) return prev;
    return n;
  }
  function place(field, text) {
    const rect = caretRectNow(); if (!rect || !rect.height) return false;
    const src = styleNode() || field;
    const cs = getComputedStyle(src), fcs = getComputedStyle(field);
    const z = (src.currentCSSZoom || 1);
    const px = v => (parseFloat(v) || 0) * z;
    const fr = field.getBoundingClientRect();
    const right = fr.right - px(fcs.paddingRight) - px(fcs.borderRightWidth);
    const room = right - rect.left;
    const fs = px(cs.fontSize);
    if (room < fs * 1.5) return false;
    const el = g$();
    el.innerHTML = '';
    const span = document.createElement('span'); span.className = 'cpg-t'; span.textContent = text; el.appendChild(span);
    const n = (() => { try { return +localStorage.getItem('alixo.complete.n') || 0; } catch { return 0; } })();
    if (n < 5) { const k = document.createElement('kbd'); k.textContent = 'Tab'; el.appendChild(k); }   // rappel de la touche, les 5 premières fois
    const s = el.style;
    s.fontFamily = cs.fontFamily; s.fontWeight = cs.fontWeight; s.fontStyle = cs.fontStyle; s.fontStretch = cs.fontStretch;
    s.fontVariant = cs.fontVariant; s.fontFeatureSettings = cs.fontFeatureSettings; s.fontKerning = cs.fontKerning;
    s.textTransform = cs.textTransform;
    s.fontSize = fs + 'px';
    s.letterSpacing = cs.letterSpacing === 'normal' ? 'normal' : px(cs.letterSpacing) + 'px';
    s.wordSpacing = cs.wordSpacing === 'normal' || cs.wordSpacing === '0px' ? 'normal' : px(cs.wordSpacing) + 'px';
    s.left = rect.left + 'px'; s.top = rect.top + 'px';
    s.height = rect.height + 'px'; s.lineHeight = rect.height + 'px';
    s.maxWidth = Math.floor(room) + 'px';
    el.hidden = false;
    return true;
  }
  function show(field, blockId, line, text) {
    if (!place(field, text)) { hide(); return; }
    const c = caretPos();
    cur = { field, blockId, node: c.node, off: c.off, line, text };
    announce(text);
  }

  /* ---- calcul de la proposition ---- */
  function compute() {
    timer = 0;
    const p = pending; pending = null;
    if (!p || !enabled()) return;
    const field = p.field;
    const fn = getSelection().focusNode;
    if (!field.isConnected || !fn || !field.contains(fn)) return;
    const c = caretPos(); if (!c || !c.collapsed || c.node !== p.node || c.off !== p.off) return;
    if ((typeof composing !== 'undefined' && composing) || (typeof calcGhost !== 'undefined' && calcGhost)) return;
    const b = typeof getBlock === 'function' ? getBlock(p.blockId) : null;
    if (!b || !OK_TYPES.includes(b.type)) return;
    const after = afterCaretOnLine(field); if (after === null || after.trim()) return;
    const line = lineBefore(field); if (line == null || !line.trim()) return;
    buildIndex();
    engine.setSpecs(specKeys());
    const full = field.textContent || '';
    let lang = b.lang && b.lang !== 'fr' ? b.lang : null;
    if (!lang && typeof detectLang === 'function') { try { lang = detectLang(full); } catch { lang = null; } }
    const apos = /'/.test(full) && !/’/.test(full) ? "'" : '’';
    const r = engine.suggest(line, { lang, apos });
    if (!r) return;
    if (rejected.has(rejectKey(line, r.text))) return;
    show(field, p.blockId, line, r.text);
  }

  /* appelé par le gestionnaire input de #blocks (app.js) ; field = null quand la proposition ne doit pas apparaître */
  function onInput(b, field, e) {
    if (accepting) return;
    const prevBlock = lastBlock; lastBlock = b ? b.id : null;
    // on quitte un bloc : ses phrases entrent dans l'index
    if (prevBlock && prevBlock !== lastBlock && typeof getBlock === 'function') { const pb = getBlock(prevBlock); if (pb && OK_TYPES.includes(pb.type)) { try { engine.learnText(typeof blockPlain === 'function' ? blockPlain(pb) : ''); } catch { /* */ } } }
    if (!field || !b || !enabled() || !OK_TYPES.includes(b.type) || (e && e.isComposing)) { hide(); return; }
    const type = e && e.inputType;
    const line = lineBefore(field);
    // phrase terminée : elle entre dans l'index tout de suite
    if (line && /[.!?…]\s*$/.test(line)) { const t = line.replace(/[.!?…]\s*$/, ''); const k = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? ')); engine.learnSentence(t.slice(k + 1) + '.'); }
    // la frappe suit la proposition : elle se raccourcit sans clignoter
    // (Chrome remplace l'espace insécable de fin de ligne par une espace ordinaire dès qu'on tape derrière : on compare sans elles)
    const sp = t => t.replace(/\u00A0/g, ' ');
    if (cur && cur.field === field && type === 'insertText' && line != null && line.length > cur.line.length && sp(line).startsWith(sp(cur.line))) {
      const typed = sp(line.slice(cur.line.length));
      const rest = cur.text.replace(/\u00A0/g, ' ');
      if (rest.startsWith(typed) && rest.length > typed.length) {
        const text = cur.text.slice(typed.length);
        if (place(field, text)) { const c = caretPos(); cur = { field, blockId: b.id, node: c.node, off: c.off, line, text }; return; }
      }
    }
    hide();
    if (type && type !== 'insertText') return;           // effacement, collage, dictée… : rien de proposé
    if (!built) buildIndex();
    const c = caretPos(); if (!c || !c.collapsed) return;
    pending = { field, blockId: b.id, node: c.node, off: c.off };
    timer = setTimeout(compute, DELAY);
  }

  const visibleFor = el => !!(cur && ghost && !ghost.hidden && cur.field === el && el.isConnected);
  /* la proposition vaut-elle encore pour le curseur actuel ? (sinon Tab garde son rôle) */
  function canAccept() {
    if (!cur || !cur.field.isConnected) return false;
    const c = caretPos(); if (!c || !c.collapsed || c.node !== cur.node || c.off !== cur.off) return false;
    if (typeof composing !== 'undefined' && composing) return false;
    const l = lineBefore(cur.field);
    return l != null && l.replace(/\u00A0/g, ' ') === cur.line.replace(/\u00A0/g, ' ');
  }
  function accept() {
    if (!canAccept()) { hide(); return false; }
    const text = cur.text;
    hide();
    accepting = true;
    try { document.execCommand('insertText', false, text); } finally { accepting = false; }
    try { const n = +localStorage.getItem('alixo.complete.n') || 0; if (n < 5) localStorage.setItem('alixo.complete.n', String(n + 1)); } catch { /* */ }
    return true;
  }
  /* Échap : la même proposition ne revient pas au même endroit */
  function dismiss() { if (cur) rejected.add(rejectKey(cur.line, cur.text)); if (rejected.size > 500) rejected.clear(); hide(); }

  document.addEventListener('selectionchange', () => {
    const c = caretPos();
    if (cur && (!c || c.node !== cur.node || c.off !== cur.off || !c.collapsed)) hide();
    else if (pending && (!c || c.node !== pending.node || c.off !== pending.off)) hide();
  });
  window.addEventListener('scroll', () => { if (cur || pending) hide(); }, true);
  window.addEventListener('resize', () => { if (cur || pending) hide(); });
  window.addEventListener('blur', () => hide());
  document.addEventListener('focusout', e => { if (cur && e.target && e.target.contains && e.target.contains(cur.field)) hide(); }, true);
  document.addEventListener('compositionstart', () => hide(), true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });

  return Object.assign(api, { onInput, visibleFor, canAccept, accept, dismiss, hide, engine, _state: () => ({ cur: cur && { text: cur.text, line: cur.line }, pending: !!pending, built, stats: engine.stats() }) });
})();
