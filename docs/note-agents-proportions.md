# Note aux agents : proportions exactes des images d'œuvres

Le site Mimiarte vend chaque œuvre en formats d'impression fixes, calculés à partir des proportions de l'image.
Une image dont les proportions sont fausses ne peut pas être vendue telle quelle : elle est rognée ou refusée.

## La règle

**L'image livrée doit avoir exactement les proportions demandées : 3:4, 4:3, 2:3, 3:2, 4:5, 5:4 ou 1:1.**
Exception : le **2:1 panoramique** (toile seulement), obtenu en générant du 16:9 puis en rognant au centre
jusqu'à exactement 2:1 (exemple : image 16:9 de 5504 × 3072 px rognée en 5504 × 2752 px).

Le site mesure l'écart entre les proportions reçues et les proportions demandées :

| Écart | Ce que fait le site |
| --- | --- |
| jusqu'à 2 % | image acceptée telle quelle |
| de 2 à 6 % | image rognée au centre : une partie des bords est perdue |
| plus de 6 % | image refusée, la génération est à refaire et les crédits sont perdus |

Le générateur d'images ne respecte pas toujours la proportion demandée. Exemple réel : en demandant 3:4, il a rendu
3456 × 4736 px. Il fallait 3456 × 4608 px. Écart de 2,7 % : avec la règle actuelle, le site rogne l'image au centre
(64 px en haut et en bas). Avant la correction du 15/12/2026, il la refusait.

## Avant de livrer une image

1. Lire la largeur et la hauteur réelles du fichier, en pixels, et non la proportion annoncée par l'outil.
2. Calculer la hauteur attendue avec : **hauteur attendue = largeur × B ÷ A** pour une proportion A:B.
3. Comparer : l'écart (hauteur réelle ÷ hauteur attendue − 1) doit rester sous 2 %.
4. Si l'écart dépasse 2 % :
   - **rogner au centre** jusqu'à la proportion exacte, si la partie retirée ne contient rien d'important ;
   - sinon, **régénérer** l'image.
5. Ne jamais étirer ni écraser l'image pour corriger les proportions : la peinture serait déformée.

## Valeurs attendues pour une largeur donnée

| Proportion | Largeur | Hauteur attendue | Tolérance (±2 %) |
| --- | --- | --- | --- |
| 3:4 (portrait) | 3456 | 4608 | 4516 à 4700 |
| 4:3 (paysage) | 4608 | 3456 | 3387 à 3525 |
| 2:3 (portrait) | 3200 | 4800 | 4704 à 4896 |
| 3:2 (paysage) | 4800 | 3200 | 3136 à 3264 |
| 4:5 (portrait) | 3584 | 4480 | 4390 à 4570 |
| 5:4 (paysage) | 4480 | 3584 | 3512 à 3656 |
| 1:1 (carré) | 4096 | 4096 | 4014 à 4178 |
| 2:1 (panoramique, toile seulement) | 5504 | 2752 | 2697 à 2807 |

Pour une autre largeur, appliquer la formule de l'étape 2.

## Rappel

- La proportion ne change jamais quand on régénère une œuvre : elle garde celle de son image actuelle.
- Le détail des formats vendus et des tailles de fichier d'impression est dans les guides `guide-formats-toiles.pdf`
  et `guide-generation-tableaux-impression.pdf`.
