import sys; sys.path.insert(0,'outil')
from carrousel2 import *
theme('jaune'); P=lambda n,v:(n,v,f'{v} %')
N=lambda w:f'<span class="cen" style="width:{w}px"></span>'
S=[couv_bulletin('Ici, on se fiche presque de tes notes',[('Formation',N(400)),('Maths','9/20'),('Français','11/20')],'10 %','poids des notes','Devine où c’est…'),
page("C'est l'école d'infirmier du CHU de Bordeaux",'Ce qui compte dans ton dossier :',barres(P('Ta motivation',50),P('Tes activités',20),P('Tes notes',10)),'Ta motivation pèse 5 fois plus que tes notes !'),
page('Infirmier : chaque école son barème','Le poids de tes notes :',barres(P('Bordeaux',10),P('Saint-Omer',20),P('Rennes',30),P('Strasbourg',40),P('Montpellier',40)),'Même métier, autre tri.'),
page('Là où tes notes font presque tout','Le poids de tes notes :',barres(P('Portail santé, Rouen',99),P('Droit, Nanterre',98),P('STAPS kiné, Rodez',80)),"Là, le 2e trimestre, c'est maintenant."),
page('Là où ta motivation pèse lourd','Motivation et projet :',barres(P('Infirmier, Bordeaux',50),P('Éduc spé, Montpellier',35),P('BUT TC, Bordeaux',35)),'Là, ne bâcle pas ta lettre !'),
page('Trouve ton barème en 1 minute','',etapes('Ouvre la fiche Parcoursup.',"Cherche « critères d'analyse ».",'Lis les pourcentages.')+'<p>Ce sont les grilles de 2026 : revérifie avant de confirmer tes vœux.</p>','1 minute par vœu, pas plus.'),
fin('Ton plan avant le 11 mars',etapes('Notes : soigne ton 2e trimestre','Motivation : soigne ta lettre','Activités : raconte ton vécu'),'Début des vœux : 18 janvier. Dossier à confirmer avant le 1er avril.',"Une fiche Parcoursup par jour jusqu'au 11 mars.")]
if __name__=='__main__': rendre(S,sys.argv[1])
