# Démarrer un film — guide de production

Ce kit décrit une chaîne utilisable dès maintenant avec les ateliers du dépôt. Le studio est un outil généraliste : les exemples de personnages et de décors sont des contenus de démonstration, pas des composants obligatoires.

## Ordre de fabrication

1. **Préproduction** — ouvrir `production.html`, importer `film-starter.json` et remplacer les plans d'exemple par le découpage du film. Pour chaque plan, noter l'action, le cadre, la durée et les ressources attendues.
2. **Storyboard / animation 2D** — ouvrir `index.html`. Créer un projet par séquence, dessiner les poses clés, ajouter les intervalles, régler la cadence, puis exporter les images ou la planche. Exporter le projet JSON comme sauvegarde modifiable.
3. **Décors et caméra 3D (facultatif)** — ouvrir `scene3d.html`, construire un décor générique, régler la caméra et exporter une image. Le module 3D dépend de Three.js chargé depuis un CDN : connexion requise.
4. **Compositing (facultatif)** — ouvrir `compositor.html`, importer les PNG 2D et 3D du même plan, régler les calques et exporter un PNG final.
5. **Montage** — ouvrir `film.html`, importer les PNG/vidéos dans l'ordre, ajouter les voix et les effets sonores, placer les titres, vérifier le rythme puis exporter en WebM. Les codecs et la résolution dépendent du navigateur et de l'appareil.
6. **Archivage** — exporter le projet JSON de chaque atelier et conserver les médias sources dans un dossier de séquence. Les sauvegardes locales du navigateur ne sont pas une sauvegarde cloud.

## Convention de fichiers

Utiliser des noms stables et triables :

- `FILM01_SEQ01_PLAN001_storyboard.png`
- `FILM01_SEQ01_PLAN001_final.png`
- `FILM01_SEQ01_PLAN001_dialogue.wav`
- `FILM01_SEQ01_PLAN001_notes.md`

Garder une fiche de continuité par personnage (face, profil, dos, expressions, costume, palette) et par lieu (plan large, axes caméra, éclairage, éléments fixes). Ne pas changer ces références entre deux plans sans décision artistique.

## Ce qui est réellement prêt

- Dessin 2D image par image, calques, pelure d'oignon, storyboard et exports.
- Prévisualisation 3D et import de modèles GLB déjà construits/riggés.
- Liste de plans, compositeur d'images fixes et montage multipiste avec voix.
- Sauvegardes et échanges de projets par fichiers JSON.

## Limites à connaître avant de promettre un film fini

- Il n'existe pas encore de générateur IA intégré qui crée automatiquement des personnages, décors ou séquences cohérentes à partir d'un texte.
- Le rigging complet, les keyframes universelles 3D, la synchronisation labiale phonème par phonème et le compositing animé avancé ne sont pas encore disponibles.
- L'export vidéo dépend des capacités du navigateur ; le format MP4 n'est pas garanti et le rendu 8K n'est pas adapté à tous les appareils.
- Les ateliers échangent encore principalement par export/import de fichiers. Il faut importer les médias dans le module de montage.
- Les vérifications automatisées ne remplacent pas un essai manuel complet sur ordinateur et téléphone.

**Conseil de production :** commencer par un court métrage pilote de 30 à 60 secondes, avec 4 à 8 plans. Valider le style et le pipeline avant de lancer un long épisode.
