/* ============================================================
   Alixo 1.66.0 — blocs par spécialité (données déclaratives) :
   fiches, encadrés, modèles de tableau et calculateurs de toutes les spécialités, dont la nouvelle
   spécialité Agriculture & Agronomie.
   - FICHES   : même format que AlixoMed.FICHES (rendu générique js/fiche.js, insertion « f-<clé> ») ;
   - CALLOUTS : même format que CALLOUTS d'app.js (insertion « c-<clé> », couleur [clair, sombre]) ;
   - TABLES   : modèles de tableau (insertion « tb-<clé> » : un tableau ordinaire, en-têtes et lignes pré-remplies) ;
   - CALCS    : même format que AlixoMed.CALCS (insertion « mc-<clé> », bloc « mcalc ») ; `spec` : spécialité ; `color` : couleur
                de la carte (variable CSS --mc, celle de la spécialité) ; `foot` : avertissement en pied de carte, hors résultats.
   Chargé APRÈS med.js (les fiches et calculateurs y sont enregistrés tout de suite) et AVANT app.js, qui lit
   CALLOUTS, slashItems() et newSections(). Les textes (name, sub, ph) sont des données fixes, sans balise.
   ============================================================ */
'use strict';

window.AlixoSpecBlocks = (() => {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const escH = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ---------------- fiches ---------------- */
  const FICHES = {
    /* ---- Droit ---- */
    comarret: { name: 'Commentaire d’arrêt', ico: 'gavel', color: '#7d3c62', dark: '#d39ac0', head: 'Juridiction, date et numéro de l’arrêt', spec: 'droit',
      sub: 'Faits, procédure, problème de droit, solution, plan en deux parties', kw: 'commentaire arret jurisprudence plan methode',
      fields: [['accroche', 'Accroche'], ['faits', 'Faits'], ['procedure', 'Procédure'], ['theses', 'Thèses en présence'], ['probleme', 'Problème de droit'], ['solution', 'Solution'], ['plan1', 'I. Première partie'], ['plan2', 'II. Seconde partie']],
      ph: { accroche: 'Une phrase qui situe l’arrêt dans son actualité ou dans le débat juridique.', faits: 'Les faits utiles, qualifiés juridiquement.', procedure: 'Décisions des juges du fond, auteur du pourvoi.',
        theses: 'Les arguments du pourvoi et ceux de la décision attaquée.', probleme: 'La question de droit, sous forme de question.', solution: 'Le dispositif et le visa : rejet ou cassation, et pourquoi.',
        plan1: 'Intitulé du I, chapeau, puis A et B avec leurs intitulés.', plan2: 'Intitulé du II, chapeau, puis A et B : en général la valeur et la portée.' } },
    dissjur: { name: 'Dissertation juridique', ico: 'scroll', color: '#5a4fa0', dark: '#aea6e6', head: 'Sujet de la dissertation', spec: 'droit',
      sub: 'Accroche, définitions, intérêt, problématique, plan détaillé', kw: 'dissertation juridique plan problematique methode',
      fields: [['accroche', 'Accroche'], ['definitions', 'Définition des termes'], ['interet', 'Intérêt du sujet'], ['problematique', 'Problématique'], ['annonce', 'Annonce de plan'], ['plan', 'Plan détaillé']],
      ph: { accroche: 'Une citation, un fait d’actualité ou une décision qui amène le sujet.', definitions: 'Chaque terme du sujet, défini juridiquement, avec ses limites.',
        interet: 'Intérêt théorique et intérêt pratique ; délimitation du sujet.', problematique: 'La question qui guidera toute la démonstration.',
        annonce: 'Les deux parties, en une ou deux phrases.', plan: 'I. A. B. / II. A. B. avec les chapeaux et les transitions.' } },
    comart: { name: 'Commentaire d’article', ico: 'book', color: '#9a5b2e', dark: '#dba67c', head: 'Article commenté (ex. art. 1240 C. civ.)', spec: 'droit',
      sub: 'Texte, place dans le code, analyse terme à terme, portée', kw: 'commentaire article code loi',
      fields: [['texte', 'Texte de l’article'], ['place', 'Place dans le code'], ['analyse', 'Analyse terme à terme'], ['portee', 'Portée'], ['critiques', 'Critiques']],
      ph: { texte: 'Recopiez la version en vigueur, avec sa date.', place: 'Livre, titre, chapitre ; articles voisins ; origine du texte.',
        analyse: 'Chaque terme important : son sens, ses conditions, l’interprétation des juges.', portee: 'Ce que l’article change en pratique ; jurisprudence qui l’applique.', critiques: 'Limites, imprécisions, propositions de réforme.' } },

    /* ---- Économie, finance ---- */
    indicateur: { name: 'Indicateur économique', ico: 'chart-line', color: '#2c6e8a', dark: '#7fbcd6', head: 'Indicateur (ex. PIB, taux de chômage)', spec: 'economie',
      sub: 'Définition, calcul, source, limites, dernière valeur', kw: 'indicateur pib chomage inflation insee eurostat statistique',
      fields: [['def', 'Définition'], ['calcul', 'Mode de calcul'], ['source', 'Source'], ['limites', 'Limites'], ['valeur', 'Dernière valeur connue']],
      ph: { def: 'Ce que mesure l’indicateur, en une ou deux phrases.', calcul: 'Formule, unité, périodicité.', source: 'Organisme producteur (INSEE, Eurostat, OCDE…) et lien.',
        limites: 'Ce qu’il ne mesure pas, biais et précautions de lecture.', valeur: 'Valeur, date et source exacte : elle change à chaque publication.' } },
    politeco: { name: 'Politique économique', ico: 'landmark', color: '#5b6b2a', dark: '#b3c27a', head: 'Politique (ex. relance budgétaire de 2009)', spec: 'economie',
      sub: 'Objectif, instruments, canaux de transmission, effets, limites', kw: 'politique economique budgetaire monetaire relance austerite',
      fields: [['objectif', 'Objectif'], ['instruments', 'Instruments'], ['canaux', 'Canaux de transmission'], ['effets', 'Effets attendus'], ['limites', 'Limites']],
      ph: { objectif: 'Croissance, emploi, stabilité des prix, équilibre extérieur…', instruments: 'Taux directeurs, dépenses publiques, fiscalité, réglementation…',
        canaux: 'Les mécanismes par lesquels l’instrument agit sur l’objectif.', effets: 'Effets à court et à long terme, avec des exemples chiffrés si possible.', limites: 'Effets d’éviction, délais, contraintes, critiques théoriques.' } },
    instrument: { name: 'Instrument financier', ico: 'coins', color: '#2e8b8b', dark: '#6cc6c6', head: 'Instrument (ex. obligation à taux fixe)', spec: 'finance',
      sub: 'Nature, fonctionnement, rendement, risques', kw: 'instrument financier action obligation option produit derive bourse',
      fields: [['nature', 'Nature'], ['fonct', 'Fonctionnement'], ['rendement', 'Rendement'], ['risques', 'Risques'], ['usages', 'Usages']],
      ph: { nature: 'Action, obligation, option, contrat à terme, part d’OPC…', fonct: 'Émetteur, flux, échéance, marché de cotation.',
        rendement: 'D’où vient la rémunération ; formule si utile.', risques: 'Risque de marché, de crédit, de liquidité, de taux, de change.', usages: 'Placement, couverture, spéculation : un exemple.' } },

    /* ---- Maths ---- */
    exocorr: { name: 'Exercice corrigé', ico: 'pencil', color: '#33658a', dark: '#86b4d8', head: 'Exercice (chapitre, source)', spec: 'maths',
      sub: 'Énoncé, indications, correction, méthode à retenir', kw: 'exercice corrige correction enonce entrainement',
      fields: [['enonce', 'Énoncé'], ['indications', 'Indications'], ['correction', 'Correction'], ['methode', 'Méthode à retenir']],
      ph: { enonce: 'L’énoncé complet, avec les données.', indications: 'Des pistes pour démarrer, sans donner la solution.',
        correction: 'La solution rédigée, étape par étape.', methode: 'Ce qu’il faut savoir refaire seul.' } },

    /* ---- Science politique ---- */
    penseur: { name: 'Penseur politique', ico: 'feather', color: '#3d6bb5', dark: '#8fb0e6', head: 'Nom du penseur (dates)', spec: 'sciencepo',
      sub: 'Époque, œuvres, concepts, citation', kw: 'penseur philosophe politique auteur theorie',
      fields: [['epoque', 'Époque et contexte'], ['oeuvres', 'Œuvres majeures'], ['concepts', 'Concepts clés'], ['citation', 'Citation'], ['posterite', 'Postérité']],
      ph: { epoque: 'Le contexte politique dans lequel il écrit.', oeuvres: 'Titres et dates.', concepts: 'Les notions qu’il forge ou renouvelle.',
        citation: 'Une phrase courte, avec sa source.', posterite: 'Qui s’en réclame, qui le critique.' } },
    regime: { name: 'Régime politique', ico: 'vote', color: '#7a3e8e', dark: '#c89ad8', head: 'Régime (ex. régime parlementaire)', spec: 'sciencepo',
      sub: 'Séparation des pouvoirs, désignation, rapports entre pouvoirs', kw: 'regime politique parlementaire presidentiel constitution institutions',
      fields: [['separation', 'Séparation des pouvoirs'], ['designation', 'Désignation des gouvernants'], ['rapports', 'Rapports exécutif-législatif'], ['exemples', 'Exemples'], ['limites', 'Critiques et dérives']],
      ph: { separation: 'Souple ou stricte ; qui détient quel pouvoir.', designation: 'Élection, nomination, mode de scrutin.',
        rapports: 'Responsabilité du gouvernement, dissolution, moyens d’action réciproques.', exemples: 'Pays et périodes.', limites: 'Risques de blocage ou de concentration du pouvoir.' } },

    /* ---- Santé ---- */
    imagerie: { name: 'Fiche radiologie', ico: 'scan', color: '#4b5f8a', dark: '#9fb2dc', head: 'Examen (ex. radiographie thoracique de face)', spec: 'sante',
      sub: 'Technique, incidence, sémiologie radiologique, image type', kw: 'radiologie radio radiographie tdm irm echographie',
      fields: [['technique', 'Technique'], ['incidence', 'Incidence / séquences'], ['semio', 'Sémiologie radiologique'], ['image', 'Image type'], ['pieges', 'Pièges']],
      ph: { technique: 'Modalité, préparation, injection éventuelle.', incidence: 'Position du patient, plans de coupe, séquences.',
        semio: 'Signes à rechercher et leur signification.', image: 'Aspect typique ; l’image peut être insérée juste sous la fiche.', pieges: 'Artefacts et faux positifs fréquents.' } },
    bilanbio: { name: 'Bilan biologique', ico: 'microscope', color: '#b2452f', dark: '#e8927f', head: 'Paramètre (ex. kaliémie)', spec: 'sante',
      sub: 'Valeurs normales, causes d’augmentation et de diminution', kw: 'bilan biologique biologie parametre valeurs normales labo',
      fields: [['normes', 'Valeurs normales'], ['hausse', 'Causes d’augmentation'], ['baisse', 'Causes de diminution'], ['interp', 'Interprétation']],
      ph: { normes: 'Avec l’unité ; elles varient selon le laboratoire.', hausse: 'Classées par mécanisme ou par fréquence.',
        baisse: 'Classées par mécanisme ou par fréquence.', interp: 'Examens à associer, pièges de prélèvement.' } },
    interaction: { name: 'Interaction médicamenteuse', ico: 'zap', color: '#b5482a', dark: '#eb967b', head: 'Molécule A + molécule B', spec: 'pharmacie',
      sub: 'Mécanisme, niveau, conséquence, conduite à tenir', kw: 'interaction medicamenteuse pharmacocinetique pharmacodynamique association',
      fields: [['meca', 'Mécanisme'], ['niveau', 'Niveau'], ['consequence', 'Conséquence clinique'], ['cat', 'Conduite à tenir']],
      ph: { meca: 'Pharmacocinétique (absorption, métabolisme, élimination) ou pharmacodynamique.', niveau: 'Contre-indication, association déconseillée, précaution d’emploi ou à prendre en compte.',
        consequence: 'Ce qui peut arriver au patient.', cat: 'Surveillance, adaptation de dose, alternative.' } },
    conseil: { name: 'Conseil à l’officine', ico: 'message-circle', color: '#2e8b6a', dark: '#6fcca6', head: 'Demande du patient', spec: 'pharmacie',
      sub: 'Questions à poser, limites du conseil, produits, conseils associés', kw: 'conseil officine comptoir patient automedication',
      fields: [['questions', 'Questions à poser'], ['limites', 'Limites du conseil'], ['produits', 'Produits proposés'], ['conseils', 'Conseils associés']],
      ph: { questions: 'Qui, quels symptômes, depuis quand, traitements en cours.', limites: 'Les signes qui imposent d’orienter vers un médecin.',
        produits: 'Molécule, forme, posologie, durée.', conseils: 'Mesures hygiéno-diététiques et suivi.' } },
    plante: { name: 'Plante / phytothérapie', ico: 'leaf', color: '#4f7a2a', dark: '#9cc96e', head: 'Nom français (nom latin)', spec: 'pharmacie',
      sub: 'Partie utilisée, principes actifs, usages, précautions', kw: 'plante phytotherapie botanique principe actif',
      fields: [['partie', 'Partie utilisée'], ['principes', 'Principes actifs'], ['usages', 'Usages'], ['precautions', 'Précautions et interactions']],
      ph: { partie: 'Feuille, racine, fleur, écorce…', principes: 'Familles chimiques et molécules principales.',
        usages: 'Usages traditionnels et usages reconnus.', precautions: 'Contre-indications, interactions, populations à risque.' } },
    pathobd: { name: 'Pathologie bucco-dentaire', ico: 'activity', color: '#3d5a80', dark: '#91aed6', head: 'Pathologie (ex. parodontite)', spec: 'odontologie',
      sub: 'Étiologie, examen clinique, examens complémentaires, traitement', kw: 'pathologie bucco dentaire carie parodontite muqueuse',
      fields: [['etio', 'Étiologie'], ['clinique', 'Examen clinique'], ['examens', 'Examens complémentaires'], ['ttt', 'Traitement'], ['prev', 'Prévention']],
      ph: { etio: 'Facteurs de risque et mécanisme.', clinique: 'Signes à l’inspection, au sondage, à la percussion.',
        examens: 'Radiographies, tests de vitalité…', ttt: 'Étapes du traitement, du plus simple au plus invasif.', prev: 'Hygiène, fluor, suivi.' } },
    materiau: { name: 'Matériau dentaire', ico: 'package', color: '#6b6f7a', dark: '#b5bac6', head: 'Matériau (ex. composite)', spec: 'odontologie',
      sub: 'Composition, propriétés, indications, mise en œuvre', kw: 'materiau dentaire ciment amalgame ceramique resine',
      fields: [['compo', 'Composition'], ['proprietes', 'Propriétés'], ['indications', 'Indications'], ['miseoeuvre', 'Mise en œuvre'], ['limites', 'Limites']],
      ph: { compo: 'Matrice, charges, adjuvants.', proprietes: 'Mécaniques, esthétiques, biologiques.',
        indications: 'Situations cliniques où il est choisi.', miseoeuvre: 'Étapes, temps de prise, précautions.', limites: 'Contre-indications et inconvénients.' } },
    accouchement: { name: 'Accouchement', ico: 'clock', color: '#a8556f', dark: '#e19bb2', head: 'Situation (ex. primipare, 39 SA)', spec: 'maieutique',
      sub: 'Phases du travail, partogramme, délivrance, surveillance', kw: 'accouchement travail partogramme delivrance naissance',
      fields: [['travail', 'Phases du travail'], ['partogramme', 'Partogramme'], ['expulsion', 'Expulsion'], ['delivrance', 'Délivrance'], ['surveillance', 'Surveillance']],
      ph: { travail: 'Phase de latence, phase active : durées et critères.', partogramme: 'Dilatation, présentation, rythme cardiaque fœtal.',
        expulsion: 'Durée, efforts expulsifs, gestes éventuels.', delivrance: 'Type, examen du placenta, saignement.', surveillance: 'Mère et nouveau-né dans les deux heures qui suivent.' } },
    postpartum: { name: 'Post-partum', ico: 'heart', color: '#8a5a9e', dark: '#c9a2db', head: 'Situation (ex. J2, voie basse)', spec: 'maieutique',
      sub: 'Surveillance de la mère et du nouveau-né, allaitement, sortie', kw: 'post partum suites de couches allaitement nouveau ne',
      fields: [['mere', 'Surveillance de la mère'], ['nne', 'Surveillance du nouveau-né'], ['allaitement', 'Allaitement'], ['sortie', 'Sortie et suivi']],
      ph: { mere: 'Constantes, involution utérine, lochies, périnée, humeur.', nne: 'Alimentation, poids, ictère, dépistages.',
        allaitement: 'Mise au sein, difficultés, conseils.', sortie: 'Critères de sortie, rendez-vous, contraception.' } },
    techrea: { name: 'Technique de rééducation', ico: 'activity', color: '#c4622f', dark: '#f0a47c', head: 'Technique', spec: 'kine',
      sub: 'Objectif, position, déroulé, progression, contre-indications', kw: 'technique reeducation kine exercice',
      fields: [['objectif', 'Objectif'], ['position', 'Position du patient'], ['deroule', 'Déroulé'], ['progression', 'Progression'], ['ci', 'Contre-indications']],
      ph: { objectif: 'Ce que la technique doit améliorer.', position: 'Installation du patient et du thérapeute.',
        deroule: 'Prises, consignes, durée, répétitions.', progression: 'Comment augmenter la difficulté.', ci: 'Situations où elle est interdite ou à adapter.' } },
    testclin: { name: 'Test clinique', ico: 'target', color: '#2f7d9a', dark: '#80c3dc', head: 'Test (ex. Lachman)', spec: 'kine',
      sub: 'Ce qu’il recherche, réalisation, résultat positif, valeur diagnostique', kw: 'test clinique orthopedique lachman jobe sensibilite specificite',
      fields: [['but', 'Ce qu’il recherche'], ['realisation', 'Réalisation'], ['positif', 'Test positif si…'], ['valeur', 'Sensibilité / spécificité']],
      ph: { but: 'La structure ou la lésion testée.', realisation: 'Position, prises, mouvement imposé.',
        positif: 'Le signe attendu.', valeur: 'Avec la source de l’étude.' } },

    /* ---- Histoire-géographie ---- */
    personnage: { name: 'Personnage historique', ico: 'user', color: '#7a6852', dark: '#c4b195', head: 'Nom (dates)', spec: 'histgeo',
      sub: 'Contexte, rôle, actions clés, portée, citation', kw: 'personnage historique biographie histoire',
      fields: [['contexte', 'Contexte'], ['role', 'Rôle'], ['actions', 'Actions clés'], ['portee', 'Portée'], ['citation', 'Citation']],
      ph: { contexte: 'L’époque et la situation dans lesquelles il agit.', role: 'Fonctions occupées.', actions: 'Décisions et événements marquants, datés.',
        portee: 'Ce qui en reste ; débats des historiens.', citation: 'Une phrase courte, avec sa source.' } },
    evenement: { name: 'Événement', ico: 'calendar', color: '#a0522d', dark: '#e0997a', head: 'Événement (date)', spec: 'histgeo',
      sub: 'Date, lieu, causes, déroulement, acteurs, conséquences', kw: 'evenement histoire date causes consequences',
      fields: [['lieu', 'Date et lieu'], ['causes', 'Causes'], ['deroulement', 'Déroulement'], ['acteurs', 'Acteurs'], ['consequences', 'Conséquences']],
      ph: { lieu: 'Date précise et lieu.', causes: 'Causes profondes et élément déclencheur.', deroulement: 'Les étapes, dans l’ordre.',
        acteurs: 'Personnes, groupes, États.', consequences: 'À court terme et à long terme.' } },
    analysedoc: { name: 'Analyse de document', ico: 'file-text', color: '#55607a', dark: '#a5b0c9', head: 'Titre du document', spec: 'histgeo',
      sub: 'Nature, auteur, date, contexte, idées, portée, limites', kw: 'analyse document commentaire source methode histoire',
      fields: [['nature', 'Nature'], ['auteur', 'Auteur'], ['date', 'Date'], ['contexte', 'Contexte'], ['idees', 'Idées principales'], ['portee', 'Portée'], ['limites', 'Limites']],
      ph: { nature: 'Texte, carte, affiche, photographie, discours…', auteur: 'Qui il est, d’où il parle.', date: 'Date de production, à distinguer de la date des faits.',
        contexte: 'La situation historique au moment du document.', idees: 'Ce que dit le document, idée par idée.', portee: 'Ce qu’il apprend à l’historien.', limites: 'Point de vue, oublis, intention.' } },
    etudegeo: { name: 'Étude de cas (géographie)', ico: 'map', color: '#2f7a5a', dark: '#78c4a2', head: 'Territoire étudié', spec: 'histgeo',
      sub: 'Localisation, enjeux, acteurs, aménagements, mise en perspective', kw: 'etude de cas geographie territoire amenagement',
      fields: [['localisation', 'Localisation'], ['enjeux', 'Enjeux'], ['acteurs', 'Acteurs'], ['amenagements', 'Aménagements'], ['perspective', 'Mise en perspective']],
      ph: { localisation: 'Situer à plusieurs échelles.', enjeux: 'Économiques, sociaux, environnementaux.', acteurs: 'Publics, privés, associatifs ; leurs intérêts.',
        amenagements: 'Ce qui a été fait, ce qui est prévu.', perspective: 'Comparer avec d’autres territoires et revenir à la notion du cours.' } },

    /* ---- Lettres & philosophie ---- */
    oeuvre: { name: 'Œuvre', ico: 'book', color: '#a8556f', dark: '#e09ab3', head: 'Titre (auteur, date)', spec: 'lettres',
      sub: 'Genre, mouvement, résumé, thèmes, personnages, citations', kw: 'oeuvre livre roman lecture litterature',
      fields: [['genre', 'Genre et mouvement'], ['resume', 'Résumé'], ['themes', 'Thèmes'], ['personnages', 'Personnages'], ['citations', 'Citations']],
      ph: { genre: 'Roman, théâtre, poésie… ; mouvement littéraire.', resume: 'L’intrigue en quelques lignes.', themes: 'Les grands thèmes, avec un passage pour chacun.',
        personnages: 'Les principaux, et ce qu’ils représentent.', citations: 'Courtes, avec la page ou l’acte et la scène.' } },
    lauteur: { name: 'Auteur littéraire', ico: 'feather', color: '#8c4a7a', dark: '#d39cc4', head: 'Nom (dates)', spec: 'lettres',
      sub: 'Vie, œuvres, mouvement, idées clés', kw: 'auteur ecrivain biographie litterature',
      fields: [['vie', 'Vie'], ['oeuvres', 'Œuvres'], ['mouvement', 'Mouvement'], ['idees', 'Idées clés']],
      ph: { vie: 'Les éléments qui éclairent l’œuvre.', oeuvres: 'Titres et dates.', mouvement: 'Courant, influences, héritiers.', idees: 'Ce qu’il défend ou explore.' } },
    figure: { name: 'Figure de style', ico: 'sparkles', color: '#c0603a', dark: '#ec9f80', head: 'Nom de la figure', spec: 'lettres',
      sub: 'Définition, exemple, effet produit', kw: 'figure de style rhetorique metaphore procede',
      fields: [['def', 'Définition'], ['exemple', 'Exemple'], ['effet', 'Effet produit'], ['proches', 'À ne pas confondre avec']],
      ph: { def: 'En une phrase.', exemple: 'Une citation, avec son auteur.', effet: 'Ce que la figure produit sur le lecteur.', proches: 'Les figures voisines et la différence.' } },
    comtexte: { name: 'Commentaire de texte', ico: 'pen-line', color: '#5a5fa8', dark: '#a8acea', head: 'Texte (auteur, œuvre, date)', spec: 'lettres',
      sub: 'Situation, problématique, axes, procédés', kw: 'commentaire de texte litteraire explication methode',
      fields: [['situation', 'Situation du passage'], ['problematique', 'Problématique'], ['axe1', 'Premier axe'], ['axe2', 'Deuxième axe'], ['procedes', 'Procédés relevés'], ['conclusion', 'Conclusion']],
      ph: { situation: 'Où se place l’extrait dans l’œuvre.', problematique: 'La question qui guide la lecture.', axe1: 'Idée directrice et sous-parties.',
        axe2: 'Idée directrice et sous-parties.', procedes: 'Procédé, citation, effet produit.', conclusion: 'Bilan et ouverture.' } },
    dissphilo: { name: 'Dissertation philosophique', ico: 'brain', color: '#4a6a8a', dark: '#99b8d6', head: 'Sujet', spec: 'lettres',
      sub: 'Analyse des termes, problématique, thèse, antithèse, dépassement', kw: 'dissertation philosophie philo sujet problematique',
      fields: [['termes', 'Analyse des termes'], ['problematique', 'Problématique'], ['these', 'Thèse'], ['antithese', 'Antithèse'], ['depassement', 'Dépassement'], ['references', 'Références']],
      ph: { termes: 'Chaque mot du sujet et ses sens possibles.', problematique: 'La tension que le sujet fait apparaître.', these: 'Première réponse, argumentée.',
        antithese: 'Ce qui la limite ou la contredit.', depassement: 'Une réponse plus juste, qui tient compte des deux.', references: 'Auteurs et œuvres mobilisés.' } },
    notionphilo: { name: 'Notion philosophique', ico: 'lightbulb', color: '#7a5a3a', dark: '#c9a684', head: 'Notion (ex. la liberté)', spec: 'lettres',
      sub: 'Définition, distinctions, auteurs, exemples', kw: 'notion philosophique philosophie concept programme',
      fields: [['def', 'Définition'], ['distinctions', 'Distinctions conceptuelles'], ['auteurs', 'Auteurs'], ['exemples', 'Exemples']],
      ph: { def: 'Une définition de travail.', distinctions: 'Ex. persuader et convaincre, en fait et en droit.', auteurs: 'Thèses principales et œuvres.', exemples: 'Des cas concrets pour illustrer.' } },

    /* ---- Langues ---- */
    grammaire: { name: 'Point de grammaire', ico: 'languages', color: '#4a7856', dark: '#8fc49b', head: 'Point étudié (langue)', spec: 'langues',
      sub: 'Règle, formation, exemples, exceptions', kw: 'grammaire regle langue anglais espagnol allemand',
      fields: [['regle', 'Règle'], ['formation', 'Formation'], ['exemples', 'Exemples'], ['exceptions', 'Exceptions']],
      ph: { regle: 'Quand on l’emploie.', formation: 'Comment on la construit.', exemples: 'Avec leur traduction.', exceptions: 'Cas particuliers et pièges.' } },

    /* ---- Sciences ---- */
    protocole: { name: 'Protocole expérimental', ico: 'flask', color: '#3d5a80', dark: '#90acd4', head: 'Titre de l’expérience', spec: 'sciences',
      sub: 'Objectif, hypothèse, matériel, étapes, résultats', kw: 'protocole experimental experience tp hypothese',
      fields: [['objectif', 'Objectif'], ['hypothese', 'Hypothèse'], ['materiel', 'Matériel'], ['etapes', 'Étapes'], ['resultats', 'Résultats attendus'], ['securite', 'Sécurité']],
      ph: { objectif: 'Ce que l’on cherche à montrer ou à mesurer.', hypothese: 'Ce que l’on s’attend à observer, et pourquoi.', materiel: 'Liste, avec quantités et précisions.',
        etapes: 'Numérotées, une action par étape.', resultats: 'Ce qui validera ou invalidera l’hypothèse.', securite: 'Pictogrammes, protections, déchets.' } },
    comptetp: { name: 'Compte rendu de TP', ico: 'microscope', color: '#2f7d8a', dark: '#7cc6d2', head: 'TP (titre, date)', spec: 'sciences',
      sub: 'Objectif, protocole, mesures, calculs et incertitudes, conclusion', kw: 'compte rendu tp travaux pratiques mesures incertitude',
      fields: [['objectif', 'Objectif'], ['protocole', 'Protocole suivi'], ['mesures', 'Mesures'], ['calculs', 'Calculs et incertitudes'], ['analyse', 'Analyse'], ['conclusion', 'Conclusion']],
      ph: { objectif: 'En une phrase.', protocole: 'Ce qui a réellement été fait.', mesures: 'Tableau de valeurs, avec les unités.',
        calculs: 'Formules, résultats, incertitude et écriture du résultat.', analyse: 'Comparaison avec la valeur attendue, sources d’erreur.', conclusion: 'Réponse à l’objectif.' } },

    /* ---- Informatique ---- */
    algo: { name: 'Algorithme', ico: 'list', color: '#5b6b8c', dark: '#a6b3d1', head: 'Nom de l’algorithme', spec: 'info',
      sub: 'Principe, pseudo-code, complexité, exemple', kw: 'algorithme algo tri recherche pseudo code complexite',
      fields: [['principe', 'Principe'], ['pseudo', 'Pseudo-code'], ['complexite', 'Complexité'], ['exemple', 'Exemple'], ['cas', 'Cas limites']],
      ph: { principe: 'L’idée en deux ou trois phrases.', pseudo: 'Les étapes, avec l’indentation.', complexite: 'En temps et en mémoire : meilleur, moyen, pire cas.',
        exemple: 'Une exécution pas à pas sur une petite entrée.', cas: 'Entrée vide, doublons, très grandes valeurs…' } },
    structure: { name: 'Structure de données', ico: 'layers', color: '#3f7f6f', dark: '#86c7b6', head: 'Structure (ex. tas binaire)', spec: 'info',
      sub: 'Principe, opérations, complexités, cas d’usage', kw: 'structure de donnees liste pile file arbre graphe tas hachage',
      fields: [['principe', 'Principe'], ['operations', 'Opérations'], ['complexites', 'Complexités'], ['usages', 'Cas d’usage'], ['implementation', 'Implémentation']],
      ph: { principe: 'Organisation des données en mémoire.', operations: 'Insertion, suppression, recherche, parcours.', complexites: 'Pour chaque opération.',
        usages: 'Quand la choisir plutôt qu’une autre.', implementation: 'Dans le langage du cours.' } },

    /* ---- Commerce & marketing ---- */
    bmc: { name: 'Business model canvas', ico: 'layers', color: '#c55a1f', dark: '#f2a273', head: 'Entreprise ou projet', spec: 'commerce',
      sub: 'Les 9 blocs : partenaires, activités, ressources, proposition de valeur…', kw: 'business model canvas osterwalder',
      fields: [['partenaires', 'Partenaires clés'], ['activites', 'Activités clés'], ['ressources', 'Ressources clés'], ['proposition', 'Proposition de valeur'], ['relation', 'Relation client'], ['canaux', 'Canaux'], ['segments', 'Segments de clientèle'], ['couts', 'Structure de coûts'], ['revenus', 'Sources de revenus']],
      ph: { partenaires: 'Fournisseurs, alliances, sous-traitants.', activites: 'Ce que l’entreprise doit faire pour que le modèle fonctionne.', ressources: 'Humaines, matérielles, financières, intellectuelles.',
        proposition: 'Le problème résolu pour le client.', relation: 'Libre-service, accompagnement, communauté…', canaux: 'Comment le client est atteint et servi.',
        segments: 'Pour qui l’entreprise crée de la valeur.', couts: 'Principaux coûts fixes et variables.', revenus: 'Vente, abonnement, commission, licence…' } },
    porter: { name: '5 forces de Porter', ico: 'shield', color: '#a0463a', dark: '#e3907f', head: 'Secteur étudié', spec: 'commerce',
      sub: 'Concurrents, entrants, substituts, clients, fournisseurs', kw: 'porter cinq 5 forces concurrence secteur strategie',
      fields: [['concurrence', 'Rivalité entre concurrents'], ['entrants', 'Nouveaux entrants'], ['substituts', 'Produits de substitution'], ['clients', 'Pouvoir des clients'], ['fournisseurs', 'Pouvoir des fournisseurs'], ['synthese', 'Synthèse']],
      ph: { concurrence: 'Nombre et taille des concurrents, croissance du marché.', entrants: 'Barrières à l’entrée.', substituts: 'Ce qui répond au même besoin autrement.',
        clients: 'Concentration, coût de changement.', fournisseurs: 'Rareté, dépendance.', synthese: 'Intensité concurrentielle et attractivité du secteur.' } },
    plancom: { name: 'Plan de communication', ico: 'megaphone', color: '#3d6bb5', dark: '#8fb0e6', head: 'Campagne ou marque', spec: 'commerce',
      sub: 'Cible, objectifs, message, canaux, budget, calendrier, indicateurs', kw: 'plan de communication campagne media message cible',
      fields: [['cible', 'Cible'], ['objectifs', 'Objectifs'], ['message', 'Message'], ['canaux', 'Canaux et supports'], ['budget', 'Budget'], ['calendrier', 'Calendrier'], ['indicateurs', 'Indicateurs']],
      ph: { cible: 'Cœur de cible et cible secondaire.', objectifs: 'Faire connaître, faire aimer, faire agir : chiffrés et datés.', message: 'La promesse, la preuve, le ton.',
        canaux: 'Médias, hors-médias, réseaux sociaux.', budget: 'Par canal.', calendrier: 'Temps forts de la campagne.', indicateurs: 'Ce qui mesurera le succès (KPI).' } },

    /* ---- STAPS ---- */
    blessure: { name: 'Blessure du sportif', ico: 'thermometer', color: '#c04343', dark: '#ea8a8a', head: 'Blessure (ex. entorse de cheville)', spec: 'staps',
      sub: 'Mécanisme, signes, prise en charge, prévention, retour au sport', kw: 'blessure sportif traumatologie entorse prevention',
      fields: [['mecanisme', 'Mécanisme'], ['signes', 'Signes'], ['priseencharge', 'Prise en charge'], ['prevention', 'Prévention'], ['retour', 'Retour au sport']],
      ph: { mecanisme: 'Geste ou situation en cause.', signes: 'Ce que l’on observe, ce que ressent le sportif.', priseencharge: 'Premiers gestes, orientation, rééducation.',
        prevention: 'Échauffement, renforcement, matériel.', retour: 'Critères et étapes de reprise.' } },
    sitapp: { name: 'Situation d’apprentissage', ico: 'target', color: '#1f9d8a', dark: '#64d0bf', head: 'Situation (APSA, niveau)', spec: 'staps',
      sub: 'But, dispositif, consignes, variables didactiques, critères de réussite', kw: 'situation apprentissage eps didactique consignes variables',
      fields: [['but', 'But'], ['dispositif', 'Dispositif'], ['consignes', 'Consignes'], ['variables', 'Variables didactiques'], ['criteres', 'Critères de réussite']],
      ph: { but: 'Ce que l’élève doit réussir.', dispositif: 'Terrain, matériel, groupes ; un schéma peut suivre la fiche.', consignes: 'Courtes, dans l’ordre.',
        variables: 'Ce que l’on modifie pour simplifier ou complexifier.', criteres: 'Observables et mesurables.' } },

    /* ---- Agriculture & agronomie ---- */
    culture: { name: 'Fiche culture', ico: 'wheat', color: '#5f7f2a', dark: '#a9c873', head: 'Culture (espèce, variété)', spec: 'agriculture',
      sub: 'Itinéraire technique : rotation, semis, fertilisation, protection, récolte', kw: 'culture itineraire technique ble mais colza semis recolte agronomie',
      fields: [['rotation', 'Place dans la rotation'], ['sol', 'Préparation du sol'], ['semis', 'Semis'], ['ferti', 'Fertilisation'], ['desherbage', 'Désherbage'], ['protection', 'Protection des cultures'], ['recolte', 'Récolte'], ['rendement', 'Rendement visé']],
      ph: { rotation: 'Précédent, culture suivante, délai de retour sur la parcelle.', sol: 'Labour, techniques culturales simplifiées ou semis direct ; faux semis.',
        semis: 'Date, densité (grains/m² ou kg/ha), écartement, profondeur.', ferti: 'Doses N, P, K, fractionnement et stades d’apport (BBCH).',
        desherbage: 'Mécanique, chimique ou combiné ; adventices visées.', protection: 'Bioagresseurs à surveiller, seuils de nuisibilité, moyens de lutte.',
        recolte: 'Stade, date, humidité, stockage.', rendement: 'En q/ha ou t MS/ha, avec les références locales.' } },
    bioagresseur: { name: 'Bioagresseur', ico: 'bug', color: '#a14d2a', dark: '#e39572', head: 'Nom commun (nom latin)', spec: 'agriculture',
      sub: 'Ravageur ou maladie : symptômes, cycle, seuil de nuisibilité, lutte', kw: 'bioagresseur ravageur maladie champignon insecte puceron seuil nuisibilite',
      fields: [['type', 'Type'], ['cultures', 'Cultures touchées'], ['symptomes', 'Symptômes et dégâts'], ['cycle', 'Cycle biologique'], ['conditions', 'Conditions favorables'], ['seuil', 'Seuil de nuisibilité'], ['lutte', 'Lutte']],
      ph: { type: 'Ravageur, champignon, bactérie, virus.', cultures: 'Espèces et stades sensibles.', symptomes: 'Ce que l’on voit sur la plante, et les pertes possibles.',
        cycle: 'Conservation, contamination, multiplication.', conditions: 'Climat, précédent, variété, densité.',
        seuil: 'Seuil d’intervention et méthode d’observation (piégeage, comptage, bulletin de santé du végétal).', lutte: 'Prophylaxie, lutte biologique et biocontrôle, lutte chimique en dernier recours.' } },
    adventice: { name: 'Adventice', ico: 'flower', color: '#6f7a1c', dark: '#c6d06a', head: 'Nom commun (nom latin)', spec: 'agriculture',
      sub: 'Famille, reconnaissance, levée, nuisibilité, lutte', kw: 'adventice mauvaise herbe flore desherbage',
      fields: [['famille', 'Famille'], ['reconnaissance', 'Reconnaissance'], ['levee', 'Période de levée'], ['nuisibilite', 'Nuisibilité'], ['lutte', 'Moyens de lutte']],
      ph: { famille: 'Famille botanique ; monocotylédone ou dicotylédone ; annuelle ou vivace.', reconnaissance: 'Cotylédons, premières feuilles, critères distinctifs.',
        levee: 'Saison et profondeur de germination.', nuisibilite: 'Concurrence, cultures concernées, production de graines.', lutte: 'Rotation, faux semis, désherbage mécanique, herbicides.' } },
    sol: { name: 'Fiche sol', ico: 'mountain', color: '#7a5634', dark: '#c9a07a', head: 'Parcelle ou type de sol', spec: 'agriculture',
      sub: 'Texture, structure, pH, matière organique, CEC, réserve utile', kw: 'sol pedologie texture argile limon sable cec reserve utile ph',
      fields: [['texture', 'Texture'], ['structure', 'Structure'], ['phsol', 'pH et calcaire'], ['mo', 'Matière organique'], ['cec', 'CEC'], ['ru', 'Réserve utile'], ['profil', 'Profil et horizons'], ['conseils', 'Conséquences agronomiques']],
      ph: { texture: 'Pourcentages d’argile, de limon et de sable ; classe du triangle des textures.', structure: 'Grumeleuse, compacte, battante…',
        phsol: 'pH eau, calcaire total et actif.', mo: 'Taux de matière organique, rapport C/N.', cec: 'Capacité d’échange cationique (cmol+/kg) et saturation.',
        ru: 'En mm, selon la profondeur exploitable par les racines.', profil: 'Horizons observés à la fosse ou à la tarière.', conseils: 'Travail du sol, chaulage, irrigation, choix des cultures.' } },
    race: { name: 'Fiche race', ico: 'paw', color: '#8a5a3c', dark: '#d3a283', head: 'Race (espèce)', spec: 'agriculture',
      sub: 'Aptitude, origine, caractéristiques, performances', kw: 'race elevage bovin ovin caprin porcin lait viande',
      fields: [['aptitude', 'Espèce et aptitude'], ['origine', 'Origine'], ['morpho', 'Caractéristiques'], ['perf', 'Performances'], ['atouts', 'Atouts et limites']],
      ph: { aptitude: 'Lait, viande ou mixte.', origine: 'Berceau de la race, effectifs.', morpho: 'Format, robe, rusticité.',
        perf: 'Production, croissance, qualités maternelles ; avec la source.', atouts: 'Systèmes d’élevage où elle est choisie.' } },
    elevage: { name: 'Conduite d’élevage', ico: 'calendar', color: '#3f6f8f', dark: '#8ab7d6', head: 'Atelier (ex. 60 vaches laitières)', spec: 'agriculture',
      sub: 'Reproduction, alimentation, logement, santé, calendrier', kw: 'conduite elevage troupeau reproduction alimentation ration ugb',
      fields: [['repro', 'Reproduction'], ['alim', 'Alimentation'], ['logement', 'Logement'], ['sante', 'Santé'], ['calendrier', 'Calendrier'], ['indicateurs', 'Indicateurs']],
      ph: { repro: 'Période de reproduction, insémination ou monte naturelle, âge au premier vêlage, intervalle vêlage-vêlage.', alim: 'Ration de base, concentrés, besoins (UF, PDI), pâturage.',
        logement: 'Bâtiment, aire paillée ou logettes, gestion des effluents.', sante: 'Prophylaxie, maladies fréquentes, suivi vétérinaire.',
        calendrier: 'Les grandes périodes de l’année.', indicateurs: 'Production par animal, taux de renouvellement, chargement (UGB/ha).' } },
    diagexpl: { name: 'Diagnostic d’exploitation', ico: 'home', color: '#4a5f3a', dark: '#9db48a', head: 'Exploitation (nom, commune)', spec: 'agriculture',
      sub: 'SAU, main-d’œuvre (UTH), productions, atouts et contraintes, projet', kw: 'diagnostic exploitation agricole sau uth ferme systeme',
      fields: [['identite', 'Identité et statut'], ['surfaces', 'Surfaces'], ['mo', 'Main-d’œuvre'], ['productions', 'Productions'], ['materiel', 'Bâtiments et matériel'], ['resultats', 'Résultats économiques'], ['atouts', 'Atouts et contraintes'], ['projet', 'Projet']],
      ph: { identite: 'Forme juridique, exploitants, historique.', surfaces: 'SAU, assolement, parcellaire, potentiel des sols.', mo: 'En UTH : familiale, salariée, entraide.',
        productions: 'Ateliers végétaux et animaux, circuits de commercialisation.', materiel: 'Bâtiments, matériel en propriété ou en CUMA.',
        resultats: 'Produit, marges brutes, EBE, revenu disponible.', atouts: 'Forces et faiblesses internes, opportunités et menaces externes.', projet: 'Ce que l’exploitant veut faire évoluer.' } },
    agroeco: { name: 'Pratique agroécologique', ico: 'leaf', color: '#2f7d4a', dark: '#79c897', head: 'Pratique (ex. couverts végétaux)', spec: 'agriculture',
      sub: 'Principe, intérêts, limites, mise en œuvre', kw: 'agroecologie couvert vegetal agroforesterie haie semis direct biodiversite',
      fields: [['principe', 'Principe'], ['interets', 'Intérêts'], ['limites', 'Limites'], ['miseoeuvre', 'Mise en œuvre'], ['exemple', 'Exemple observé']],
      ph: { principe: 'Ce que l’on fait et sur quel processus écologique on s’appuie.', interets: 'Agronomiques, environnementaux, économiques.',
        limites: 'Contraintes techniques, coût, temps de travail.', miseoeuvre: 'Espèces, dates, matériel, conditions de réussite.', exemple: 'Une exploitation ou une parcelle visitée.' } }
  };

  /* ---------------- encadrés (color, dark : thèmes clair et sombre) ---------------- */
  const CALLOUTS = {
    revirement: { name: 'Revirement de jurisprudence', ico: 'rotate-ccw', sub: 'Ancienne solution, nouvelle solution, date, juridiction', color: '#b0473a', dark: '#e38c80', spec: 'droit', kw: 'revirement jurisprudence cassation changement' },
    adage: { name: 'Adage latin', ico: 'feather', sub: 'Adage, traduction, sens, exemple', color: '#6b5a2e', dark: '#c9b47a', spec: 'droit', kw: 'adage latin maxime nemo auditur' },
    reforme: { name: 'Réforme législative', ico: 'landmark', sub: 'Texte, entrée en vigueur, ce qui change, droit transitoire', color: '#2f6f8f', dark: '#82bcd9', spec: 'droit', kw: 'reforme loi ordonnance entree en vigueur transitoire' },
    ecoauteur: { name: 'Économiste ou courant', ico: 'user', sub: 'Économiste, époque, école, idée clé, ouvrage', color: '#2f7d68', dark: '#6cc2aa', spec: 'economie', kw: 'auteur courant pensee economiste ecole keynes classique' },
    mecanisme: { name: 'Mécanisme économique', ico: 'trending-up', sub: 'Chaîne de causes et d’effets : une étape par ligne', color: '#8a5a14', dark: '#d8a35a', spec: 'economie', kw: 'mecanisme economique cause effet enchainement' },
    theoreme: { name: 'Théorème', ico: 'sigma', color: '#3949ab', dark: '#9aa5f0', spec: 'maths', kw: 'theoreme maths enonce' },
    propriete: { name: 'Propriété', ico: 'check-circle', color: '#1f7a8c', dark: '#72c4d4', spec: 'maths', kw: 'propriete maths' },
    demo: { name: 'Démonstration', ico: 'pen-line', color: '#5f6b7a', dark: '#a9b4c2', spec: 'maths', kw: 'demonstration preuve maths cqfd' },
    corollaire: { name: 'Corollaire', ico: 'link', color: '#6a4ca0', dark: '#b49ce0', spec: 'maths', kw: 'corollaire consequence maths' },
    lemme: { name: 'Lemme', ico: 'puzzle', color: '#8a6d1f', dark: '#d4b867', spec: 'maths', kw: 'lemme maths' },
    concept: { name: 'Concept politique', ico: 'key', sub: 'Définition, auteur de référence, usages, critiques', color: '#2d7a7a', dark: '#7cc8c8', spec: 'sciencepo', kw: 'concept notion science politique' },
    nepas: { name: 'Ne pas confondre', ico: 'equal', sub: 'Deux notions côte à côte', color: '#a63d6b', dark: '#e08fb3', spec: 'sante', kw: 'ne pas confondre difference comparaison piege' },
    notion: { name: 'Notion clé', ico: 'bookmark', sub: 'Mot, définition, exemple', color: '#6d5a9c', dark: '#b2a2dd', spec: 'histgeo', kw: 'notion cle definition vocabulaire histoire geographie' },
    datecle: { name: 'Date à retenir', ico: 'calendar', sub: 'Date et événement, en une ligne', color: '#b0642a', dark: '#e5a573', spec: 'histgeo', kw: 'date retenir chronologie histoire' },
    citation: { name: 'Citation à apprendre', ico: 'quote', sub: 'Citation, auteur, œuvre, ce qu’elle illustre', color: '#8a6d3b', dark: '#d6b884', spec: 'lettres', kw: 'citation apprendre auteur oeuvre' },
    fauxami: { name: 'Faux ami', ico: 'languages', sub: 'Mot, sens réel, piège', color: '#c0503a', dark: '#ef9682', spec: 'langues', kw: 'faux ami piege traduction vocabulaire' },
    loi: { name: 'Loi / principe', ico: 'atom', sub: 'Énoncé, formule, conditions de validité, unités', color: '#5b4ea8', dark: '#a9a0e8', spec: 'sciences', kw: 'loi principe physique chimie formule' },
    code: { name: 'Code', ico: 'function', sub: 'Police à chasse fixe, indentation conservée', color: '#3a4a5c', dark: '#9fb1c6', spec: 'info', kw: 'code programme source python java c javascript' },
    reglementation: { name: 'Réglementation', ico: 'scroll', sub: 'Texte, ce qu’il impose, contrôles — à vérifier sur le site officiel', color: '#5c5f9e', dark: '#a6a9e3', spec: 'agriculture', kw: 'reglementation pac bcae znt directive nitrates conditionnalite' },
    obsterrain: { name: 'Observation terrain', ico: 'search', sub: 'Date, parcelle, observation, décision', color: '#3f7f3a', dark: '#8bc985', spec: 'agriculture', kw: 'observation terrain parcelle tour de plaine sortie' }
  };

  /* ---------------- modèles de tableau : en-têtes, lignes pré-remplies (body), lignes vides (rows) ---------------- */
  const TABLES = {
    journal: { name: 'Écriture comptable', ico: 'book', spec: 'gestion', sub: 'Journal : date, comptes, libellé, débit, crédit', kw: 'ecriture comptable journal debit credit pcg comptabilite',
      head: ['Date', 'Compte débité', 'Compte crédité', 'Libellé', 'Débit', 'Crédit'], body: [], rows: 3, foot: ['', '', '', 'Totaux', '', ''] },
    comptet: { name: 'Compte en T', ico: 'scale', spec: 'gestion', sub: 'Débit à gauche, crédit à droite, solde', kw: 'compte en t debit credit solde comptabilite',
      head: ['Débit', 'Crédit'], body: [], rows: 4, foot: ['Total débit :', 'Total crédit :'] },
    bilan: { name: 'Bilan simplifié', ico: 'scale', spec: 'gestion', sub: 'Actif et passif : les deux totaux doivent être égaux', kw: 'bilan actif passif comptable capitaux propres',
      head: ['Actif', 'Montant', 'Passif', 'Montant'], body: [['Actif immobilisé', '', 'Capitaux propres', ''], ['Stocks', '', 'Provisions', ''], ['Créances', '', 'Dettes financières', ''], ['Trésorerie', '', 'Dettes d’exploitation', ''], ['Total actif', '', 'Total passif', '']], rows: 0 },
    resultat: { name: 'Compte de résultat', ico: 'receipt', spec: 'gestion', sub: 'Charges et produits par nature, résultat de l’exercice', kw: 'compte de resultat charges produits benefice perte',
      head: ['Charges', 'Montant', 'Produits', 'Montant'], body: [['Charges d’exploitation', '', 'Produits d’exploitation', ''], ['Charges financières', '', 'Produits financiers', ''], ['Charges exceptionnelles', '', 'Produits exceptionnels', ''], ['Impôt sur les bénéfices', '', '', ''], ['Résultat : bénéfice', '', 'Résultat : perte', ''], ['Total', '', 'Total', '']], rows: 0 },
    vocab: { name: 'Liste de vocabulaire', ico: 'languages', spec: 'langues', sub: 'Mot, traduction, genre ou nature, exemple', kw: 'vocabulaire liste mots traduction lexique',
      head: ['Mot', 'Traduction', 'Genre / nature', 'Exemple'], body: [], rows: 5 },
    conjug: { name: 'Conjugaison', ico: 'list', spec: 'langues', sub: 'Une ligne par personne, une colonne par temps', kw: 'conjugaison verbe temps personnes',
      head: ['Personne', 'Présent', 'Passé', 'Futur'], body: [['1re pers. sing.', '', '', ''], ['2e pers. sing.', '', '', ''], ['3e pers. sing.', '', '', ''], ['1re pers. plur.', '', '', ''], ['2e pers. plur.', '', '', ''], ['3e pers. plur.', '', '', '']], rows: 0 }
  };
  /* lignes du tableau (HTML échappé) : en-tête, lignes pré-remplies, lignes vides, ligne de pied */
  function tableRows(k) {
    const t = own(TABLES, k) ? TABLES[k] : null; if (!t) return null;
    const C = t.head.length;
    const fit = r => Array.from({ length: C }, (_, i) => escH(r[i] || ''));
    return [fit(t.head), ...(t.body || []).map(fit), ...Array.from({ length: t.rows || 0 }, () => Array(C).fill('')), ...(t.foot ? [fit(t.foot)] : [])];
  }

  /* ---------------- calculateurs ---------------- */
  const fin = v => typeof v === 'number' && isFinite(v);
  /* nombre → texte français (espace des milliers, virgule) ; non fini → NaN (affiché « — ») */
  const fr = (v, d = 2) => (fin(v) ? (Math.abs(v) < 5e-13 ? 0 : v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : NaN);
  const pct = (v, d = 1) => fr(100 * v, d);
  /* allure (min/km) pour une vitesse en km/h */
  const pace = kmh => { if (!fin(kmh) || kmh <= 0) return NaN; let s = Math.round(3600 / kmh); const m = Math.floor(s / 60); s -= m * 60; return `${m} min ${String(s).padStart(2, '0')} s`; };
  const CALCS = {
    elast: { name: 'Élasticité', sub: 'Élasticité = variation relative de la quantité / variation relative du prix ou du revenu', spec: 'economie', color: '#2f7d68', kw: 'elasticite prix revenu croisee demande',
      inputs: [{ k: 'type', l: 'Élasticité', sel: [['prix', 'Prix'], ['revenu', 'Revenu'], ['croisee', 'Croisée (prix d’un autre bien)']], d: 'prix' },
        { k: 'q1', l: 'Quantité demandée avant', u: '', d: 100 }, { k: 'q2', l: 'Quantité demandée après', u: '', d: 90 },
        { k: 'x1', l: 'Prix ou revenu avant', u: '', d: 10 }, { k: 'x2', l: 'Prix ou revenu après', u: '', d: 12 }],
      out: v => {
        const dq = (v.q2 - v.q1) / v.q1, dx = (v.x2 - v.x1) / v.x1, e = dq / dx;
        let note = '';
        if (fin(e)) {
          const a = Math.abs(e);
          if (v.type === 'revenu') note = e < 0 ? 'Bien inférieur : la demande baisse quand le revenu augmente' : e < 1 ? 'Bien normal (de nécessité) : 0 < e < 1' : e === 1 ? 'Élasticité unitaire' : 'Bien supérieur (de luxe) : e > 1';
          else if (v.type === 'croisee') note = a < 0.05 ? 'Biens indépendants' : e > 0 ? 'Biens substituables (e > 0)' : 'Biens complémentaires (e < 0)';
          else note = a > 1 ? 'Demande élastique (|e| > 1)' : a < 1 ? 'Demande inélastique (|e| < 1)' : 'Élasticité unitaire (|e| = 1)';
        }
        return [{ l: 'Variation de la quantité', v: pct(dq), u: '%' }, { l: 'Variation du prix ou du revenu', v: pct(dx), u: '%' }, { l: 'Élasticité', v: fr(e, 2), u: '', note }];
      } },
    variation: { name: 'Taux de variation et indices', sub: 'Taux de variation, coefficient multiplicateur, indice base 100, taux annuel moyen', spec: 'economie', color: '#2f7d68', kw: 'taux de variation coefficient multiplicateur indice base 100 tcam evolution',
      inputs: [{ k: 'v0', l: 'Valeur de départ', u: '', d: 200 }, { k: 'v1', l: 'Valeur d’arrivée', u: '', d: 250 }, { k: 'n', l: 'Nombre de périodes', u: 'années', d: 5 }],
      out: v => {
        const cm = v.v1 / v.v0, t = cm - 1, tam = v.n > 0 ? cm ** (1 / v.n) - 1 : NaN;
        return [{ l: 'Taux de variation', v: pct(t, 2), u: '%' }, { l: 'Coefficient multiplicateur', v: fr(cm, 4), u: '' }, { l: 'Indice (base 100 au départ)', v: fr(100 * cm, 1), u: '' },
          { l: 'Taux de variation annuel moyen', v: pct(tam, 2), u: '%', note: v.n > 0 ? 'TVAM = CM^(1/n) − 1' : 'Nombre de périodes > 0' }];
      } },
    seuil: { name: 'Seuil de rentabilité', sub: 'Marge sur coût variable, seuil, point mort, marge de sécurité', spec: 'gestion', color: '#b3762a', kw: 'seuil rentabilite point mort marge cout variable charges fixes',
      inputs: [{ k: 'ca', l: 'Chiffre d’affaires', u: '€', d: 500000 }, { k: 'cv', l: 'Charges variables', u: '€', d: 300000 }, { k: 'cf', l: 'Charges fixes', u: '€', d: 120000 }, { k: 'j', l: 'Jours d’activité par an', u: 'jours', d: 360 }],
      out: v => {
        const mcv = v.ca - v.cv, t = mcv / v.ca, sr = t > 0 ? v.cf / t : NaN, pm = sr / v.ca * v.j, ms = v.ca - sr;
        return [{ l: 'Marge sur coût variable', v: fr(mcv), u: '€' }, { l: 'Taux de marge sur coût variable', v: pct(t, 2), u: '%' },
          { l: 'Seuil de rentabilité', v: fr(sr), u: '€', note: t > 0 ? 'SR = charges fixes / taux de MCV' : 'Marge sur coût variable nulle ou négative : pas de seuil' },
          { l: 'Point mort', v: fr(pm, 0), u: 'jours', note: fin(pm) && pm > v.j ? 'Seuil non atteint dans l’année' : '' },
          { l: 'Marge de sécurité', v: fr(ms), u: '€' }, { l: 'Indice de sécurité', v: pct(ms / v.ca, 1), u: '%' }, { l: 'Résultat', v: fr(mcv - v.cf), u: '€' }];
      } },
    interets: { name: 'Intérêts simples et composés', sub: 'Valeur acquise et valeur actuelle d’un capital', spec: 'finance', color: '#2e8b8b', kw: 'interets simples composes capitalisation actualisation valeur acquise actuelle',
      inputs: [{ k: 'c', l: 'Capital', u: '€', d: 1000 }, { k: 't', l: 'Taux annuel', u: '%', d: 5 }, { k: 'n', l: 'Durée', u: 'années', d: 3 }],
      out: v => {
        const t = v.t / 100, vs = v.c * (1 + t * v.n), vc = v.c * (1 + t) ** v.n;
        return [{ l: 'Intérêts simples', v: fr(vs - v.c), u: '€', note: 'I = C × t × n' }, { l: 'Valeur acquise (intérêts simples)', v: fr(vs), u: '€' },
          { l: 'Valeur acquise (intérêts composés)', v: fr(vc), u: '€', note: 'Cn = C × (1 + t)^n' }, { l: 'Intérêts composés', v: fr(vc - v.c), u: '€' },
          { l: 'Valeur actuelle du capital versé dans n années', v: fr(v.c / (1 + t) ** v.n), u: '€', note: 'C0 = C × (1 + t)^−n' }];
      } },
    commercial: { name: 'Calculateur commercial', sub: 'Marge, taux de marge, taux de marque, coefficient, prix TTC', spec: 'commerce', color: '#d4692a', kw: 'marge taux de marque coefficient multiplicateur prix ht ttc tva',
      inputs: [{ k: 'pa', l: 'Coût d’achat HT', u: '€', d: 50 }, { k: 'pv', l: 'Prix de vente HT', u: '€', d: 80 }, { k: 'tva', l: 'Taux de TVA', u: '%', d: 20 }],
      out: v => {
        const m = v.pv - v.pa, ttc = v.pv * (1 + v.tva / 100);
        return [{ l: 'Marge unitaire', v: fr(m), u: '€' }, { l: 'Taux de marge', v: pct(m / v.pa, 2), u: '%', note: 'Marge / coût d’achat HT' }, { l: 'Taux de marque', v: pct(m / v.pv, 2), u: '%', note: 'Marge / prix de vente HT' },
          { l: 'Prix de vente TTC', v: fr(ttc), u: '€' }, { l: 'Montant de la TVA', v: fr(ttc - v.pv), u: '€' }, { l: 'Coefficient multiplicateur', v: fr(ttc / v.pa, 4), u: '', note: 'Prix de vente TTC / coût d’achat HT' }];
      } },
    karvonen: { name: 'Zones cardiaques et allures', sub: 'Méthode de Karvonen (fréquence cardiaque de réserve) et allures selon la VMA', spec: 'staps', color: '#1f9d8a', kw: 'karvonen frequence cardiaque fc max reserve zones vma allure',
      inputs: [{ k: 'age', l: 'Âge', u: 'ans', d: 20 }, { k: 'fcr', l: 'FC de repos', u: 'bpm', d: 60 }, { k: 'fcm', l: 'FC max mesurée (0 : estimée)', u: 'bpm', d: 0 }, { k: 'vma', l: 'VMA', u: 'km/h', d: 15 }],
      out: v => {
        const est = !(v.fcm > 0), fcm = est ? 220 - v.age : v.fcm, res = fcm - v.fcr;
        const z = (a, b) => `${Math.round(v.fcr + a * res)} à ${Math.round(v.fcr + b * res)}`;
        const ok = fin(res) && res > 0;
        return [{ l: 'FC max', v: fr(fcm, 0), u: 'bpm', note: est ? 'Estimation 220 − âge : une FC max mesurée est plus fiable' : 'Mesurée' },
          { l: 'FC de réserve', v: fr(res, 0), u: 'bpm' },
          { l: 'Endurance fondamentale (60–70 %)', v: ok ? z(0.6, 0.7) : NaN, u: 'bpm' }, { l: 'Allure active (70–80 %)', v: ok ? z(0.7, 0.8) : NaN, u: 'bpm' },
          { l: 'Seuil (80–90 %)', v: ok ? z(0.8, 0.9) : NaN, u: 'bpm' }, { l: 'Zone maximale (90–100 %)', v: ok ? z(0.9, 1) : NaN, u: 'bpm', note: 'FC cible = FC repos + % × FC de réserve' },
          { l: 'Allure à 100 % de VMA', v: pace(v.vma), u: '/km' }, { l: 'Allure à 85 % de VMA', v: pace(0.85 * v.vma), u: '/km', note: fin(v.vma) ? fr(0.85 * v.vma, 1) + ' km/h' : '' },
          { l: 'Allure à 70 % de VMA', v: pace(0.7 * v.vma), u: '/km', note: fin(v.vma) ? fr(0.7 * v.vma, 1) + ' km/h' : '' }];
      } },
    pulve: { name: 'Pulvérisation', sub: 'Bouillie, produit, nombre de cuves, débit de la rampe et des buses', spec: 'agriculture', color: '#3f7f3a', kw: 'pulverisation pulverisateur bouillie cuve buse debit dose traitement',
      inputs: [{ k: 's', l: 'Surface à traiter', u: 'ha', d: 12 }, { k: 'dose', l: 'Dose de produit', u: 'L ou kg/ha', d: 1.5 }, { k: 'vol', l: 'Volume de bouillie', u: 'L/ha', d: 150 },
        { k: 'cuve', l: 'Capacité de la cuve', u: 'L', d: 3000 }, { k: 'vit', l: 'Vitesse d’avancement', u: 'km/h', d: 8 }, { k: 'larg', l: 'Largeur de rampe', u: 'm', d: 24 }, { k: 'buses', l: 'Nombre de buses', u: '', d: 48 }],
      out: v => {
        const tot = v.s * v.vol, n = tot / v.cuve, q = v.vol * v.vit * v.larg / 600;
        return [{ l: 'Volume total de bouillie', v: fr(tot, 1), u: 'L' }, { l: 'Quantité totale de produit', v: fr(v.s * v.dose, 2), u: 'L ou kg' },
          { l: 'Nombre de cuves', v: fin(n) ? fr(Math.ceil(n - 1e-9), 0) : NaN, u: '', note: fin(n) ? `${fr(n, 2)} cuve(s) au calcul` : '' },
          { l: 'Produit pour une cuve pleine', v: fr(v.cuve / v.vol * v.dose, 2), u: 'L ou kg', note: `pour ${fr(v.cuve / v.vol, 2)} ha` },
          { l: 'Débit de la rampe', v: fr(q, 2), u: 'L/min', note: 'Q = volume/ha × vitesse × largeur / 600' },
          { l: 'Débit par buse', v: fr(q / v.buses, 3), u: 'L/min' }];
      },
      foot: 'Outil pédagogique : vérifiez l’étiquette du produit et la réglementation en vigueur.' },
    azote: { name: 'Bilan azoté simplifié', sub: 'Dose d’azote = besoins de la culture − fournitures du sol (méthode du bilan)', spec: 'agriculture', color: '#3f7f3a', kw: 'bilan azote azote fertilisation dose n reliquat mineralisation',
      inputs: [{ k: 'y', l: 'Objectif de rendement', u: 'q/ha', d: 80 }, { k: 'b', l: 'Besoin unitaire', u: 'kg N/q', d: 3 }, { k: 'rf', l: 'Reliquat laissé à la récolte', u: 'kg N/ha', d: 20 },
        { k: 'ri', l: 'Reliquat sortie d’hiver', u: 'kg N/ha', d: 40 }, { k: 'mh', l: 'Minéralisation de l’humus', u: 'kg N/ha', d: 40 }, { k: 'mr', l: 'Effet du précédent et des résidus', u: 'kg N/ha', d: 10 },
        { k: 'xa', l: 'Azote efficace des apports organiques', u: 'kg N/ha', d: 0 }, { k: 'ti', l: 'Teneur en azote de l’engrais', u: '%', d: 33.5 }],
      out: v => {
        const besoins = v.y * v.b + v.rf, fourn = v.ri + v.mh + v.mr + v.xa, x = Math.max(0, besoins - fourn);
        return [{ l: 'Besoins', v: fr(besoins, 0), u: 'kg N/ha', note: 'rendement × besoin unitaire + reliquat à la récolte' }, { l: 'Fournitures du sol et des apports', v: fr(fourn, 0), u: 'kg N/ha' },
          { l: 'Dose d’azote à apporter', v: fin(besoins - fourn) ? fr(x, 0) : NaN, u: 'kg N/ha', note: besoins - fourn < 0 ? 'Fournitures supérieures aux besoins : pas d’apport calculé' : '' },
          { l: 'Quantité d’engrais', v: v.ti > 0 ? fr(x / (v.ti / 100), 0) : NaN, u: 'kg/ha' }];
      },
      foot: 'Outil pédagogique : vérifiez avec la méthode et les références régionales en vigueur.' },
    margebrute: { name: 'Marge brute d’un atelier', sub: 'Produit brut − charges opérationnelles, par hectare ou par tête', spec: 'agriculture', color: '#3f7f3a', kw: 'marge brute atelier produit brut charges operationnelles gestion exploitation',
      inputs: [{ k: 'unite', l: 'Unité', sel: [['ha', 'Par hectare'], ['tete', 'Par tête']], d: 'ha' }, { k: 'n', l: 'Surface ou effectif', u: 'ha ou têtes', d: 10 },
        { k: 'rdt', l: 'Production par unité', u: 'q, L, kg…', d: 75 }, { k: 'prix', l: 'Prix de vente', u: '€ par q, L, kg…', d: 20 },
        { k: 'aides', l: 'Aides et autres produits par unité', u: '€', d: 0 }, { k: 'co', l: 'Charges opérationnelles par unité', u: '€', d: 650 }],
      out: v => {
        const u = v.unite === 'tete' ? '€/tête' : '€/ha';
        const pb = v.rdt * v.prix + v.aides, mb = pb - v.co;
        return [{ l: 'Produit brut', v: fr(pb), u }, { l: 'Marge brute', v: fr(mb), u, note: 'Semences, engrais, phytos, aliments, frais vétérinaires… : charges opérationnelles' },
          { l: 'Marge brute de l’atelier', v: fr(mb * v.n), u: '€' }, { l: 'Marge brute / produit brut', v: pct(mb / pb, 1), u: '%' }];
      } },
    bases: { name: 'Convertisseur de bases', sub: 'Depuis le binaire, l’octal ou le décimal (entiers positifs)', spec: 'info', color: '#5b6b8c', kw: 'base binaire octal decimal hexadecimal conversion',
      inputs: [{ k: 'b', l: 'Base du nombre saisi', sel: [['10', 'Décimal (10)'], ['2', 'Binaire (2)'], ['8', 'Octal (8)']], d: '10' }, { k: 'x', l: 'Nombre', u: '', d: 255 }],
      out: v => {
        const base = +v.b || 10, s = fin(v.x) && v.x >= 0 && Number.isInteger(v.x) ? String(v.x) : '';
        const okDigits = /^\d{1,15}$/.test(s) && [...s].every(c => +c < base);
        const n = okDigits ? parseInt(s, base) : NaN;
        const note = okDigits ? '' : `Saisissez un entier positif écrit en base ${base} (15 chiffres au plus)`;
        const grp = t => t.replace(/\B(?=(\d{4})+$)/g, ' ');
        return [{ l: 'Décimal', v: fin(n) ? String(n) : NaN, u: '', note }, { l: 'Binaire', v: fin(n) ? grp(n.toString(2)) : NaN, u: '' },
          { l: 'Octal', v: fin(n) ? n.toString(8) : NaN, u: '' }, { l: 'Hexadécimal', v: fin(n) ? n.toString(16).toUpperCase() : NaN, u: '' }];
      } }
  };

  /* ---------------- enregistrement immédiat (fiches et calculateurs : lus par sanitize, export, fiche.js) ---------------- */
  const MED = window.AlixoMed;
  if (MED) {
    for (const [k, f] of Object.entries(FICHES)) { if (own(MED.FICHES, k)) console.error('AlixoSpecBlocks : fiche déjà définie — ' + k); else MED.FICHES[k] = f; }
    for (const [k, c] of Object.entries(CALCS)) { if (own(MED.CALCS, k)) console.error('AlixoSpecBlocks : calculateur déjà défini — ' + k); else MED.CALCS[k] = c; }
  }

  /* ---------------- menu « / » ---------------- */
  const SECTIONS = [['agriculture', 'Agriculture'], ['economie', 'Économie'], ['gestion', 'Gestion & comptabilité'], ['finance', 'Finance'], ['maths', 'Maths'], ['sciencepo', 'Science politique'],
    ['histgeo', 'Histoire-géographie'], ['lettres', 'Lettres & philosophie'], ['langues', 'Langues'], ['sciences', 'Sciences'], ['info', 'Informatique']];
  const HEALTH = ['sante', 'medecine', 'pharmacie', 'odontologie', 'maieutique', 'kine'];
  const inGroup = (spec, group) => (group === 'sante' ? HEALTH.includes(spec) : spec === group);
  /* items d'une spécialité (pour « sante » : Santé et ses spécialités) — fiches, encadrés, modèles de tableau, calculateurs */
  function slashItems(group) {
    const out = [];
    for (const [k, c] of Object.entries(CALLOUTS)) if (inGroup(c.spec, group)) out.push({ id: 'c-' + k, icon: c.ico, name: 'Encadré ' + c.name, sub: c.sub, kw: 'encadre ' + c.kw, spec: c.spec });
    for (const [k, f] of Object.entries(FICHES)) if (inGroup(f.spec, group)) out.push({ id: 'f-' + k, icon: f.ico, name: f.name, sub: f.sub, kw: 'fiche ' + f.kw, spec: f.spec });
    for (const [k, t] of Object.entries(TABLES)) if (inGroup(t.spec, group)) out.push({ id: 'tb-' + k, icon: t.ico, name: t.name, sub: t.sub, kw: 'tableau modele ' + t.kw, spec: t.spec });
    for (const [k, c] of Object.entries(CALCS)) if (inGroup(c.spec, group)) out.push({ id: 'mc-' + k, icon: 'calculator', name: c.name, sub: c.sub, kw: 'calcul calculateur ' + c.kw, spec: c.spec });
    return out;
  }
  /* sections des spécialités qui n'en avaient pas (titre de section puis ses items) */
  function newSections() {
    const out = [];
    for (const [spec, sect] of SECTIONS) { const items = slashItems(spec); if (items.length) out.push({ sect, spec }, ...items); }
    return out;
  }

  return { FICHES, CALLOUTS, TABLES, CALCS, SECTIONS, tableRows, slashItems, newSections };
})();
