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
Scripts à lancer dans l'ordre dans Supabase (SQL Editor) : `schema.sql`, puis `002` à `012`.

### Vérification de l'âge (accord parental par mail)
1. Crée un compte gratuit sur Brevo et valide une adresse d'expéditeur.
2. Déploie la fonction : `supabase functions deploy parent-consent`
3. Ajoute les secrets : `supabase secrets set BREVO_API_KEY=... SENDER_EMAIL=... SITE_URL=https://techcollectoff.github.io/`
4. Active la vérification dans le panneau Administration (désactivée par défaut).

## Fermeture de TechCollect et arrivée de Backspace
- Jusqu'au 10 décembre 2026 à 00:00 (Paris) : message d'adieu à chaque ouverture, onglet « Projet Backspace » (`#/backspace`), téléchargement des données en ZIP.
- Ensuite, automatiquement et sans nouveau déploiement : la page Backspace (`src/views/BackspaceLanding.vue`) remplace TechCollect à la même adresse, avec connexion et téléchargement des données jusqu'au 1er janvier 2027 à 00:00. Dates dans `src/lib/transition.js`.
- Suppression de la Brocante et de l'Étagère à minuit : Edge Function `fin-techcollect` (déployée avec « Verify JWT » désactivé) + `sql/013_fin_techcollect.sql` (pg_cron).
- Icône et manifest de Backspace : `public/backspace-*.png`, `public/backspace.webmanifest`.

## Déploiement
GitHub Pages publie le dossier `docs/` de la branche `main` (Settings > Pages > Deploy from a branch > `main` / `/docs`).
Après une modification : `npm run build`, puis remplacer le contenu de `docs/` par celui de `dist/` (garder `docs/.nojekyll`).

## Licence
Tous droits réservés. Voir `LICENSE`.
