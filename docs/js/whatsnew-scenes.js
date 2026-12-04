/* ============================================================
   Alixo — scènes de la présentation animée des nouveautés, version par version.
   ------------------------------------------------------------
   À chaque mise à jour, ajouter un bloc AlixoWhatsNew.register('x.y.z', { scenes: [...] }) EN TÊTE
   de ce fichier (le lecteur est js/whatsnew.js, le format y est documenté). Garder au plus les trois
   dernières versions : les plus anciennes se retirent (elles restent lisibles sur alixoapp.com/versions/).

   Règles d'écriture (voir .claude/skills/alixo-update/references/video.md) :
   - une idée par scène, 4 à 7 scènes, 35 à 60 secondes au total ;
   - une scène « intro » (numéro de version), des scènes « feature » (titre court avec un mot en <em>,
     une phrase, 2 à 4 puces commençant par un <b>mot-clé</b>, une illustration `art`), une « outro » ;
   - le texte reprend la section « Nouveautés x.y.z » du README en langage d'utilisateur (jamais de
     nom de fichier ni de fonction).
   Aperçu : index.html?nouveautes=1.61.0 (ou nouveautes.html?v=1.61.0 en page seule).
   ============================================================ */
'use strict';

/* 1.61 : AlixoAI en ligne en préparation (Alixo+, facultatif, sur accord, quota), départ d’une entreprise, clé d’activation */
AlixoWhatsNew.register('1.61.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'AlixoAI <em>en ligne</em>,<br>en préparation', text: 'Un mode facultatif qui ouvrira progressivement aux abonnés Alixo+, et vos licences mieux tenues.', dur: 5000 },
    { kicker: 'Bientôt pour Alixo+', title: 'AlixoAI <em>en ligne</em>, si vous voulez', text: 'Un mode facultatif pour les abonnés Alixo+ majeurs, qui ouvrira progressivement.',
      bullets: ['<b>En ligne</b> : vos demandes passent par l’API Claude d’Anthropic', '<b>Partout</b> : aussi dans la version web et sur téléphone', '<b>D’ici là</b>, rien ne change : AlixoAI reste sur votre ordinateur'],
      art: { svg: '<svg viewBox="0 0 24 24"><path d="M7 18h10.5a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.3 9.2 4.4 4.4 0 0 0 7 18z"/></svg>' }, accent: '#3d6bb5', accent2: '#33658a', dur: 8500 },
    { kicker: 'Bientôt pour Alixo+', title: 'Votre <em>accord</em> d’abord', text: 'Rien ne part en ligne sans votre accord : une fenêtre explique tout au premier usage.',
      bullets: ['<b>Tout est dit</b> : ce qui est envoyé, à qui, combien de temps', '<b>Rester sur cet ordinateur</b> : rien ne change', '<b>Changer d’avis</b> à tout moment dans Paramètres › IA'],
      art: { svg: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>' }, accent: '#2e8b6a', accent2: '#33658a', dur: 8000 },
    { kicker: 'Bientôt pour Alixo+', title: 'Un <em>quota</em>, et l’ordinateur en relais', text: 'L’usage en ligne a un quota par compte ; sur l’ordinateur, AlixoAI reste sans limite.',
      bullets: ['<b>Paramètres › IA</b> : quota restant et heure de recharge', '<b>Quota utilisé</b> : AlixoAI repart sur l’ordinateur, si elle y est installée'],
      art: { svg: '<svg viewBox="0 0 24 24"><path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4.5-5.5"/><path d="M6.5 17h-1M18.5 17h-1M7 10.5l.8.6M12 6.5v1M17 10.5l-.8.6"/></svg>' }, accent: '#b3762a', accent2: '#2e8b6a', dur: 7500 },
    { kicker: 'Corrections', title: 'Licences et clés <em>fiabilisées</em>', text: 'Votre abonnement suit exactement ce que vous faites.',
      bullets: ['<b>Quitter une entreprise</b> retire la licence Alixo+ qu’elle vous avait donnée', '<b>Clé d’activation</b> appliquée en une seule opération, valable une fois', '<b>Licence</b> du logiciel en version 1.7, mentions tierces à jour'],
      art: 'list', accent: '#8a4b9c', accent2: '#c04343', dur: 8500 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.60 : barre d’outils personnalisable, dictionnaire complet, Verdana, plan et partages redessinés, spécialités */
AlixoWhatsNew.register('1.60.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Une barre <em>à vous</em>,<br>un correcteur complet', text: 'Barre d’outils, orthographe, plan, partages : voici ce qui change, en moins d’une minute.', dur: 5000 },
    { title: 'Votre <em>barre</em> d’outils', text: 'Paramètres › Barre d’outils : gardez vos outils, ajoutez vos blocs préférés.',
      bullets: ['<b>Masquer</b> les outils dont vous ne vous servez pas', '<b>Ajouter</b> un bouton Tableau, Définition, Titre… sans passer par « / »', '<b>Rétablir</b> la barre par défaut en un clic'],
      art: 'palette', accent: '#33658a', accent2: '#b3762a', dur: 8000 },
    { title: 'Un correcteur qui <em>connaît</em> tout', text: 'Un dictionnaire complet : toutes les conjugaisons, les pluriels, et même le latin.',
      bullets: ['<b>835 000 formes</b> françaises, plus de deux millions en latin', '<b>Plus de fausse correction</b> : « mangeâmes » reste « mangeâmes »', '<b>Mieux rattrapé</b> : « apeller » devient « appeler »'],
      art: 'spell', accent: '#2e8b6a', accent2: '#33658a', dur: 8000 },
    { title: '<em>Verdana</em>, une police par séance', text: 'Les nouvelles séances s’écrivent en Verdana ; chacune choisit la sienne, comme dans Word.',
      bullets: ['<b>Bouton Police</b> de la barre d’outils, pour la sélection ou tout le document', '<b>Vos séances</b> existantes gardent leur apparence'],
      art: 'text', accent: '#b3762a', accent2: '#8a4b9c', dur: 7000 },
    { title: 'Le <em>plan</em>, redessiné', text: 'Plan de la séance : les quatre modes, vos niveaux de titres et un aperçu en direct.',
      bullets: ['<b>Aperçu</b> du plan mis à jour pendant que vous réglez', '<b>Interrupteur</b> « Plan automatique » dans Paramètres › Écriture'],
      art: 'list', accent: '#8a4b9c', accent2: '#3d6bb5', dur: 7000 },
    { title: 'Des <em>partages</em> plus clairs', text: 'Partagés avec moi : dossiers et fichiers rangés, avec le droit de chacun.',
      bullets: ['<b>Reçus</b> : Lecture ou Écriture, Ouvrir, Quitter', '<b>Mes partages</b> : lien actif, copié en un clic', '<b>Votre pseudo</b> se copie depuis le haut de la page'],
      art: 'cards', accent: '#3d6bb5', accent2: '#2e8b6a', dur: 7500 },
    { kicker: 'Corrections', title: 'Ce qui <em>gênait</em>, réglé', text: 'Des corrections demandées par vous.',
      bullets: ['<b>Spécialités</b> : elles restent enregistrées sur tous vos appareils', '<b>Tableaux</b> : Gauche, Centre, Droite alignent les cases, sans clic droit', '<b>Surlignage</b> à la taille du texte, même avec un style', '<b>Article de code</b> : plus de bulle après Retour arrière'],
      art: 'list', accent: '#c04343', accent2: '#b3762a', dur: 8500 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.59.2 : correctif de la vue par pages (texte sous la séparation, images habillées, filtre par jour) */
AlixoWhatsNew.register('1.59.2', {
  scenes: [
    { kind: 'intro', kicker: 'Correctif installé', title: 'Le texte reste<br>dans sa <em>page</em>', text: 'La vue par pages est réparée. Vos cours sont intacts : ils se remettent en place à l’ouverture.', dur: 6500 },
    { kicker: 'Correction', title: 'Plus de texte sous la <em>bande</em>', text: 'Pendant la frappe, les pages se recalculent dès qu’un paragraphe change de hauteur.',
      bullets: ['<b>Correcteur</b> : sa suggestion ne décale plus les pages', '<b>Encadrés</b> : y placer le curseur ne déplace plus rien', '<b>Marges</b> : le bas de page reste vide, le numéro lisible'],
      art: 'spell', accent: '#33658a', accent2: '#2e8b6a', dur: 9500 },
    { kicker: 'Correction', title: 'L’<em>image</em> suit son texte', text: 'Une image placée à gauche ou à droite change de page avec le paragraphe qui l’accompagne.',
      bullets: ['<b>À l’écran</b> : plus de texte qui continue sans son image', '<b>Dans le PDF</b> : exactement les mêmes pages'],
      art: { svg: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="9" height="8" rx="1.5"/><path d="M15 5h6M15 8.5h6M15 12h6M3 16h18M3 19.5h12"/></svg>' }, accent: '#2e8b6a', accent2: '#3d6bb5', dur: 8500 },
    { kicker: 'Correction', title: 'Un seul <em>jour</em>, des pages justes', text: 'Plan › Jours : n’afficher qu’un jour de cours ne laisse plus de grands vides.',
      bullets: ['<b>Blocs masqués</b> : ils ne comptent plus dans les pages', '<b>Mode Santé</b> : pareil pour le filtre de rang'],
      art: 'list', accent: '#b3762a', accent2: '#33658a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});
