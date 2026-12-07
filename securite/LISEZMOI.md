# Tests de sécurité TechCollect

Batterie de 137 attaques contre les règles de la base, à lancer sur un PostgreSQL **local** (jamais sur le vrai Supabase).

1. `supabase_stub.sql` recrée le minimum de Supabase : rôles `anon` et `authenticated`, `auth.uid()`, tables de stockage.
2. On applique ensuite tous les scripts de `sql/` dans l'ordre.
3. `attaques.py` crée des comptes fictifs (attaquant, victime, cinq mineurs, admin) et tente chaque attaque.

Chaque ligne doit afficher ✅. À relancer après chaque nouveau script SQL.
