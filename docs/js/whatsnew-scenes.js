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
   Aperçu : index.html?nouveautes=1.63.0 (ou nouveautes.html?v=1.63.0 en page seule).
   ============================================================ */
'use strict';

/* 1.63 : synchronisation fiabilisée (bannières, dossiers, séances retrouvées), questionnaire de bienvenue, retrait d’Apple */
AlixoWhatsNew.register('1.63.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Vos cours,<br><em>bien gardés</em>', text: 'La synchronisation entre vos appareils a été revue de fond en comble.', dur: 5000 },
    { title: 'Des dossiers qui <em>restent</em>', text: 'Une bannière ou un dossier ne sont plus effacés par un autre de vos appareils.',
      bullets: ['<b>Bannières</b> : couleur, motif ou image, conservés partout', '<b>Dossier par dossier</b> : la modification la plus récente l’emporte', '<b>Hors ligne</b> : un appareil en retard n’écrase plus votre compte'],
      art: 'cards', accent: '#33658a', accent2: '#8a4b9c', dur: 8000 },
    { title: 'Vos séances <em>retrouvées</em>', text: 'Une séance dont le dossier avait disparu n’était plus affichée nulle part : elle revient.',
      bullets: ['<b>À la racine</b> de « Mes cours », prêtes à être rangées', '<b>Un message</b> et la cloche vous disent combien', '<b>Rien n’était perdu</b> : elles étaient seulement masquées'],
      art: 'text', accent: '#2e8b6a', accent2: '#33658a', dur: 8000 },
    { title: 'Une synchronisation qui <em>dit vrai</em>', text: 'Agenda, tâches, images : un envoi raté ne passe plus inaperçu.',
      bullets: ['<b>Nouvel essai</b> automatique après un échec', '<b>Indicateur</b> : « hors ligne » ou erreur, jamais « synchronisé » à tort', '<b>Suppressions</b> : elles se propagent au lieu de revenir'],
      art: 'list', accent: '#b3762a', accent2: '#2e8b6a', dur: 8000 },
    { kicker: 'Nouveaux comptes', title: 'Un accueil <em>pas à pas</em>', text: 'Le questionnaire de bienvenue suit un fil d’étapes, jusqu’au récapitulatif.',
      bullets: ['<b>Niveau, classe, matières</b> : des cartes à choisir', '<b>Connexion</b> : le formulaire ne change pas', '<b>Apple</b> n’est plus proposé : utilisez « Mot de passe oublié ? »'],
      art: 'palette', accent: '#3d6bb5', accent2: '#b3762a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.62 : Coco au travail — curseurs animés quand l’IA crée ou modifie un document */
AlixoWhatsNew.register('1.62.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Regardez <em>Coco</em><br>travailler', text: 'Quand Coco crée ou modifie un document, vous le voyez faire, en direct.', dur: 5000 },
    { title: 'Des <em>curseurs</em> qui s’activent', text: 'Plusieurs curseurs colorés se répartissent le travail et vont droit à ce qui change.',
      bullets: ['<b>Rédaction</b> : le texte ajouté apparaît sous le curseur', '<b>Mise en page</b> et <b>correction</b> : chaque curseur a son rôle et sa couleur', '<b>Un clic</b> à chaque modification : rien ne passe inaperçu'],
      art: 'text', accent: '#b4490a', accent2: '#7c3aed', dur: 8000 },
    { title: 'Partout où Coco <em>écrit</em>', text: 'Séances, présentations, tableurs, planches et quiz : même spectacle.',
      bullets: ['<b>Tableur</b> : les cases se remplissent une à une', '<b>Présentation</b> : les nouvelles diapositives se dessinent', '<b>Création</b> : la séance se construit pendant que Coco l’écrit'],
      art: 'grid', accent: '#15803d', accent2: '#b4490a', dur: 8000 },
    { kicker: 'À votre main', title: 'Jamais <em>gênant</em>', text: 'Les curseurs ne prennent pas la main : vous gardez la vôtre à tout moment.',
      bullets: ['<b>Un clic ou une touche</b> : tout s’affiche d’un coup', '<b>Aucune IA en plus</b> : l’animation se joue sur votre appareil', '<b>Paramètres › IA</b> : « Montrer Coco au travail » pour les couper'],
      art: 'list', accent: '#7c3aed', accent2: '#2e8b6a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Demandez quelque chose à Coco et regardez-le faire. Le détail est sur alixoapp.com/versions.', dur: 6000 }
  ]
});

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
