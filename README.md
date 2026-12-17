# Le Festin de Gaspard

Prototype jouable d'un jeu de défense de Noël en 2D vue de côté, entièrement en français, qui se joue au clavier sur ordinateur et au toucher sur téléphone (iPhone en portrait comme en paysage).

Le jeu, ses personnages, ses graphismes, ses niveaux et ses sons sont 100 % originaux. Tout est dessiné en code (canvas 2D) et les sons sont générés avec la Web Audio API : aucun fichier image ou audio, aucune donnée personnelle.

## Principe

Au Pôle Nord, des aliens-aliments mécanisés débarquent de leur soucoupe (à droite) pour voler la grande lasagne de Noël de l'Atelier (à gauche). Gaspard, un gros chat roux gourmand au bonnet de Noël, et ses amis de la ferme et lutins défendent le festin.

- Héros contrôlable : Gaspard (équilibré) ou Praline (rapide, +25 % de biscuits), débloquable avec des pièces. Il attaque tout seul (boules de Noël à distance, coup de poêle au corps-à-corps).
- 3 attaques spéciales avec temps de recharge visible : Tarte de Noël (zone), Blizzard du Pôle Nord (gèle puis ralentit), Pluie de cadeaux (gros dégâts).
- 4 alliés invocables avec des biscuits : Lutin Pitou (mêlée rapide), Canard Flocon (tireur), Renne Rempart (tank), Cochon Cuistot (soutien et gros coup).
- 5 types d'aliens : Mini-Radis, Soldat Brocoli, Tireur Tomate, Chou Colosse, et le boss Roi Camembot au niveau 6.
- 6 niveaux progressifs et 1 niveau bonus « pluie de cadeaux » pour récolter des pièces.
- Améliorations entre les niveaux (héros, alliés, attaques spéciales, biscuits, atelier), sauvegardées dans `localStorage`.

## Commandes

| Action | Ordinateur | Téléphone |
| --- | --- | --- |
| Se déplacer | flèches ← → ou Q / D | boutons ◀ ▶ |
| Invoquer un allié | 1, 2, 3, 4 | boutons d'alliés |
| Attaques spéciales | A, Z, E | boutons d'attaques |
| Pause / muet | P ou Échap / M | boutons en haut à gauche |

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
npm run sim          # simulation sans interface de l'équilibrage (robot expert ou « occasionnel »)
npx playwright install chromium firefox
npm run test:e2e     # test de bout en bout (serveur de dev à lancer avant)
```

Le test de bout en bout joue pour de vrai dans Chromium et Firefox (lancer le niveau 1, déplacer le héros, invoquer, spéciales, victoire, défaite, achat d'une amélioration, niveau bonus) et vérifie en émulation iPhone (portrait, paysage, petit écran) l'absence de débordement et le bon fonctionnement du toucher.

## Structure

- `src/data.js` : héros, alliés, ennemis, niveaux et améliorations.
- `src/engine.js` : moteur de jeu pur (sans DOM), utilisé aussi par la simulation.
- `src/art.js` et `src/renderer.js` : dessin des personnages, du décor et des effets.
- `src/audio.js` : effets sonores Web Audio et bouton muet.
- `src/main.js` et `src/style.css` : écrans, commandes, HUD et boucle de jeu.
- `src/save.js` : sauvegarde locale.
