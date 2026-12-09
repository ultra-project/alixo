/* ============================================================
   Alixo — moteur de correction (1.22 ; 1.37 : AlixoAI ; 1.43 : correction pendant la frappe sans IA)
   Pendant la frappe, tout se passe sur l'appareil, sans IA ni carte graphique, pour tous les comptes :
   1. fautes de frappe reconnues à l'espace (liste fermée, mots appris, lexique de 24 000 mots : lettres inversées,
      lettre doublée, accent oublié) ; 1.53 : appuyées sur le dictionnaire complet (js/dico.js : ≈ 835 000 formes
      françaises, latin) quand il est chargé : un mot du dictionnaire n'est JAMAIS corrigé d'office (conjugaisons,
      pluriels rares, termes juridiques, locutions latines) ; pour un mot absent, les candidats (accent, lettres
      inversées, doublée, manquante, en trop, remplacée, œ, apostrophe) ne sont gardés que s'ils sont au dictionnaire,
      et la correction n'est automatique que s'il n'y en a qu'un de sûr (sinon : suggestion) ;
   2. grammaire sûre (js/grammaire.js : il à → il a, ils on → ils ont, si il → s'il…) sur les phrases nouvelles ou
      modifiées ; une phrase déjà relue par AlixoAI (mémoire, F7) ressort telle quelle ;
   (le soulignement orthographique est celui du navigateur / de la version PC : correcteur natif, dictionnaire français).
   À la demande (F7, Alixo+) : AlixoAI (1.44 : sur l'ordinateur, js/alixoai.js → js/aiengine.js) relit le texte, phrase
   par phrase, en requêtes groupées ; ses réponses sont mémorisées (une phrase relue n'est jamais redemandée).
   Chargé avant app.js (dépend de window.ALIXO_LEXIQUE, js/lexique.js, window.AlixoGrammar, window.AlixoAI et, facultatif,
   window.AlixoDico : sans lui, ou tant qu'il n'est pas chargé, le comportement d'origine est inchangé). app.js
   fournit l'accès aux blocs et à l'écran via AlixoCorr.init({...}) et branche les événements de frappe.
   ============================================================ */
'use strict';

window.AlixoCorr = (() => {
  /* ---------------- réglages ---------------- */
  const AI = () => window.AlixoAI || null;
  const GRAMMAR = () => window.AlixoGrammar || null;
  const PAUSE_MS = 900;            // pause de frappe avant de relire les phrases en cours (1.52 : 1500 → 900)
  const SENTENCE_MS = 350;         // délai après une fin de phrase (. ! ? Entrée) (1.52 : 700 → 350)
  const LEAVE_MS = 250;            // délai après la sortie d'un bloc
  /* taille des lots de F7 (caractères par requête), donnée par AlixoAI */
  const maxBatchFull = () => (AI() ? AI().budget().full : 6000);
  const MIN_WORDS = 2;             // une phrase plus courte n'est pas relue (1.52 : 3 → 2)
  const CACHE_MAX = 4000;          // phrases mémorisées
  const LS = { learned: 'alixo.corr.learned', ignored: 'alixo.corr.ignored', cache: 'alixo.corr.cache', stats: 'alixo.corr.stats' };

  /* ---------------- fautes de frappe : liste fermée (1.21) ---------------- */
  const TYPO_FIXES = {
    qaund: 'quand', qunad: 'quand', quadn: 'quand', aevc: 'avec', avce: 'avec', dnas: 'dans', dasn: 'dans', pusi: 'puis', mias: 'mais', tuot: 'tout', tuos: 'tous',
    poru: 'pour', puor: 'pour', ausis: 'aussi', ausi: 'aussi', parceque: 'parce que', paceque: 'parce que', ocmme: 'comme', cmome: 'comme', comem: 'comme', dnoc: 'donc', alros: 'alors', enocre: 'encore',
    jsute: 'juste', jutse: 'juste', tojuours: 'toujours', toujour: 'toujours', toujorus: 'toujours', jamias: 'jamais', jamis: 'jamais', beaucuop: 'beaucoup', beacoup: 'beaucoup', beaucop: 'beaucoup',
    plusieur: 'plusieurs', pluseurs: 'plusieurs', plusiuers: 'plusieurs', certian: 'certain', poitn: 'point', ponit: 'point', temsp: 'temps', tmeps: 'temps', tepms: 'temps', momnet: 'moment',
    qustion: 'question', quesiton: 'question', questoin: 'question', raisn: 'raison', noatmment: 'notamment', notament: 'notamment', notemment: 'notamment', effectivment: 'effectivement', effectivemnt: 'effectivement',
    seulemnt: 'seulement', seulment: 'seulement', egalemnt: 'également', egalement: 'également', finalemnt: 'finalement', finalment: 'finalement', generalement: 'généralement', vraimen: 'vraiment', vraimnet: 'vraiment', vraiement: 'vraiment',
    nombruex: 'nombreux', nouvaeu: 'nouveau', nouvau: 'nouveau', nouvelel: 'nouvelle', premeir: 'premier', premeire: 'première', premiere: 'première', derniere: 'dernière', denrier: 'dernier',
    possibel: 'possible', posible: 'possible', imposible: 'impossible', improtant: 'important', importnat: 'important', importan: 'important', necesaire: 'nécessaire', necessaire: 'nécessaire', obligatoir: 'obligatoire', suivnat: 'suivant',
    defintion: 'définition', definiton: 'définition', 'défintion': 'définition', 'définiton': 'définition', contart: 'contrat', cotnrat: 'contrat', tribunla: 'tribunal', jurisprudnece: 'jurisprudence', juriprudence: 'jurisprudence',
    consitution: 'constitution', constituion: 'constitution', 'responsabilté': 'responsabilité', responsabilite: 'responsabilité', economie: 'économie', economique: 'économique', augmentaiton: 'augmentation', augmenation: 'augmentation',
    diminuiton: 'diminution', inflaton: 'inflation', inflaiton: 'inflation', chomage: 'chômage', cout: 'coût', couts: 'coûts', controle: 'contrôle', etre: 'être', etes: 'êtes', etant: 'étant', etait: 'était', etaient: 'étaient', ete: 'été',
    ecrire: 'écrire', ecriture: 'écriture', ecrit: 'écrit', ecrits: 'écrits', ecole: 'école', eleve: 'élève', eleves: 'élèves', etude: 'étude', etudes: 'études', etudiant: 'étudiant', etudiants: 'étudiants', etudier: 'étudier',
    evidemment: 'évidemment', evenement: 'événement', energie: 'énergie', equilibre: 'équilibre', egalite: 'égalité', egal: 'égal', egale: 'égale', enonce: 'énoncé', etablir: 'établir', etablissement: 'établissement', etape: 'étape', etranger: 'étranger',
    europeen: 'européen', europeenne: 'européenne', generale: 'générale', generaux: 'généraux', gerer: 'gérer', heritage: 'héritage', hopital: 'hôpital', idee: 'idée', idees: 'idées', interieur: 'intérieur', exterieur: 'extérieur',
    memoire: 'mémoire', mere: 'mère', pere: 'père', frere: 'frère', metier: 'métier', methode: 'méthode', modele: 'modèle', ministere: 'ministère', monetaire: 'monétaire', necessite: 'nécessité', possibilite: 'possibilité', prefet: 'préfet',
    prevoir: 'prévoir', prevu: 'prévu', prevue: 'prévue', probleme: 'problème', problemes: 'problèmes', porblème: 'problème', qualite: 'qualité', quantite: 'quantité', realiser: 'réaliser', realite: 'réalité', reflexion: 'réflexion',
    remede: 'remède', repondre: 'répondre', reponse: 'réponse', resoudre: 'résoudre', resultat: 'résultat', reunion: 'réunion', salarie: 'salarié', salaries: 'salariés', sante: 'santé', securite: 'sécurité', societe: 'société', liberte: 'liberté',
    propriete: 'propriété', specifique: 'spécifique', strategie: 'stratégie', succes: 'succès', superieur: 'supérieur', symptome: 'symptôme', systeme: 'système', theorie: 'théorie', theoreme: 'théorème', universite: 'université',
    verite: 'vérité', veritable: 'véritable', vehicule: 'véhicule', tres: 'très', apres: 'après', deja: 'déjà', voila: 'voilà', francais: 'français', francaise: 'française', telephone: 'téléphone', developpement: 'développement',
    developement: 'développement', developpment: 'développement', interet: 'intérêt', regle: 'règle', reglement: 'règlement', periode: 'période', siecle: 'siècle', medecin: 'médecin', medecine: 'médecine', hypothese: 'hypothèse',
    synthese: 'synthèse', numero: 'numéro', bibliotheque: 'bibliothèque', facon: 'façon', lecon: 'leçon', recu: 'reçu', apercu: 'aperçu', garcon: 'garçon', exmeple: 'exemple', exempel: 'exemple', exemlpe: 'exemple', exmple: 'exemple',
    entrepirse: 'entreprise', entrerpise: 'entreprise', gouvernemnet: 'gouvernement', gouvernment: 'gouvernement', coment: 'comment', commetn: 'comment', pourquio: 'pourquoi', pourqoi: 'pourquoi', pourquoit: 'pourquoi',
    perosnne: 'personne', persone: 'personne', pesonne: 'personne', enfnat: 'enfant', pouvior: 'pouvoir', droti: 'droit', dorit: 'droit', pensse: 'pense', cest: 'c’est', jai: 'j’ai',
    /* 1.52 */
    parmis: 'parmi', malgrés: 'malgré', malgre: 'malgré', malgres: 'malgré', bienque: 'bien que', language: 'langage', dilemne: 'dilemme', connection: 'connexion',
    /* 1.66 : fautes fréquentes du français (≈ 380 entrées). Chaque clé a été vérifiée absente des dictionnaires français ET latin
       (js/dico.js) : aucune n'est un mot valable ; les graphies identiques à un mot anglais courant (« experience », « general »,
       « hazard »…) sont écartées, car des notes peuvent citer de l'anglais. */
    'dévelloper': 'développer', 'dévelloppement': 'développement', 'développemment': 'développement', envellope: 'enveloppe',
    apeller: 'appeler', 'apellé': 'appelé', 'apellée': 'appelée', rappeller: 'rappeler', apercevoire: 'apercevoir', languages: 'langages',
    acceuil: 'accueil', acceuillir: 'accueillir', acceuilli: 'accueilli', recceuil: 'recueil', receuil: 'recueil', receuillir: 'recueillir',
    cueuillir: 'cueillir', orgueuil: 'orgueil', aggresser: 'agresser', aggression: 'agression', aggressif: 'agressif', aggressive: 'agressive',
    addresse: 'adresse', addresser: 'adresser', 'adresssé': 'adressé', apartement: 'appartement', apparament: 'apparemment', apparemmment: 'apparemment',
    apparement: 'apparemment', appercevoir: 'apercevoir', 'apperçu': 'aperçu', 'aprés': 'après', auparavent: 'auparavant', autrefoi: 'autrefois',
    aujourdhui: 'aujourd’hui', baignoir: 'baignoire', bizzare: 'bizarre', bizare: 'bizarre', boulvard: 'boulevard', cauchemard: 'cauchemar',
    conaissance: 'connaissance', connaisance: 'connaissance', conaissances: 'connaissances', consciencieu: 'consciencieux', couri: 'couru',
    dabord: 'd’abord', dailleurs: 'd’ailleurs', davantages: 'davantage', 'déceptionné': 'déçu', dilemnes: 'dilemmes', dissonnance: 'dissonance',
    'dévellopement': 'développement', 'éxagérer': 'exagérer', exagerer: 'exagérer', exagere: 'exagère', 'éxemple': 'exemple', examplaire: 'exemplaire',
    exemplair: 'exemplaire', 'éxercice': 'exercice', 'éxiger': 'exiger', 'éxigence': 'exigence', exigeance: 'exigence', exigeances: 'exigences',
    'éxistence': 'existence', existance: 'existence', 'éxpérience': 'expérience', 'éxpliquer': 'expliquer', faneant: 'fainéant', familliale: 'familiale',
    familliaux: 'familiaux', famillial: 'familial', 'indépendemment': 'indépendamment', independamment: 'indépendamment', indispensible: 'indispensable',
    interressant: 'intéressant', interressante: 'intéressante', interesser: 'intéresser', 'intérressant': 'intéressant', interessant: 'intéressant',
    interessante: 'intéressante', 'interressé': 'intéressé', litterature: 'littérature', 'litérature': 'littérature', 'litéraire': 'littéraire',
    litteraire: 'littéraire', mourrir: 'mourir', mourrant: 'mourant', nourir: 'nourrir', occurence: 'occurrence', occurences: 'occurrences',
    occurrance: 'occurrence', ormis: 'hormis', 'paralèle': 'parallèle', 'parralèle': 'parallèle', 'parrallèle': 'parallèle', plusieures: 'plusieurs',
    'rationnalité': 'rationalité', rationel: 'rationnel', rationelle: 'rationnelle', recevoire: 'recevoir', raisonnemment: 'raisonnement',
    raisonement: 'raisonnement', rennaissance: 'renaissance', 'réfléxion': 'réflexion', succintement: 'succinctement', sintaxe: 'syntaxe',
    tranquile: 'tranquille', 'tranquilité': 'tranquillité', tranquilement: 'tranquillement', vraisemblablemment: 'vraisemblablement',
    visavis: 'vis-à-vis', 'voiçi': 'voici', abscence: 'absence', absance: 'absence', abscent: 'absent', accomoder: 'accommoder',
    accomodation: 'accommodation', accompte: 'acompte', 'acquérire': 'acquérir', 'aquérir': 'acquérir', aquise: 'acquise', acquisistion: 'acquisition',
    adolecent: 'adolescent', adolecence: 'adolescence', alcolique: 'alcoolique', amendemment: 'amendement', amendemant: 'amendement', ammener: 'amener',
    'amménager': 'aménager', amenagement: 'aménagement', anniverssaire: 'anniversaire', apuyer: 'appuyer', arguement: 'argument',
    arguements: 'arguments', argumment: 'argument', batiment: 'bâtiment', batiments: 'bâtiments', 'bénifice': 'bénéfice', 'calendrié': 'calendrier',
    calandrier: 'calendrier', carriere: 'carrière', collegue: 'collègue', 'collégue': 'collègue', commision: 'commission', commisaire: 'commissaire',
    comission: 'commission', comparaision: 'comparaison', comparason: 'comparaison', completement: 'complètement', concurrance: 'concurrence',
    concurence: 'concurrence', concurents: 'concurrents', consience: 'conscience', conscienc: 'conscience', convaicre: 'convaincre',
    corespondre: 'correspondre', courrament: 'couramment', 'critére': 'critère', 'critéres': 'critères', dangeureux: 'dangereux',
    dangeureuse: 'dangereuse', 'déffinition': 'définition', 'dépendemment': 'dépendamment', dernierement: 'dernièrement', 'désagrable': 'désagréable',
    'dévouemment': 'dévouement', 'différement': 'différemment', differement: 'différemment', 'différament': 'différemment', 'diférence': 'différence',
    differance: 'différence', 'différance': 'différence', dificile: 'difficile', 'dificulté': 'difficulté', 'difficultée': 'difficulté',
    dimention: 'dimension', dimentions: 'dimensions', discution: 'discussion', disponnible: 'disponible', 'disponnibilité': 'disponibilité',
    efficacemment: 'efficacement', 'éfficace': 'efficace', 'élémént': 'élément', 'élements': 'éléments', embarasser: 'embarrasser',
    embarassant: 'embarrassant', emmenager: 'emménager', enmener: 'emmener', entrainner: 'entraîner', environement: 'environnement',
    environnemment: 'environnement', envirronnement: 'environnement', 'éroné': 'erroné', 'évenement': 'événement', 'évènemment': 'événement',
    evenements: 'événements', excelent: 'excellent', excelente: 'excellente', exellent: 'excellent', fesait: 'faisait', fesons: 'faisons',
    fesais: 'faisais', fesaient: 'faisaient', finalemment: 'finalement', fonctionnemment: 'fonctionnement', fonctionement: 'fonctionnement',
    fontionnement: 'fonctionnement', franchemment: 'franchement', gouvernemment: 'gouvernement', grammaticalemment: 'grammaticalement',
    grammer: 'grammaire', gramaire: 'grammaire', habituelemment: 'habituellement', habituelement: 'habituellement', 'hièrarchie': 'hiérarchie',
    hierarchie: 'hiérarchie', honnete: 'honnête', 'honètement': 'honnêtement', honnetement: 'honnêtement', 'immédiatemment': 'immédiatement',
    immediatement: 'immédiatement', 'indépendament': 'indépendamment', individuelement: 'individuellement', 'inquiètude': 'inquiétude',
    'intérressé': 'intéressé', juridiquemment: 'juridiquement', lorsqueil: 'lorsqu’il', manifestemment: 'manifestement', 'médicamment': 'médicament',
    mentallement: 'mentalement', naturelement: 'naturellement', naturellemment: 'naturellement', 'néammoins': 'néanmoins', neanmoins: 'néanmoins',
    'néamoins': 'néanmoins', nottament: 'notamment', notamement: 'notamment', notammment: 'notamment', obtenire: 'obtenir', occassion: 'occasion',
    ocasion: 'occasion', occassionnel: 'occasionnel', offciel: 'officiel', officiellemment: 'officiellement', 'opportunitée': 'opportunité',
    'oportunité': 'opportunité', ortographe: 'orthographe', orthograhe: 'orthographe', 'paralèllement': 'parallèlement',
    'particulièremment': 'particulièrement', particulierement: 'particulièrement', 'particuliérement': 'particulièrement',
    personnelement: 'personnellement', personellement: 'personnellement', personel: 'personnel', personelle: 'personnelle', plutot: 'plutôt',
    bientot: 'bientôt', aussitot: 'aussitôt', tantot: 'tantôt', pratiquemment: 'pratiquement', 'précedemment': 'précédemment',
    'précédement': 'précédemment', professionel: 'professionnel', professionelle: 'professionnelle', proffesionnel: 'professionnel',
    proffesseur: 'professeur', proffeseur: 'professeur', publiquemment: 'publiquement', quotidienement: 'quotidiennement',
    quotidiennemment: 'quotidiennement', rapidemment: 'rapidement', 'réccurent': 'récurrent', recommender: 'recommander', recomender: 'recommander',
    recomandation: 'recommandation', 'réguliérement': 'régulièrement', regulierement: 'régulièrement', remerciemment: 'remerciement',
    remerciment: 'remerciement', remerciments: 'remerciements', 'résponsabilité': 'responsabilité', 'réusir': 'réussir', reussite: 'réussite',
    rythm: 'rythme', rytme: 'rythme', rhytme: 'rythme', 'sérieusemment': 'sérieusement', silouhette: 'silhouette', silhouete: 'silhouette',
    simplemment: 'simplement', socialemment: 'socialement', suffisemment: 'suffisamment', suffisament: 'suffisamment', suffisammment: 'suffisamment',
    'symmétrie': 'symétrie', 'syntèse': 'synthèse', temporairemment: 'temporairement', 'théorèmme': 'théorème', toutefoi: 'toutefois',
    toutesfois: 'toutefois', traditionel: 'traditionnel', traditionelle: 'traditionnelle', tranquillemment: 'tranquillement',
    vraissemblable: 'vraisemblable', vraisemblabe: 'vraisemblable', nottion: 'notion', quelquechose: 'quelque chose', peutetre: 'peut-être',
    'peutêtre': 'peut-être', 'ceçi': 'ceci', 'celà': 'cela', meme: 'même', memes: 'mêmes', etais: 'étais', etions: 'étions', etiez: 'étiez',
    evaluer: 'évaluer', eventuel: 'éventuel', eventuellement: 'éventuellement', eventuelle: 'éventuelle', evoluer: 'évoluer', 'egalité': 'égalité',
    emettre: 'émettre', epoque: 'époque', equipement: 'équipement', etat: 'état', etats: 'états', evident: 'évident', experimentation: 'expérimentation',
    hesiter: 'hésiter', 'interessé': 'intéressé', lumiere: 'lumière', maniere: 'manière', manieres: 'manières', matiere: 'matière', matieres: 'matières',
    pieces: 'pièces', premierement: 'premièrement', deuxiemement: 'deuxièmement', troisiemement: 'troisièmement', deuxieme: 'deuxième',
    troisieme: 'troisième', quatrieme: 'quatrième', cinquieme: 'cinquième', critere: 'critère', criteres: 'critères', systemes: 'systèmes',
    theme: 'thème', themes: 'thèmes', derriere: 'derrière', progres: 'progrès', acces: 'accès', exces: 'excès', reussir: 'réussir',
    reflechir: 'réfléchir', repeter: 'répéter', legaux: 'légaux', legislatif: 'législatif', penale: 'pénale', societes: 'sociétés', reel: 'réel',
    reelle: 'réelle', reellement: 'réellement', precise: 'précise', precisement: 'précisément', prealable: 'préalable', precedente: 'précédente',
    preferer: 'préférer', privee: 'privée', recemment: 'récemment', redaction: 'rédaction', regime: 'régime', regulier: 'régulier',
    'remunération': 'rémunération', remuneration: 'rémunération', representer: 'représenter', republique: 'république', requerir: 'requérir',
    etablie: 'établie', 'thérapeuthique': 'thérapeutique', therapeutique: 'thérapeutique', symptomes: 'symptômes', diagnotic: 'diagnostic'
  };

  /* ---------------- stockage local ---------------- */
  const loadJSON = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? def : v; } catch { return def; } };
  const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou indisponible */ } };
  let learned = loadJSON(LS.learned, {});               // mot fautif → correction (apprises de l'IA ou de l'utilisateur)
  let ignored = new Set(loadJSON(LS.ignored, []));      // mots que l'utilisateur a voulu garder
  let cache = loadJSON(LS.cache, {});                   // clé de phrase → { f: [[avant, apres, type, regle]…], t }
  const stats = Object.assign({ req: 0, sent: 0, cached: 0, local: 0, auto: 0, chars: 0, since: Date.now() }, loadJSON(LS.stats, {}));
  let saveTm = null;
  function persist() { clearTimeout(saveTm); saveTm = setTimeout(() => { saveJSON(LS.learned, learned); saveJSON(LS.ignored, [...ignored]); saveJSON(LS.cache, cache); saveJSON(LS.stats, stats); }, 1500); }

  /* ---------------- lexique ---------------- */
  const LEX = new Map();        // mot → rang (0 = le plus fréquent)
  const BY_SKEL = new Map();    // squelette sans accent → mots accentués
  const BY_LF = new Map();      // 1.52 : « première lettre dépouillée:longueur » → { w: mots, s: squelettes } (voisins pour nearest)
  const strip = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  const lfKey = w => strip(w[0]) + ':' + w.length;
  /* lettres présentes dans un squelette (un bit par lettre a-z, bit 26 pour le reste) : un écart d'une lettre change au plus deux bits */
  function letterMask(s) { let m = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i) - 97; m |= 1 << (c >= 0 && c < 26 ? c : 26); } return m; }
  function popcount(v) { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
  (function loadLex() {
    const src = window.ALIXO_LEXIQUE || '';
    let i = 0;
    for (const w of src.split(' ')) {
      if (!w) continue;
      LEX.set(w, i++);
      const s = strip(w);
      if (s !== w) { let a = BY_SKEL.get(s); if (!a) BY_SKEL.set(s, a = []); a.push(w); }
    }
    for (const k of Object.keys(TYPO_FIXES)) LEX.delete(k);   // « etre », « tres »… ne sont pas des mots
    for (const w of LEX.keys()) { const key = lfKey(w); let e = BY_LF.get(key); if (!e) BY_LF.set(key, e = { w: [], s: [], m: [] }); const sk = strip(w); e.w.push(w); e.s.push(sk); e.m.push(letterMask(sk)); }   // 1.52 (après la purge : jamais une clé de TYPO_FIXES) ; s : squelettes, m : lettres présentes
  })();
  const known = w => LEX.has(w.toLowerCase());

  /* ---------------- étage 1 : correction locale d'un mot ---------------- */
  const cap = w => w ? w[0].toUpperCase() + w.slice(1) : w;
  const caseLike = (word, fix) => (word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase() ? cap(fix) : fix);
  /* « terminé » proposé pour « termine », « invités » pour « invites » : la forme sans accent est un présent valable */
  function participleTrap(cand, word) {
    if (!/é(e|s|es)?$/.test(cand)) return false;
    const diffs = [];
    for (let i = 0; i < cand.length; i++) if (i >= word.length || strip(cand[i]) !== word[i]) diffs.push(i);
    return diffs.every(i => i >= cand.length - 3);
  }
  /* ---------------- 1.53 : dictionnaire complet (js/dico.js) ---------------- */
  const DICO = () => { const D = window.AlixoDico; return D && D.ready() ? D : null; };
  /* mot (minuscule) connu du dictionnaire français ou latin ? Latin pas encore chargé : on le demande, et seul le français compte */
  const inDico = w => { const D = DICO(); if (!D) return false; if (D.has(w)) return true; if (!D.latinReady()) { D.wantLatin(); return false; } return D.hasLatin(w); };
  const dicoFull = () => { const D = DICO(); return !!D && D.latinReady(); };   // français ET latin chargés : les candidats sont fiables
  const ALPHA = 'abcdefghijklmnopqrstuvwxyzàâäçéèêëîïôöûùüÿœæ';
  const ACC = { a: 'àâä', c: 'ç', e: 'éèêë', i: 'îï', o: 'ôö', u: 'ûùü', y: 'ÿ' };
  /* variantes accentuées d'un squelette (trois accents au plus ; « oe » → œ, « ae » → æ) */
  function accentVariants(sk, add) {
    let budget = 4000;
    (function rec(i, acc, n) {
      if (budget-- <= 0) return;
      if (i >= sk.length) { if (n) add(acc); return; }
      const c = sk[i];
      rec(i + 1, acc + c, n);
      if (n >= 3) return;
      if (ACC[c]) for (const v of ACC[c]) rec(i + 1, acc + v, n + 1);
      if ((c === 'o' && sk[i + 1] === 'e') || (c === 'a' && sk[i + 1] === 'e')) rec(i + 2, acc + (c === 'o' ? 'œ' : 'æ'), n + 1);
    })(0, '', 0);
  }
  /* candidats du dictionnaire pour un mot absent (k en minuscules, lettres seulement) : { tier, list: [{ w, tier }] }.
     tier 0 = accents seuls (on s'arrête là) ; 1 = une modification (inversion, lettre en trop, manquante, remplacée) ;
     2 = lettre doublée déplacée (« apeller » → « appeler ») ; 3 = apostrophe ou trait d'union ajouté (« aujourdhui ») */
  function dicoCands(k) {
    const D = DICO(); if (!D) return null;
    if (k.length > 30) return null;                                        // 1.60 : un « mot » démesuré (collage sans espace) n'a pas de candidat ; coût borné
    const found = new Map();
    const add = (c, t) => { if (c !== k && !found.has(c) && D.has(c)) found.set(c, t); };
    const sk = strip(k);
    accentVariants(sk, c => add(c, 0));
    if (sk !== k) add(sk, 0);
    if (found.size) return { tier: 0, list: [...found].map(([w, tier]) => ({ w, tier })) };
    const L = k.length;
    for (let i = 0; i < L; i++) {
      add(k.slice(0, i) + k.slice(i + 1), 1);                                                          // lettre en trop
      if (i < L - 1 && k[i] !== k[i + 1]) add(k.slice(0, i) + k[i + 1] + k[i] + k.slice(i + 2), 1);   // lettres inversées
      for (const ch of ALPHA) if (ch !== k[i]) add(k.slice(0, i) + ch + k.slice(i + 1), 1);           // lettre remplacée
    }
    for (let i = 0; i <= L; i++) for (const ch of ALPHA) add(k.slice(0, i) + ch + k.slice(i), 1);      // lettre manquante
    if (L >= 6 && /(.)\1/.test(k)) {
      const c = k.replace(/(.)\1+/g, '$1');
      add(c, 2);
      for (let i = 0; i < c.length; i++) add(c.slice(0, i + 1) + c[i] + c.slice(i + 1), 2);
    }
    for (let i = 1; i < L; i++) { add(k.slice(0, i) + "'" + k.slice(i), 3); add(k.slice(0, i) + '-' + k.slice(i), 3); }
    return found.size ? { tier: 1, list: [...found].map(([w, tier]) => ({ w, tier })) } : null;
  }
  /* meilleur candidat : { to, auto, tier, cands } ou null. Un candidat courant (rang dans ALIXO_LEXIQUE) l'emporte sur les
     formes rares du dictionnaire ; auto = correction d'office permise (un seul candidat sûr, ou un candidat nettement plus
     fréquent que les autres) ; sinon seulement proposé (to vide s'il y a ambiguïté) */
  const PICK_MEMO = new Map();                                            // 1.60 : résultat par mot, borné (éviction FIFO)
  function dicoPick(k) {
    if (!DICO()) return dicoPick1(k);                                      // dictionnaire pas encore chargé : on ne mémorise rien
    if (PICK_MEMO.has(k)) return PICK_MEMO.get(k);
    const r = dicoPick1(k);
    if (PICK_MEMO.size >= 500) PICK_MEMO.delete(PICK_MEMO.keys().next().value);
    PICK_MEMO.set(k, r);
    return r;
  }
  function dicoPick1(k) {
    const r = dicoCands(k); if (!r) return null;
    let list = r.list;
    if (r.tier === 0) { list = list.filter(c => !participleTrap(c.w, k)); if (!list.length) return { to: '', auto: false, tier: 0, cands: [] }; }
    const rk = c => (LEX.has(c.w) ? LEX.get(c.w) : Infinity);
    list = list.filter(c => c.tier !== 3 || c.w.split("'").length === 2 && c.w.split("'").every(x => LEX.has(x)));   // apostrophe seulement entre deux mots courants (« aujourd'hui ») ; pas de trait d'union (le dictionnaire contient des coupes absurdes)
    if (!list.length) return null;
    const ranked = list.filter(c => isFinite(rk(c)) && c.tier !== 3).sort((a, b) => rk(a) - rk(b));
    let top, dominant;
    if (ranked.length) { top = ranked[0]; dominant = ranked.length === 1 || (rk(top) < 6000 && rk(ranked[1]) >= rk(top) * 6); }
    else {
      const low = Math.min(...list.map(c => c.tier)); const same = list.filter(c => c.tier === low);
      top = same[0]; dominant = same.length === 1 && list.length <= 3;
    }
    const cands = (ranked.length ? ranked : list).map(c => c.w);
    if (!dominant) return { to: '', auto: false, tier: top.tier, cands };
    const to = top.w, tier = top.tier, ranked1 = isFinite(rk(top));
    let auto = true;
    if (tier === 0) auto = k.length >= 3;
    else if (k.length < 5 || participleTrap(to, k)) auto = false;
    else if (tier === 2) auto = true;
    else if (tier === 3) auto = true;                                               // « aujourdhui » : seul candidat
    else {
      const ek = editKind(strip(k), strip(to));
      const longer = to.length > k.length ? to : k;
      const dbl = (ek.type === 'ins' || ek.type === 'del') && longer[ek.pos] === longer[ek.pos - 1];
      if (ek.type === 'trans' || dbl) auto = true;
      else if (ek.type === 'sub') auto = ranked1 && plausibleSub(ek.a, ek.b);
      else auto = (ranked1 || k.length >= 7) && ek.pos < ek.n - 2;                  // en trop / manquante : jamais en fin de mot (pluriel, dérivé)
    }
    return { to: to.replace(/'/g, '’'), auto, tier, cands };
  }
  /* correction automatique d'un mot absent du dictionnaire complet (word : mot tel que tapé) → { to, src } ou null */
  function dicoFix(word, k) {
    if (k.length < 3) return null;
    if (opts.docCount && opts.docCount(k) >= 2) return null;                  // mot répété dans la séance : un terme voulu
    const p = dicoPick(k);
    if (!p || !p.auto || !p.to) return null;
    if (p.tier > 0 || strip(p.to) !== strip(k)) {
      if (opts.lang && opts.lang() !== 'fr') return null;
      if (p.tier > 0 && opts.near && !opts.near() && !(k.length >= 5 && p.cands.length === 1 && p.tier === 1 && editKind(strip(k), strip(p.to)).type === 'trans')) return null;   // réglage « mots proches » décoché : les inversions restent permises
    }
    return { to: caseLike(word, p.to), src: p.tier === 0 ? 'accent' : 'dico' };
  }

  /* mot tel que tapé (3 lettres ou plus) → { to, src } ou null. src : liste | appris | accent | frappe */
  function localFix(word) {
    if (!word || word.length < 3) return null;
    const k = word.toLowerCase();
    if (ignored.has(k)) return null;
    if (word !== k && word !== cap(k)) return null;                 // sigle, CamelCase : jamais
    if (TYPO_FIXES[k]) return { to: caseLike(word, TYPO_FIXES[k]), src: 'liste' };
    if (learned[k]) return { to: caseLike(word, learned[k]), src: 'appris' };
    if (!LEX.size || LEX.has(k)) return null;                        // mot connu : rien à faire
    if (inDico(k)) return null;                                      // 1.53 : forme du dictionnaire complet (français ou latin) : jamais corrigée
    if (/[^a-zàâäçéèêëîïôöûùüÿœæ]/.test(k)) return null;
    if (dicoFull()) return dicoFix(word, k);                          // 1.53 : candidats du dictionnaire complet (sinon : étages d'origine ci-dessous)
    // accent oublié : un seul mot du lexique a ce squelette (« ecole » → « école », mais « cote » reste « cote »)
    if (strip(k) === k) {
      const raw = BY_SKEL.get(k) || [];
      const c = raw.filter(x => !participleTrap(x, k));
      if (c.length === 1) return { to: caseLike(word, c[0]), src: 'accent' };
      if (raw.length) return null;   // 1.52 : plusieurs mots accentués possibles, ou seulement un participe (« donnees ») : on s'arrête là (« donnes » serait faux)
    }
    if (k.length < 5) return null;                                   // mots courts : trop de voisins
    const cands = new Set();
    for (let i = 0; i < k.length - 1; i++) {
      if (k[i] === k[i + 1]) { const t = k.slice(0, i) + k.slice(i + 1); if (LEX.has(t)) cands.add(t); continue; }   // lettre doublée
      const t = k.slice(0, i) + k[i + 1] + k[i] + k.slice(i + 2); if (LEX.has(t)) cands.add(t);                      // lettres inversées
    }
    if (cands.size === 1) return { to: caseLike(word, [...cands][0]), src: 'frappe' };
    if (cands.size) return null;
    /* 1.52 : étage « proche » — un seul mot du lexique à une lettre d'écart, avec tous les garde-fous de sureNear (à deux lettres :
       jamais d'office, seulement proposé par spellSuggest) */
    const n = nearest(k, { k: 1 });
    if (n && sureNear(k, n, word)) return { to: caseLike(word, n.to), src: 'proche' };
    return null;
  }
  /* ---------------- 1.52 : mot le plus proche du lexique ----------------
     Damerau-Levenshtein (transposition de deux lettres voisines = 1) en bande |i − j| ≤ k ; renvoie k + 1 dès que la
     distance dépasse k (sortie anticipée). Tampons réutilisés : appelée des centaines de fois par mot. */
  const DL_BUF = [new Array(40), new Array(40), new Array(40)];
  function dlDistance(a, b, k) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > k) return k + 1;
    if (!m) return n; if (!n) return m;
    const INF = k + 1;
    if (n + 1 > DL_BUF[0].length) for (const buf of DL_BUF) buf.length = n + 1;
    let prev2 = DL_BUF[0], prev = DL_BUF[1], cur = DL_BUF[2];
    for (let j = 0; j <= n; j++) prev[j] = j <= k ? j : INF;
    for (let i = 1; i <= m; i++) {
      cur[0] = i <= k ? i : INF;
      const lo = Math.max(1, i - k), hi = Math.min(n, i + k);
      let rowMin = INF;
      for (let j = 1; j <= n; j++) {
        if (j < lo || j > hi) { cur[j] = INF; continue; }
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v > INF ? INF : v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > k) return INF;
      const t = prev2; prev2 = prev; prev = cur; cur = t;
    }
    return Math.min(prev[n], INF);
  }
  /* mot (minuscule) → { to, d, sim, second, rank, unique } ou null. Candidats : même première lettre (sans accent), longueur
     L − 1 … L + 1 (± 2 à partir de 8 lettres quand k = 2) ; sim = 1 − d / longueur max ; second = distance du 2e candidat
     (k + 1 s'il n'y en a pas) ; unique = un seul candidat à la meilleure distance */
  function nearest(word, { k = 1 } = {}) {
    const w = String(word || '').toLowerCase(); if (w.length < 3 || !LEX.size) return null;
    const sw = strip(w), L = w.length, k0 = sw[0], mask = letterMask(sw);
    const span = k >= 2 && L >= 8 ? 2 : 1;
    let best = null, bestD = k + 1, second = k + 1, ties = 0;
    for (let len = L - span; len <= L + span; len++) {
      const e = BY_LF.get(k0 + ':' + len); if (!e) continue;
      for (let i = 0; i < e.w.length; i++) {
        if (popcount(mask ^ e.m[i]) > 2 * k) continue;                   // filtre rapide : trop de lettres différentes
        const c = e.w[i]; if (c === w) continue;
        const d = dlDistance(sw, e.s[i], k);
        if (d > k) continue;
        if (d < bestD) { second = bestD; bestD = d; best = c; ties = 1; }
        else if (d === bestD) { ties++; second = d; if (LEX.get(c) < LEX.get(best)) best = c; }
        else if (d < second) second = d;
      }
    }
    if (!best) return null;
    return { to: best, d: bestD, sim: 1 - bestD / Math.max(L, best.length), second, rank: LEX.get(best), unique: ties === 1 };
  }
  /* nature de l'écart entre deux squelettes à distance ≤ 1 : { type: 'accent' | 'sub' | 'trans' | 'ins' | 'del', pos, a, b } */
  function editKind(sa, sb) {
    if (sa === sb) return { type: 'accent' };
    if (sa.length === sb.length) {
      let i = 0; while (sa[i] === sb[i]) i++;
      if (sa.slice(i + 1) === sb.slice(i + 1)) return { type: 'sub', pos: i, a: sa[i], b: sb[i] };
      return { type: 'trans', pos: i };
    }
    const [lo, hi] = sa.length < sb.length ? [sa, sb] : [sb, sa];
    let i = 0; while (lo[i] === hi[i]) i++;
    return { type: sa.length < sb.length ? 'ins' : 'del', pos: i, n: hi.length };
  }
  /* substitution plausible pour une coquille : voyelle contre voyelle (« parlemant »), ou paire phonétique (s/z, c/s, c/k, k/q, g/j) —
     une consonne changée fait le plus souvent un autre mot (« colite » / « comité », « caducité » / « capacité ») */
  const VOWELS = 'aeiouy';
  const PHON = ['sz', 'cs', 'ck', 'kq', 'gj'];
  const plausibleSub = (a, b) => (VOWELS.includes(a) && VOWELS.includes(b)) || PHON.includes(a + b) || PHON.includes(b + a);
  /* la correction « proche » est-elle sûre ? (k : mot en minuscules, word : mot tel que tapé). Jamais à deux lettres d'écart
     (« amortissement » n'est pas « avertissement ») ; jamais une lettre ajoutée ou retirée en fin de mot (pluriel, dérivé :
     « coupon(s) », « pointeur » / « pointer ») */
  function sureNear(k, n, word) {
    if (!n || k !== word) return false;                                   // minuscule initiale seulement : jamais un nom propre ou un sigle
    const L = k.length;
    if (n.d > 1) return false;
    if (L < (n.d === 0 ? 5 : 6)) return false;
    if (n.sim < 0.7) return false;
    if (!n.unique || n.second - n.d < 1) return false;
    if (n.rank > 12000) return false;
    if (participleTrap(n.to, k)) return false;
    if (/[^a-zàâäçéèêëîïôöûùüÿœæ]/.test(k)) return false;
    if (ignored.has(k) || TYPO_FIXES[k] || learned[k]) return false;
    const ek = editKind(strip(k), strip(n.to));
    if (ek.type === 'accent' && participleTrap(k, strip(n.to))) return false;   // « soldé » n'est pas « solde »
    if (ek.type === 'sub' && !plausibleSub(ek.a, ek.b)) return false;
    if ((ek.type === 'ins' || ek.type === 'del') && ek.pos >= ek.n - 2) return false;
    if (opts.docCount && opts.docCount(k) >= 2) return false;            // mot répété dans la séance : un terme voulu
    if (opts.lang && opts.lang() !== 'fr') return false;
    if (opts.near && !opts.near()) return false;                         // réglage « mots proches » décoché
    return true;
  }
  /* 1.52 : suggestions (jamais automatiques) pour les mots absents du lexique, proches d'un seul mot connu ; seuils souples.
     text : une phrase ; renvoie des fixes { avant, apres, kind, regle, at, soft: true } (at dans la phrase) */
  const ABBR_BEFORE = /(?:^|\s)(?:art|n°|no|c|p|pp|al|cf|chap|vol|t|v|éd|ed|op|loc|cit|ibid|etc)\.\s*$/i;
  function spellSuggest(text, blockId) {
    void blockId;
    const out = []; const t = String(text || ''); if (!LEX.size) return out;
    const re = /[A-Za-zÀ-ÿœŒæÆ]+(?:['’-][A-Za-zÀ-ÿœŒæÆ]+)*/g; let m;
    while ((m = re.exec(t))) {
      const w = m[0], k = w.toLowerCase(), at = m.index;
      if (w.length > 30) continue;                                        // 1.60 : pas de suggestion pour un « mot » démesuré
      if (w.length < 4 || w !== k) continue;                              // majuscule, sigle, CamelCase : jamais
      if (/['’-]/.test(k) || /\d/.test(t.slice(Math.max(0, at - 1), at + w.length + 1))) continue;
      if (/[^a-zàâäçéèêëîïôöûùüÿœæ]/.test(k)) continue;
      if (at > 0 && /['’]/.test(t[at - 1])) continue;                      // élision : « l'ebitda »
      if (ABBR_BEFORE.test(t.slice(0, at))) continue;                      // « art. 1240 », « C. civ. »
      if (ignored.has(k) || LEX.has(k) || inDico(k)) continue;           // 1.53 : jamais pour un mot du dictionnaire complet
      if (opts.docCount && opts.docCount(k) >= 2) continue;
      let to = TYPO_FIXES[k] || learned[k] || '';
      if (!to && dicoFull()) {
        const p = dicoPick(k);                                          // 1.53 : candidats du dictionnaire (le plus courant d'abord)
        if (p && p.to) to = p.to;
        else if (p && p.cands.length && LEX.has(p.cands[0])) to = p.cands[0].replace(/'/g, '’');
      }
      if (!to) {
        const n = nearest(k, { k: 2 });
        if (!n || !n.unique || n.rank > 20000) continue;
        if (!(n.d <= 1 || (n.d === 2 && k.length >= 9))) continue;
        if (n.d <= 1) {
          const ek = editKind(strip(k), strip(n.to));
          if ((ek.type === 'ins' || ek.type === 'del') && ek.pos >= ek.n - 2) continue;   // pluriel ou dérivé : « neurone(s) », « pointeur » / « pointer »
          if (ek.type === 'accent' && participleTrap(n.to, k)) continue;
        }
        to = n.to;
      }
      if (!to || to === k) continue;
      out.push({ avant: w, apres: caseLike(w, to), kind: 'orthographe', regle: 'Mot inconnu', at, soft: true });
    }
    return out;
  }
  function learn(from, to) {
    const a = String(from || '').trim().toLowerCase(), b = String(to || '').trim();
    if (!a || !b || a === b.toLowerCase() || /\s/.test(a) || /\s/.test(b) || a.length < 3) return;
    if (ignored.has(a) || LEX.has(a)) return;
    learned[a] = b[0].toLowerCase() + b.slice(1);   // en minuscule initiale : la casse du mot tapé est reprise à l'application
    const keys = Object.keys(learned); if (keys.length > 2000) for (const k of keys.slice(0, 500)) delete learned[k];
    persist();
  }
  function ignore(word) { const k = String(word || '').trim().toLowerCase(); if (!k) return; ignored.add(k); delete learned[k]; persist(); }
  const isIgnored = word => ignored.has(String(word || '').toLowerCase());
  function forget() { learned = {}; ignored = new Set(); persist(); }

  /* ---------------- phrases ---------------- */
  /* découpe en phrases : fin sur . ! ? … suivi d'un blanc puis d'une majuscule, d'un guillemet ou d'un retour à la ligne
     (« art. 1240 », « C. civ. » ne coupent pas) ; renvoie [{ s, e, text }] (offsets dans le texte brut) */
  function sentences(text) {
    const out = []; const t = String(text || '');
    let s = 0;
    const re = /[.!?…]+["»”')\]]*(?=\s+(?:[A-ZÀ-ÝŒ«"“(\[]|[-–—•])|\s*\n|\s*$)|\n+/g;
    let m;
    while ((m = re.exec(t))) {
      const e = m.index + (m[0].trim() ? m[0].length : 0);
      push(s, m[0].trim() ? e : m.index);
      s = m.index + m[0].length;
      if (re.lastIndex === m.index) re.lastIndex++;
    }
    push(s, t.length);
    function push(a, b) {
      let txt = t.slice(a, b);
      const lead = txt.length - txt.replace(/^\s+/, '').length;
      txt = txt.trim(); if (!txt) return;
      out.push({ s: a + lead, e: a + lead + txt.length, text: txt });
    }
    return out;
  }
  const words = s => String(s || '').split(/[^A-Za-zÀ-ÿœŒ'’-]+/).filter(w => w.length > 1);
  /* une phrase vaut-elle une analyse ? (assez de mots, pas un sigle / une référence / une formule) */
  function worth(text) {
    const w = words(text);
    if (w.length < MIN_WORDS) return false;
    const letters = (text.match(/[A-Za-zÀ-ÿ]/g) || []).length;
    if (letters < text.length * 0.5) return false;                   // chiffres, symboles, références
    if (text === text.toUpperCase()) return false;                   // tout en capitales : sigle, titre
    return true;
  }
  const norm = s => String(s || '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
  function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
  const keyOf = (text, ctx) => hash(`${ctx.level || 'standard'}|${ctx.lang || 'fr'}|${ctx.strict ? 's' : ''}|${norm(text)}`);

  /* ---------------- mémoire des phrases ---------------- */
  function cacheGet(key) { const c = cache[key]; if (!c) return undefined; c.t = Date.now(); return c.f; }
  function cacheSet(key, fixes) {
    cache[key] = { f: fixes, t: Date.now() };
    const keys = Object.keys(cache);
    if (keys.length > CACHE_MAX) { keys.sort((a, b) => cache[a].t - cache[b].t); for (const k of keys.slice(0, 1000)) delete cache[k]; }
    persist();
  }
  function clearCache() { cache = {}; persist(); }

  /* ---------------- AlixoAI : disponibilité et interrupteur (1.37 ; 1.44 : sur l'ordinateur) ----------------
     getConfig() / setConfig() ne servent qu'à l'interrupteur { off } (« Désactiver » dans Paramètres › IA), gardé pour
     les appelants historiques (cloudconfig.js, tests). */
  function getConfig() { const A = AI(); return { provider: 'alixoai', endpoint: 'local', model: 'AlixoAI', key: '', on: !!(A && A.ready()), off: !!(A && !A.enabled()) }; }
  function setConfig(c) { const A = AI(); if (!A) return; if (c && typeof c === 'object' && 'off' in c) A.setEnabled(!c.off); }
  /* prêt = AlixoAI est active et peut répondre (modèle installé sur l'ordinateur, moteur en marche ou prêt à démarrer) */
  function configured() { const A = AI(); return !!A && A.enabled() && A.available().ok; }
  const isLocal = () => false;
  const isLocalUrl = u => { try { const h = new URL(u).hostname; return /^(localhost|127\.|0\.0\.0\.0|\[?::1\]?$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || /\.local$/.test(h); } catch { return false; } };
  /* appel brut (vérification, tests) : AlixoAI répond à une consigne libre (tâche « correct ») */
  async function call(cfg, { system, user, maxTokens = 256, timeoutMs = 60000, temperature = 0 } = {}) {
    const A = AI(); const C = window.AlixoEngine;
    if (!A || !C) return { ok: false, status: 0, error: 'AlixoAI n’est pas chargée.' };
    /* AlixoAI en ligne : le Worker n'accepte aucune consigne libre (il construit lui-même les siennes) */
    if (window.AlixoCloudAI && AlixoCloudAI.active()) return { ok: false, status: 0, error: 'AlixoAI en ligne ne prend pas de consigne libre.' };
    if (!configured() && !(cfg && cfg.force)) return { ok: false, status: 0, error: A.enabled() ? A.available().reason : 'AlixoAI est désactivée (Paramètres › IA › Réactiver).' };
    return C.chat({ task: 'correct', system, user, maxTokens, temperature, timeoutMs: Math.max(timeoutMs, 60000) });
  }
  const LANG_NAMES = { fr: 'français', en: 'anglais', es: 'espagnol', de: 'allemand', it: 'italien', pt: 'portugais' };
  const KINDS = { f: 'frappe', o: 'orthographe', g: 'grammaire', t: 'typographie', r: 'reformulation' };

  /* retrouve un extrait dans un texte (apostrophes droites / typographiques, espaces insécables) ; null sinon */
  function locate(text, avant) {
    if (!avant) return null;
    const t = String(avant).trim(); if (!t) return null;
    for (const c of [avant, t, t.replace(/'/g, '’'), t.replace(/’/g, "'")]) if (c && text.includes(c)) return c;
    const soft = x => x.replace(/[  ]/g, ' ').replace(/\s+/g, ' ');
    const st = soft(text); let sa = soft(t);
    let i = st.indexOf(sa);
    if (i < 0) { sa = sa.replace(/'/g, '’'); i = st.indexOf(sa); }
    if (i < 0) { sa = sa.replace(/’/g, "'"); i = st.indexOf(sa); }
    if (i < 0) return null;
    const orig = text.slice(i, i + sa.length);
    return soft(orig) === sa ? orig : null;
  }
  function align(avant, apres) {
    if (avant.includes('’') && !avant.includes("'")) return apres.replace(/'/g, '’');
    if (avant.includes("'") && !avant.includes('’')) return apres.replace(/’/g, "'");
    return apres;
  }
  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  /* une correction est une « faute de frappe sûre » : un seul mot, à peine changé. 1.21 : seulement quand le modèle l'a
     classée « frappe » ; 1.29 : aussi une faute d'orthographe mineure relevée plus tard par le modèle (accent oublié,
     lettre doublée ou manquante, lettres inversées) dont le résultat est un mot du lexique et le mot tapé n'en est pas
     un — jamais un homophone grammatical (a/à, et/est), ni une reformulation : ceux-là restent proposés (Tab). */
  function sureTypo(f) {
    /* 1.66 : règles de grammaire / typographie marquées « sûres » par js/grammaire.js (« d'ou » → « d'où », « je peut » → « je peux »,
       double espace…) : appliquées d'office comme une faute de frappe — jamais un homophone ambigu (« il à », « ses / ces ») */
    if (f && (f.kind === 'grammaire' || f.kind === 'typographie')) { const G = GRAMMAR(); return !!(G && G.SURE && G.SURE.has(f.regle) && !ignored.has(String(f.avant).toLowerCase())); }
    if (!f || (f.kind !== 'frappe' && f.kind !== 'orthographe')) return false;
    const a = String(f.avant).trim(), b = String(f.apres).trim();
    if (!a || !b || /\s/.test(a) || /\s/.test(b) || a.length < 3) return false;
    if (a === a.toUpperCase() && /[A-Z]/.test(a)) return false;
    if (a.toLowerCase() === b.toLowerCase()) return false;
    if (ignored.has(a.toLowerCase())) return false;
    const d = levenshtein(a.toLowerCase(), b.toLowerCase());
    if (f.kind === 'frappe') return d <= (a.length >= 8 ? 3 : 2);
    return minorSpelling(a, b, d);
  }
  /* faute d'orthographe « mineure » : le mot corrigé est connu, le mot tapé ne l'est pas, et ils ne diffèrent que par
     les accents ou par une lettre (deux à partir de 8 lettres) */
  function minorSpelling(a, b, d) {
    const ka = a.toLowerCase(), kb = b.toLowerCase();
    if (/[^a-zàâäçéèêëîïôöûùüÿœæ-]/.test(kb) || /[^a-zàâäçéèêëîïôöûùüÿœæ-]/.test(ka)) return false;
    if (!LEX.size || !LEX.has(kb) || LEX.has(ka) || inDico(ka)) return false;
    if (strip(ka) === strip(kb)) return true;
    return d <= (a.length >= 8 ? 2 : 1);
  }
  /* 1.52 : explication du modèle aux guillemets déséquilibrés (« Verbe être : « était », « Deux n : « connaître ») : un mot
     seul après le « ouvrant est gardé sans guillemet (« Deux n : connaître »), sinon on coupe avant le « ; un » orphelin
     est retiré */
  function ruleText(r) {
    r = String(r || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const open = (r.match(/«/g) || []).length, close = (r.match(/»/g) || []).length;
    if (open > close) {
      const i = r.lastIndexOf('«'); const before = r.slice(0, i), after = r.slice(i + 1).trim();
      r = after && after.length <= 30 && !/[«»]/.test(after) ? (before + after).replace(/\s+/g, ' ') : before.replace(/[\s:;,–—-]+$/, '');
    } else if (close > open) r = r.replace(/\s*»(?![^«]*«)/, '');
    return r.trim();
  }
  /* normalise la réponse d'une phrase : [[avant, apres, type, regle]…] → fixes localisées dans la phrase */
  function fixesFor(text, raw) {
    const out = []; const seen = new Set();
    for (const x of Array.isArray(raw) ? raw : []) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string') continue;
      const avant = locate(text, x[0]); if (!avant) continue;
      const apres = align(avant, x[1]); if (!apres || apres === avant || seen.has(avant)) continue;
      seen.add(avant);
      const kind = KINDS[String(x[2] || '').toLowerCase()] || 'orthographe';
      out.push({ avant, apres, kind, regle: ruleText(x[3]), at: text.indexOf(avant) });
    }
    return out;
  }
  const compact = f => f.map(x => [x.avant, x.apres, Object.keys(KINDS).find(k => KINDS[k] === x.kind) || 'o', x.regle]);

  /* ---------------- une requête : phrases (+ paragraphes à classer) ---------------- */
  /* items : [{ key, text, lang, block, styleTag }] ; styleBlocks : { tag → [indices] } */
  async function request(mode, items, ctx, styleBlocks) {
    if (!configured()) throw new Error('AlixoAI n’est pas disponible.');
    const withStyle = styleBlocks && Object.keys(styleBlocks).length > 0;
    const chars = items.reduce((n, it) => n + it.text.length + 4, 0);
    let r;
    try { r = await AI().run('correct', { mode, items: items.map(it => ({ text: it.text })), ctx, styleBlocks: withStyle ? styleBlocks : null }); }
    catch (e) { stats.req++; stats.chars += chars; stats.sent += items.length; persist(); throw e; }
    stats.req++; stats.chars += chars; stats.sent += items.length;
    stats.tokIn = (stats.tokIn || 0) + (r.tokIn || 0); stats.tokOut = (stats.tokOut || 0) + (r.tokOut || 0); persist();
    const c = r.c || {};
    const results = items.map((it, i) => ({ item: it, fixes: fixesFor(it.text, c[String(i + 1)]) }));
    const styles = {};
    if (withStyle && r.m) for (const [tag, v] of Object.entries(r.m)) if (v && v.t) styles[tag] = { type: String(v.t), terme: String(v.terme || '').trim(), raison: String(v.raison || '').trim() };
    return { results, styles };
  }

  /* ---------------- pendant la frappe : file d'attente, grammaire sur l'appareil (1.43) ----------------
     Plus d'IA ici : les phrases nouvelles ou modifiées passent par js/grammaire.js (quelques millisecondes), sans
     requête ni carte graphique. Les phrases déjà relues par AlixoAI (F7) ressortent de la mémoire telles quelles. */
  let opts = {};               // fourni par app.js : ctx(), text(blockId) → { text, lang, type } | null, onResult, onError, caretIn(blockId, s, e) ; 1.52 : docCount(word), lang(), near()
  const pending = new Map();   // blockId → { keys: Map(key → { text }), lang }
  const timers = new Map();    // blockId → timer
  let runTm = null;

  function init(o) { opts = Object.assign({}, opts, o); }
  const ctxOf = () => (opts.ctx ? opts.ctx() : {}) || {};

  /* prépare les phrases d'un bloc : celles en mémoire sont rendues tout de suite, les autres mises en file */
  function collect(blockId, { all = false } = {}) {
    const info = opts.text ? opts.text(blockId) : null;
    if (!info || !info.text) return;
    const ctx = Object.assign({}, ctxOf(), { lang: info.lang || 'fr' });
    const sents = sentences(info.text);
    const fromCache = [];
    let entry = pending.get(blockId);
    for (let i = 0; i < sents.length; i++) {
      const sn = sents[i];
      if (!worth(sn.text)) continue;
      // la phrase qui porte encore le curseur (dernier mot en cours) attend la fin de phrase ou la pause : on ne la relit qu'avec « all »
      if (!all && opts.caretIn && opts.caretIn(blockId, sn.s, sn.e) && !/[.!?…]["»”')\]]*$/.test(sn.text)) continue;
      const key = keyOf(sn.text, ctx);
      const hit = cacheGet(key);
      if (hit !== undefined) { stats.cached++; fromCache.push({ key, text: sn.text, fixes: hit.map(x => ({ avant: x[0], apres: x[1], kind: KINDS[x[2]] || 'orthographe', regle: ruleText(x[3]), at: sn.text.indexOf(x[0]) })).filter(f => f.at >= 0) }); continue; }
      if (!entry) { entry = { keys: new Map(), lang: ctx.lang }; pending.set(blockId, entry); }
      entry.keys.set(key, { text: sn.text });
    }
    if (fromCache.length && opts.onResult) opts.onResult(blockId, fromCache, { cached: true });
    if (entry && !entry.keys.size) pending.delete(blockId);
    if (pending.size) schedule();
  }
  function arm(blockId, ms, o) {
    clearTimeout(timers.get(blockId));
    timers.set(blockId, setTimeout(() => { timers.delete(blockId); collect(blockId, o); }, ms));
  }
  /* appels d'app.js */
  function typed(blockId) { if (!enabled()) return; arm(blockId, PAUSE_MS, { all: true }); }                           // pause de frappe : tout, même la phrase en cours
  function sentenceDone(blockId) { if (!enabled()) return; arm(blockId, SENTENCE_MS, { all: false }); }                 // fin de phrase : les phrases terminées
  function left(blockId) { if (!enabled()) return; arm(blockId, LEAVE_MS, { all: true }); }                             // sortie du bloc : tout
  function drop(blockId) { clearTimeout(timers.get(blockId)); timers.delete(blockId); pending.delete(blockId); }
  const enabled = () => !!(opts.enabled ? opts.enabled() : true);

  function schedule() { if (!runTm) runTm = setTimeout(run, 0); }
  /* relit les phrases en file avec la grammaire sur l'appareil (seulement en français : les règles sont françaises) */
  function run() {
    runTm = null;
    if (!pending.size) return;
    if (!enabled()) { pending.clear(); return; }
    const G = GRAMMAR();
    const level = ctxOf().level || 'standard';
    for (const [blockId, entry] of [...pending]) {
      pending.delete(blockId);
      if (!G || (entry.lang && entry.lang !== 'fr')) continue;
      const list = [];
      try {
        for (const [key, v] of entry.keys) {
          stats.sent++; stats.chars += v.text.length;
          const fixes = G.check(v.text, { level });
          for (const f of spellSuggest(v.text, blockId)) if (!fixes.some(x => x.at === f.at)) fixes.push(f);   // 1.52 : mots inconnus proches d'un mot connu (suggestions)
          fixes.sort((a, b) => a.at - b.at);
          list.push({ key, text: v.text, fixes: fixes.filter(f => !ignored.has(String(f.avant).toLowerCase())) });
        }
      } catch (err) { if (opts.onError) opts.onError(err); continue; }
      persist();
      if (list.length && opts.onResult) opts.onResult(blockId, list, { cached: false, local: true });
    }
  }

  /* ---------------- AlixoAI (sur l’ordinateur), à la demande (F7) : tout un cours ---------------- */
  /* blocks : [{ id, text, lang }] → [{ id, avant, apres, regle, kind, at }] ; second = seconde lecture (ignore la mémoire) */
  async function analyzeBlocks(blocks, { onProgress, second = false, already = [] } = {}) {
    const base = ctxOf();
    const all = []; const todo = [];
    for (const b of blocks) {
      const ctx = Object.assign({}, base, { lang: b.lang || 'fr', strict: second });
      for (const sn of sentences(b.text)) {
        if (!worth(sn.text)) continue;
        const key = keyOf(sn.text, ctx);
        const hit = second ? undefined : cacheGet(key);
        if (hit !== undefined) { stats.cached++; for (const x of hit) { const at = sn.text.indexOf(x[0]); if (at >= 0) all.push({ id: b.id, avant: x[0], apres: x[1], kind: KINDS[x[2]] || 'orthographe', regle: ruleText(x[3]), at: sn.s + at }); } continue; }
        todo.push({ key, text: sn.text, blockId: b.id, lang: ctx.lang, s: sn.s });
      }
    }
    // lots par taille (une langue par lot)
    const batches = []; let cur = [], n = 0;
    for (const it of todo) {
      if (cur.length && (n + it.text.length > maxBatchFull() || cur[0].lang !== it.lang || cur.length >= 40)) { batches.push(cur); cur = []; n = 0; }
      cur.push(it); n += it.text.length + 4;
    }
    if (cur.length) batches.push(cur);
    let step = 0;
    for (const batch of batches) {
      if (onProgress) onProgress(step, batches.length);
      const ctx = Object.assign({}, base, { lang: batch[0].lang, strict: second });
      // seconde lecture : on rappelle ce qui a déjà été relevé pour ne pas le répéter
      if (second && already.length) ctx.already = already.filter(a => batch.some(it => it.blockId === a.id)).slice(0, 60);
      const { results } = await request('full', batch, ctx, null);
      for (const r of results) {
        if (!second) cacheSet(r.item.key, compact(r.fixes));
        for (const f of r.fixes) all.push({ id: r.item.blockId, avant: f.avant, apres: f.apres, kind: f.kind, regle: f.regle, at: r.item.s + f.at });
      }
      step++;
    }
    if (onProgress) onProgress(batches.length, batches.length);
    return all;
  }

  /* ---------------- statistiques (Paramètres › IA) ---------------- */
  function getStats() { return Object.assign({ learned: Object.keys(learned).length, ignored: ignored.size, cacheSize: Object.keys(cache).length, lexicon: LEX.size, dico: window.AlixoDico ? window.AlixoDico.size() : { fr: 0, la: 0, bytes: 0 } }, stats); }
  function resetStats() { for (const k of ['req', 'sent', 'cached', 'local', 'auto', 'chars', 'tokIn', 'tokOut']) stats[k] = 0; stats.since = Date.now(); persist(); }
  const note = k => { stats[k] = (stats[k] || 0) + 1; persist(); };

  return {
    init, typed, sentenceDone, left, drop, pending: () => pending.size,
    localFix, learn, ignore, isIgnored, forget, known,
    nearest, dlDistance, spellSuggest,   // 1.52
    dicoCands, dicoPick,                 // 1.53
    sentences, worth, sureTypo, levenshtein, locate, align,
    analyzeBlocks, request, call,
    getConfig, setConfig, configured, isLocalUrl, isLocal,
    cacheGet, cacheSet, clearCache, keyOf,
    stats: getStats, resetStats, note,
    TYPO_FIXES, LANG_NAMES
  };
})();
