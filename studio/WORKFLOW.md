# Pipeline de production hybride 2D + 3D

Les ateliers sont séparés par fonction mais partagent la même direction de production. Les projets locaux ne se synchronisent pas automatiquement entre appareils.

## Modules disponibles aujourd'hui

### 1. Dessin et animation 2D
- Toile de travail 1280 × 720, dessin tactile/stylet et formes.
- Calques indépendants par image : créer, dupliquer, supprimer, masquer/afficher, verrouiller et déplacer dans l'ordre.
- Compatibilité avec les anciens projets à une seule couche par image.
- Chronologie, pelure d'oignon, notes de plan, storyboard, lecture jusqu'à 24 fps.
- Exports JSON, PNG, planche et WebM silencieuse si le navigateur le permet.
- Export PNG jusqu'à 8K, sous réserve des capacités mémoire de l'appareil.

### 2. Construction et animation 3D
- Scènes avec primitives, éclairage, ombres, caméra orbitale, transformations.
- Mannequin articulé hiérarchique de blocage avec animations Marche et Course.
- Import de modèles GLB autonomes et lecture des clips intégrés si le modèle est riggé/animé.
- Cache local des modèles importés dans IndexedDB.
- Points clés de caméra, lecture interpolée et export de caméra/animations dans GLB.
- Capture de poses d'objets/personnages à un temps choisi, interpolation position/rotation/échelle et articulations, lecture, sauvegarde locale et export des trajectoires vers GLB.
- Export d'images fixes Full HD, 4K ou 8K, selon le GPU et la mémoire.

### 3. Production desk
- Ordre des plans, type 2D/3D/hybride, durée, action, caméra, ressources et statut.
- Prévisualisation du rythme et estimation du nombre d'images de la séquence.
- Import/export JSON de la liste de production.

### 4. Compositeur
- Import de rendus 3D et dessins 2D en PNG, JPG ou WebP.
- Calques d'images indépendants, position, échelle, rotation, opacité, visibilité et verrouillage.
- Export d'images composites jusqu'à 8K selon la mémoire disponible.
- Le compositeur travaille sur des images fixes, pas encore sur un montage animé multipiste.

## Chaîne de fabrication recommandée

1. Écrire l'histoire, les dialogues et le découpage.
2. Créer la liste des plans dans Production desk.
3. Concevoir les lieux et cadrages en 3D.
4. Préparer les personnages 2D ou importer des modèles GLB déjà riggés.
5. Animer les dessins image par image ou lire/animer les clips des modèles 3D.
6. Exporter les dessins 2D et rendus 3D sous forme d'images.
7. Réunir les éléments du plan dans le Compositeur.
8. Valider le plan, puis passer au suivant.
9. Assembler les plans dans un logiciel de montage vidéo externe jusqu'à ce qu'un module de montage interne existe.

## Étapes restantes pour une chaîne professionnelle

- Calques 2D avec outils de sélection, remplissage, transformation et stabilisation du trait.
- Rigging/skin weights complet, éditeur de squelettes et animation/keyframes 3D avancées (courbes Bézier, tangentes, dope sheet multi-personnages).
- Timeline caméra avec interpolation éditable et animation de tous les objets.
- Échanges natifs de plans et de médias entre ateliers, sans import/export manuel.
- Compositing animé, séquences multi-plans, pistes audio/dialogues, synchronisation labiale.
- Montage vidéo, rendu multipasse et encodage final.
- Génération assistée de personnages, accessoires et décors cohérents.
- Tests manuels sur navigateur desktop et Android, puis optimisation des performances.

Ne pas annoncer une fonction comme disponible avant son implémentation et ses tests. Les limites ci-dessus sont explicites afin que la production ne repose pas sur des fonctions imaginaires.

## Règles artistiques

- Garder la continuité des personnages, proportions, couleurs et costumes.
- Utiliser la 3D pour les décors, perspectives, layouts et mouvements de caméra.
- Utiliser la 2D pour les personnages dessinés, expressions et effets traditionnels.
- Préserver le futur 2050 lumineux : architecture blanche/perlée, nature intégrée et technologie discrète.
- Valider les éléments du canon avant de les traiter comme définitifs.


## Premier plan de préproduction

Le preset « Créer le plan d'ouverture : Aren + cité 2050 » construit un premier blocage 3D avec le héros avant son éveil et une cité lumineuse végétalisée. Deux positions de caméra préchargées permettent de prévisualiser une révélation de décor. Les silhouettes, proportions, détails de costume et l'architecture restent à affiner et valider. Ce preset ne prétend pas être une animation finalisée.
