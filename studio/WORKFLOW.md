# Pipeline de production 2D

Ce document définit la manière dont le studio doit évoluer vers la fabrication d'un épisode, puis d'un long métrage. Il sert de feuille de route : une étape est considérée terminée seulement lorsqu'elle existe dans le logiciel et a été vérifiée.

## Pipeline visé

1. **Scénario** — histoire, scènes, dialogues, motivations et continuité.
2. **Design** — modèles des personnages, expressions, costumes, accessoires et décors.
3. **Storyboard** — choix des plans et des actions, dessin des moments importants.
4. **Animatique** — assemblage du storyboard dans l'ordre, avec une durée approximative pour chaque plan.
5. **Layout** — cadrage, perspective, position des personnages et décors.
6. **Animation clé** — poses principales qui portent l'action et l'émotion.
7. **Intervallage** — dessins intermédiaires qui rendent le mouvement fluide.
8. **Clean-up** — traits propres et cohérents avec les modèles.
9. **Couleur et décors** — aplats, ombres, arrière-plans et séparation des éléments.
10. **Compositing** — assemblage des plans, effets visuels et cohérence de l'image.
11. **Son et montage** — dialogues, bruitages, ambiances, montage et export final.

## Fonctions présentes dans l'atelier v1

- Toile 1280 × 720.
- Dessin tactile et au stylet, pinceau, gomme et formes simples.
- Images indépendantes dans une chronologie.
- Duplication d'une image, réorganisation et suppression.
- Pelure d'oignon pour comparer les poses voisines.
- Lecture à plusieurs cadences.
- Nom et notes par image.
- Sauvegarde locale et export/import JSON.
- Export PNG, planche de prévisualisation et vidéo WebM silencieuse si le navigateur la prend en charge.

## Étapes de construction restantes

### Prochaine fondation technique
- Calques indépendants (personnage, décor, effets).
- Plusieurs scènes et plans dans une même séquence.
- Outils de sélection, déplacement, remplissage et transformation.
- Références visuelles et fiches modèles persistantes.
- Export d'images pleine résolution en lot.

### Production d'épisode
- Montage d'animatique multi-plans.
- Gestion des décors réutilisables et des mouvements de caméra.
- Feuilles de modèles et de poses.
- Couleur, ombres et compositing.
- Pistes de dialogues, bruitages et synchronisation labiale.

Ne pas présenter ces étapes comme disponibles avant leur implémentation et leurs tests.

## Règles de production

- Travailler plan par plan et sauvegarder une copie JSON à chaque étape importante.
- Garder les modèles et proportions des personnages cohérents d'une image à l'autre.
- Séparer les décisions validées du canon des idées provisoires.
- Préférer d'abord une animation lisible et expressive à un grand nombre d'images inutiles.
- Préserver la direction artistique BOZER NEURAL : futur 2050 lumineux, personnages humains et naturels, décors détaillés, technologie discrète.
