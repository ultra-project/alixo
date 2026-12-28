"use strict";window.AlixoCocoExemples={edit:{doc:`Exemple de demande : « mets la définition en encadré et ajoute un titre au-dessus »
Exemple d’entrée :
b3 | p | La prescription extinctive est l’extinction d’un droit par l’écoulement d’un délai.
b4 | p | Elle est de cinq ans en droit commun.
Exemple de réponse :
AJOUTE_AVANT b3 | h2 | La prescription extinctive
TYPE b3 | callout:definition`,slides:`Exemple de demande : « ajoute une diapositive de conclusion »
Exemple d’entrée :
d2 | Diapositive 2
d2.e1 | title | Le délai de droit commun
d2.e2 | text | Cinq ans depuis la loi du 17 juin 2008.
Exemple de réponse :
AJOUTE_DIAPO | puces | Conclusion | Délai de droit commun : cinq ans / Point de départ : connaissance des faits`,sheet:`Exemple de demande : « calcule le total en B5 »
Exemple d’entrée :
A1 | Produit
B2 | 12
B3 | 30
Exemple de réponse :
CASE A5 | Total
CASE B5 | =SOMME(B2:B4)`,board:`Exemple de demande : « ajoute une note sur la prescription »
Exemple d’entrée :
n1 | note | Délai de droit commun : 5 ans
Exemple de réponse :
AJOUTE_NOTE | **Prescription** : extinction d’un droit par l’écoulement d’un délai`,quiz:`Exemple de demande : « ajoute une question sur le délai »
Exemple d’entrée :
q1 | qcm | Quand la vente est-elle parfaite ? | Dès la livraison ; Dès l’accord sur la chose et le prix ; Au paiement ; Jamais
Exemple de réponse :
AJOUTE_QCM | Quel est le délai de prescription de droit commun ? | Deux ans | Cinq ans | Dix ans | Trente ans | B`},create:{doc:`Exemple de demande : « un cours sur la prescription extinctive »
Exemple de réponse :
TITRE | La prescription extinctive
AJOUTE | h1 | I. Le délai de droit commun
AJOUTE | callout:definition | La **prescription extinctive** est l’extinction d’un droit par l’écoulement d’un délai.
AJOUTE | p | Depuis la loi du 17 juin 2008, le délai de droit commun est de **cinq ans** (art. 2224 C. civ.).
AJOUTE | li | Point de départ : le jour où le titulaire a connu les faits.
AJOUTE | li | Délai butoir : vingt ans à compter de la naissance du droit.`,fiche:`Exemple de demande : « fiche sur la prescription extinctive »
Exemple de réponse :
TITRE | Fiche — La prescription extinctive
AJOUTE | callout:retenir | Délai de **droit commun : 5 ans** depuis la loi du 17 juin 2008.
AJOUTE | callout:definition | **Délai butoir** : limite maximale de vingt ans au-delà de laquelle l’action est fermée.
AJOUTE | h2 | Pièges à éviter
AJOUTE | li | Confondre **interruption** (nouveau délai) et **suspension** (pause).`,slides:`Exemple de demande : « une présentation sur la prescription »
Exemple de réponse :
TITRE | La prescription extinctive
COUVERTURE | La prescription extinctive | Droit des obligations
AJOUTE_DIAPO | puces | Définition | Extinction d’un droit par l’écoulement du temps / Sanctionne l’inaction du créancier
AJOUTE_DIAPO | puces | Le délai de droit commun | **Cinq ans** depuis 2008 / Point de départ : connaissance des faits / Délai butoir : vingt ans
AJOUTE_DIAPO | puces | Conclusion | Un équilibre entre sécurité juridique et droits du créancier`,sheet:`Exemple de demande : « un budget étudiant mensuel »
Exemple de réponse :
TITRE | Budget étudiant mensuel
LIGNE 1 | Poste | Montant (€)
LIGNE 2 | Loyer | 450
LIGNE 3 | Courses | 200
LIGNE 4 | Transports | 30
LIGNE 5 | Total | =SOMME(B2:B4)`,board:`Exemple de demande : « une carte mentale sur la prescription »
Exemple de réponse :
TITRE | La prescription extinctive
AJOUTE_TEXTE | La prescription extinctive en un coup d’œil
AJOUTE_NOTE | **Définition** : extinction d’un droit par l’écoulement d’un délai
AJOUTE_NOTE | **Droit commun** : cinq ans (art. 2224 C. civ.)
AJOUTE_NOTE | **Délai butoir** : vingt ans`,quiz:`Exemple de demande : « un quiz sur la prescription »
Exemple de réponse :
TITRE | Quiz — La prescription extinctive
AJOUTE_QCM | Quel est le délai de prescription de droit commun ? | Deux ans | Cinq ans | Dix ans | Trente ans | B
AJOUTE_VF | La suspension efface le délai déjà couru. | faux`}};
