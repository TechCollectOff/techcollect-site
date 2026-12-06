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

## Lancer en local
```bash
npm install
npm run dev
```

## Déploiement
Chaque push sur `main` construit et publie le site via GitHub Actions.
Dans les réglages du dépôt : Settings > Pages > Source = **GitHub Actions**.
