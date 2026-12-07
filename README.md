# TechCollect

App web pour les collectionneurs de tech : téléphones, ordinateurs, iPod, baladeurs et consoles. Chaque appareil reçoit un score de rareté sur 100 et une valeur de revente estimée.

Adresse de l'app : https://techcollectoff.github.io/techcollect-site/

## Stack
- Vue 3 + Vite, hébergé sur GitHub Pages
- Supabase : comptes, base de données, stockage des photos (schéma dans `sql/schema.sql`)

## Fonctionnalités
- Comptes par pseudo et mot de passe, session persistante
- Accueil : collection, bilan (score et valeur à partir de 3 appareils), vue détaillée
- Ajout d'un appareil en 4 étapes pour 6 catégories : iPhone, Android, ordinateur, iPod, baladeur MP3, console
- Listes de modèles intégrées, ajout d'un modèle absent (partagé avec tous les utilisateurs)
- Photo compressée puis stockée en privé
- Brocante, Cercle social, messages chiffrés de bout en bout, WrappedUp, administration
- Espaces séparés moins de 18 ans / adultes, signalements dans l'espace moins de 18 ans
- Réglages : mode sombre, « Réduire la transparence et les réfractions »
- Verre liquide : lentille animée dans la barre d'onglets, réfraction de l'arrière-plan sur Chrome, Edge et Android

## Lancer en local
```bash
npm install
npm run dev
```

## Base de données
Scripts à lancer dans l'ordre dans Supabase (SQL Editor) : `schema.sql`, puis `002` à `011`.

## Déploiement
GitHub Pages publie le dossier `docs/` de la branche `main` (Settings > Pages > Deploy from a branch > `main` / `/docs`).
Après une modification : `npm run build`, puis remplacer le contenu de `docs/` par celui de `dist/` (garder `docs/.nojekyll`).
