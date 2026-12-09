# Backspace

Réseau social anonyme : posts texte visibles 24 heures, UID chiffré différent à chaque post, un seul j'aime, onglets Posts et Moi.
Remplace TechCollect à la même adresse : https://techcollectoff.github.io/techcollect-site/

## Mise en ligne (version 1)
1. **Supabase > SQL Editor** : lancer `sql/bs_001_backspace.sql` (une fois). Il s'ajoute aux scripts de TechCollect, qui restent en place (comptes, âge, bannissements, accord parental).
2. **Supabase > Edge Functions** : créer `bs-parent-consent` avec le code de `supabase/functions/bs-parent-consent/index.ts` (Verify JWT **activé**). Elle utilise les mêmes secrets que `parent-consent` (BREVO_API_KEY, SENDER_EMAIL, SITE_URL).
3. **GitHub** : remplacer le contenu du dépôt par ce dossier. Le site construit est dans `docs/` (GitHub Pages : branche `main`, dossier `/docs`).

## Développement
```
npm install
npm run dev      # site local
npm run build    # construit dans docs/
```

## Sécurité
`securite/attaques_backspace.py` : 59 attaques contre la base, sur un PostgreSQL local uniquement (jamais sur le vrai Supabase). Appliquer `securite/supabase_stub.sql`, les scripts de TechCollect, puis `sql/bs_001_backspace.sql`.

## À venir
Photos (Cloudflare R2, effacement des données de position, filtre anti-nudité).
