# Le Festin de Gaspard

Prototype jouable d'un jeu de défense de Noël en 2D vue de côté, entièrement en français, qui se joue au clavier sur ordinateur et au toucher sur téléphone (iPhone en portrait comme en paysage).

Le jeu, ses personnages, ses graphismes, ses niveaux et ses effets sonores sont 100 % originaux : tout est dessiné en code (canvas 2D) et les effets sont générés avec la Web Audio API. La seule exception est la musique de fond : des enregistrements de musique classique libres de droits (domaine public ou licences Creative Commons), crédités dans le jeu (menu « Crédits musique ») et dans [`CREDITS-MUSIQUE.md`](CREDITS-MUSIQUE.md). Aucune donnée personnelle.

## Principe

Au Pôle Nord, des aliens-aliments mécanisés débarquent de leur soucoupe (à droite) pour voler la grande lasagne de Noël de l'Atelier (à gauche). Gaspard, un gros chat roux gourmand au bonnet de Noël, et ses amis de la ferme et lutins défendent le festin.

- Héros contrôlable : Gaspard (équilibré) ou Praline (rapide, +25 % de biscuits), débloquable avec des pièces. Il attaque tout seul (boules de Noël à distance, coup d'arme de cuisine au corps-à-corps). Héros et alliés se déplacent 25 % plus vite qu'avant.
- 4 compétences à emplacements (1 au départ, jusqu'à 3) : Tarte de Noël (zone, offerte), Blizzard du Pôle Nord, Pluie de cadeaux, Chant de Noël (soin). Elles s'achètent, s'améliorent et s'équipent à l'atelier.
- 4 alliés invocables avec des biscuits : Lutin Pitou (mêlée rapide), Canard Flocon (tireur), Renne Rempart (tank), Cochon Cuistot (soutien et gros coup).
- Défenses fixes : des bonhommes de neige qui n'existent QUE s'ils sont achetés (Bonhommes sentinelles jusqu'à 4 emplacements, Gardien de glace qui ralentit les aliens). Ils tirent sur les aliens et ne sont jamais blessés.
- Objets à usage unique achetables et conservés entre les parties : Chocolat chaud (soin), Étoile protectrice (invincibilité 6 s), Panier de biscuits.
- 5 types d'aliens : Mini-Radis, Soldat Brocoli, Tireur Tomate, Chou Colosse, et le boss Roi Camembot au niveau 6.
- Soucoupe-Mère attaquable tout à droite du terrain (6000 à 16500 PV selon le niveau, barre de vie, renforts et rayon de défense, explosion) : à 0 PV, victoire éclair immédiate avec bonus de pièces.
- Terrain de 2880 px de large (doublé) avec six ambiances le long du chemin (atelier, village enneigé, forêt de sapins, pont gelé, lac gelé, abords de la soucoupe), décor à plusieurs plans avec parallaxe et variantes par niveau. Caméra qui suit le héros, glisser pour regarder ailleurs, mini-carte tactile (colorée par zone) et pastilles d'alerte hors écran.
- Musique classique : une trentaine de morceaux, enchaînés au hasard sans répétition immédiate, chargés à la demande. À chaque nouveau morceau, un petit message discret affiche le titre et le compositeur (1 s, puis fondu d'environ 1,25 s). Boutons musique et effets indépendants.
- 6 niveaux progressifs et 1 niveau bonus « pluie de cadeaux » pour récolter des pièces.
- Atelier à 6 catégories (Héros, Amis, Défenses, Atelier, Compétences, Objets), sauvegardé dans `localStorage` (les anciennes sauvegardes sont converties automatiquement).

## L'atelier

| Catégorie | Améliorations |
| --- | --- |
| Héros | 3 armes qui se remplacent (rouleau à pâtisserie, poêle en fonte, louche dorée), Pelage douillet (PV), Boules de Noël dorées (lancer) |
| Amis | PV et force de chaque ami séparément (8 lignes), Livre de recettes festif (-20 % de biscuits pour appeler les amis) |
| Défenses | Emplacements de sentinelles (1 à 4), Boules de neige durcies, Gardien de glace (3 paliers) |
| Atelier | Murs de l'atelier (PV), Four plus rapide (biscuits par seconde), Grand panier (capacité de biscuits) |
| Compétences | 2 emplacements supplémentaires, achat du Blizzard / des Cadeaux / du Chant, amélioration de chaque compétence, Sablier du Père Noël (-20 % de recharge) |
| Objets | Chocolat chaud, Étoile protectrice, Panier de biscuits (9 en réserve au maximum) |

## Commandes

| Action | Ordinateur | Téléphone |
| --- | --- | --- |
| Se déplacer | flèches ← → ou Q / D | boutons ◀ ▶ |
| Invoquer un allié | 1, 2, 3, 4 | boutons d'alliés |
| Compétences équipées | A, Z, E | boutons de compétences |
| Objets | 5, 6, 7 | boutons ronds d'objets |
| Pause | P ou Échap | bouton en haut à gauche |
| Musique / effets sonores | M / S | boutons ♪ et haut-parleur |
| Regarder ailleurs | glisser, molette, C pour revenir au héros | glisser, mini-carte, bouton « Revenir au héros » |

## Développement

```bash
npm install
npm run dev          # serveur de développement sur http://localhost:5173
npm run build        # build de production dans dist/
npm run preview      # sert le build sur http://localhost:4173
```

Astuce de test : ajouter `?vitesse=4` à l'URL accélère le jeu (de 1 à 8).

### Vérifications

```bash
npm run sim          # tableau d'équilibrage (robots expert, moyen, occasionnel, pousseur), sans interface
npm run sim:campagne # campagne complète avec achats d'améliorations (nombre d'essais par niveau)
npm run sim:soucoupe # attaque de la Soucoupe-Mère par niveau
npm run test:logic   # vérifications de logique : terrain, vitesses, défenses, améliorations, objets, sauvegarde, équilibrage, soucoupe, catalogue musical
npx playwright install chromium firefox
npm run test:e2e     # test de bout en bout (serveur de dev à lancer avant)
```

Le test de bout en bout joue pour de vrai dans Chromium et Firefox (niveau 1, déplacement, invocation, compétences, victoire, défaite, niveau bonus, atelier à catégories, achats, défenses et objets en combat, musique et message de titre) et vérifie en émulation iPhone (portrait, paysage, petit écran) l'absence de débordement et le bon fonctionnement du toucher. Firefox sans carte son ne peut pas lire l'audio : la lecture réelle est alors ignorée. `ONLY=atelier,features BROWSERS=chromium npm run test:e2e` permet de ne lancer qu'une partie.

## Structure

- `src/data.js` : héros, armes, alliés, ennemis, compétences, défenses, objets, améliorations, zones et niveaux.
- `src/engine.js` : moteur de jeu pur (sans DOM), utilisé aussi par la simulation.
- `src/art.js` : dessin des personnages, des bonhommes de neige défenseurs et des icônes ; `src/decor.js` : décor par zones, plans et parallaxe ; `src/renderer.js` : assemblage de la scène, effets et mini-carte.
- `src/audio.js` : contexte Web Audio (déverrouillage iOS), effets sonores, bus musique / effets.
- `src/playlist.js` et `src/catalogue-musique.js` : lecteur de musique classique (chargement à la demande, ordre mélangé) et catalogue des enregistrements ; `public/musique/` : fichiers MP3 ; `scripts/musique/` : reconstruction des fichiers.
- `src/music.js` et `src/tracks.js` : petit synthétiseur pour les jingles de victoire et de défaite.
- `scripts/` : simulations d'équilibrage ; `tests/` : tests de logique et de bout en bout.
- `src/main.js` et `src/style.css` : écrans, atelier, commandes, HUD et boucle de jeu.
- `src/save.js` : sauvegarde locale et migration des anciennes parties.
