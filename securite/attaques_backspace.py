# Attaques contre la base Backspace, sur un PostgreSQL LOCAL (jamais sur le vrai Supabase)
# Prérequis : supabase_stub.sql + scripts TechCollect + bs_001_backspace.sql appliqués.
import subprocess, uuid
DB = ['psql', '-h', '/tmp', '-p', '5433', '-U', 'postgres', '-d', 'tc', '-At', '-q', '-v', 'ON_ERROR_STOP=1']
def sql(q, user=None, role='authenticated'):
    pre = '' if user is None and role is None else (f"set role {role}; " + (f"set request.jwt.claim.sub = '{user}'; " if user else "set request.jwt.claim.sub = ''; "))
    r = subprocess.run(DB + ['-c', pre + q], capture_output=True, text=True)
    return (r.returncode == 0, (r.stdout.strip() or r.stderr.strip().split('\n')[0]))
def admin(q): return sql(q, None, None)

tag = uuid.uuid4().hex[:6]
ids = {k: str(uuid.uuid4()) for k in ['ADMIN', 'A', 'V', 'W', 'X', 'M', 'Y', 'Y2', 'K']}
ages = {'ADMIN': 34, 'A': 30, 'V': 40, 'W': 25, 'X': 50, 'M': 16, 'Y': 14, 'Y2': 14, 'K': 12}
for k, i in ids.items():
    ok, out = admin(f"""insert into auth.users (id,email,raw_user_meta_data) values ('{i}','{k.lower()}{tag}@ex.fr','{{"pseudo":"{k.lower()}_{tag}","age":{ages[k]}}}')""")
    assert ok, out
admin(f"update public.profiles set is_admin = true where id = '{ids['ADMIN']}'")
admin(f"update public.profiles set age_verified_at = now() where id = '{ids['Y2']}'")
A, V, W, X, M, Y, Y2, K, AD = (ids[k] for k in ['A', 'V', 'W', 'X', 'M', 'Y', 'Y2', 'K', 'ADMIN'])

results = []
def test(name, expect_blocked, res, check=None):
    ok, out = res
    blocked = (not ok) or (check is not None and not check(out))
    results.append((name, blocked == expect_blocked, 'bloqué' if blocked else 'autorisé', out[:90]))

# ---- Avant d'avoir rejoint ----
test("Publier sans avoir rejoint Backspace", True, sql("select public.bs_post_create('coucou')", A))
test("Lire le fil sans avoir rejoint (vide)", True, sql("select count(*) from public.bs_feed()", A), lambda o: o != '0')
for u in [A, V, W, X, M, Y, Y2, AD]: assert sql("select public.bs_join(1)", u)[0]
test("Rejoindre à 12 ans", True, sql("select public.bs_join(1)", K))

# ---- Tables illisibles ----
for t in ['bs_posts', 'bs_likes', 'bs_reports', 'bs_members', 'bs_connexions', 'bs_secret']:
    test(f"Lire directement la table {t}", True, sql(f"select count(*) from public.{t}", A))
test("Écrire directement dans bs_posts", True, sql(f"insert into public.bs_posts (author,space,body,uid_tag) values ('{V}','adult','faux','0x')", A))
test("Appeler bs_uid pour calculer l'UID de quelqu'un", True, sql(f"select public.bs_uid('{V}', gen_random_uuid())", A))
test("Appeler bs_age sur un autre compte", True, sql(f"select public.bs_age('{M}')", A))
test("Lancer le nettoyage soi-même", True, sql("select public.bs_cleanup()", A))
test("Créer une demande parentale sans passer par la fonction", True, sql(f"select public.bs_parent_request_create('{Y}','p@ex.fr','x')", Y))
test("Lire le fil sans être connecté (anon)", True, sql("select count(*) from public.bs_feed()", None, 'anon'))

# ---- Publication ----
ok, p1 = sql("select public.bs_post_create('Premier post de A')", A); assert ok, p1
ok, p2 = sql("select public.bs_post_create('Deuxième post de A')", A); assert ok, p2
uids = sql(f"select string_agg(uid_tag, ',') from public.bs_feed() where id in ('{p1}','{p2}')", V)[1].split(',')
test("Deux posts du même auteur ont des UID différents", False, (True, ','.join(uids)), lambda o: len(set(uids)) == 2)
test("Le fil ne contient aucune colonne auteur", True, sql("select author from public.bs_feed()", V))
test("Un autre voit « mine = vrai » sur le post de A", True, sql(f"select mine from public.bs_feed() where id='{p1}'", V), lambda o: o == 't')
test("Hashtag refusé", True, sql("select public.bs_post_create('trop bien #backspace')", A))
test("Post de 501 caractères", True, sql(f"select public.bs_post_create(repeat('a', 501))", A))
test("Post vide", True, sql("select public.bs_post_create('   ')", A))
test("Le signe # sans mot (« n°#1 » non) : « C# » accepté", False, sql("select public.bs_post_create('J''apprends le C#')", A))
for i in range(2): sql(f"select public.bs_post_create('post {i}')", A)
test("6e post en 24 heures", True, sql("select public.bs_post_create('un de trop')", A))

# ---- Espaces d'âge ----
ok, pm = sql("select public.bs_post_create('Post d''un mineur')", M); assert ok, pm
test("Adulte qui voit un post de mineur", True, sql(f"select count(*) from public.bs_feed() where id='{pm}'", A), lambda o: o == '1')
test("Mineur qui voit un post d'adulte", True, sql(f"select count(*) from public.bs_feed() where id='{p1}'", M), lambda o: o == '1')
test("Mineur qui voit un post de mineur (attendu)", False, sql(f"select count(*) from public.bs_feed() where id='{pm}'", Y), lambda o: o == '1')
test("Adulte qui aime un post de mineur", True, sql(f"select public.bs_like('{pm}', true)", A))
test("Adulte qui signale un post de mineur", True, sql(f"select public.bs_report('{pm}', 'spam')", A))

# ---- Moins de 15 ans ----
test("14 ans sans accord parental : publier", True, sql("select public.bs_post_create('salut')", Y))
test("14 ans sans accord parental : aimer", True, sql(f"select public.bs_like('{pm}', true)", Y))
test("14 ans avec accord parental : publier (attendu)", False, sql("select public.bs_post_create('salut')", Y2))
test("bs_me signale l'accord parental manquant", False, sql("select needs_parent from public.bs_me()", Y), lambda o: o == 't')

# ---- J'aime ----
test("Aimer son propre post", True, sql(f"select public.bs_like('{p1}', true)", A))
test("Aimer le post de quelqu'un (attendu)", False, sql(f"select public.bs_like('{p1}', true)", V), lambda o: o == '1')
test("Aimer deux fois ne compte qu'une fois", False, sql(f"select public.bs_like('{p1}', true)", V), lambda o: o == '1')
test("Retirer son j'aime", False, sql(f"select public.bs_like('{p1}', false)", V), lambda o: o == '0')
sql(f"select public.bs_like('{p1}', true)", V)
test("Savoir qui a aimé (aucune fonction ne le dit)", True, sql(f"select user_id from public.bs_likes where post_id='{p1}'", A))
test("L'auteur voit le nombre de j'aime (attendu)", False, sql(f"select likes from public.bs_my_posts() where id='{p1}'", A), lambda o: o == '1')

# ---- Suppression ----
test("Supprimer le post de quelqu'un d'autre", True, sql(f"select public.bs_post_delete('{p2}'); select count(*) from public.bs_feed() where id='{p2}'", V), lambda o: o.endswith('0'))
test("Supprimer son propre post (attendu)", False, sql(f"select public.bs_post_delete('{p2}'); select count(*) from public.bs_my_posts() where id='{p2}'", A), lambda o: o.endswith('0'))

# ---- Signalements ----
test("Signaler son propre post", True, sql(f"select public.bs_report('{p1}', 'spam')", A))
test("Cause de signalement inventée", True, sql(f"select public.bs_report('{p1}', 'nimporte')", V))
assert sql(f"select public.bs_report('{p1}', 'harcelement')", V)[0]
test("Le post signalé disparaît pour celui qui signale", True, sql(f"select count(*) from public.bs_feed() where id='{p1}'", V), lambda o: o == '1')
assert sql(f"select public.bs_report('{p1}', 'harcelement')", W)[0]
test("Encore visible pour les autres après 2 signalements", False, sql(f"select count(*) from public.bs_feed() where id='{p1}'", X), lambda o: o == '1')
assert sql(f"select public.bs_report('{p1}', 'haine')", AD)[0]
test("Caché pour tout l'espace après 3 signalements", True, sql(f"select count(*) from public.bs_feed() where id='{p1}'", X), lambda o: o == '1')
test("L'auteur voit encore son post caché", False, sql(f"select count(*) from public.bs_my_posts() where id='{p1}'", A), lambda o: o == '1')
test("Liste des signalements pour un non-admin (vide)", True, sql("select count(*) from public.bs_admin_reports()", A), lambda o: o != '0')
test("L'admin voit le post signalé et son auteur", False, sql(f"select author_pseudo from public.bs_admin_reports() where post_id='{p1}'", AD), lambda o: o.startswith('a_'))
test("Un non-admin supprime un post", True, sql(f"select public.bs_admin_post('{pm}', 'delete'); select count(*) from public.bs_feed() where id='{pm}'", V), lambda o: True)
test("Un non-admin lit les posts d'un auteur", True, sql(f"select count(*) from public.bs_admin_author_posts('{A}')", V), lambda o: o != '0')

# ---- Expiration et nettoyage ----
admin(f"update public.bs_posts set expires_at = now() - interval '1 minute' where author in ('{A}','{M}')")
test("Post expiré encore dans le fil", True, sql(f"select count(*) from public.bs_feed() where id='{pm}'", Y), lambda o: o == '1')
admin("select public.bs_cleanup()")
test("Post expiré non signalé supprimé par le nettoyage", False, admin(f"select count(*) from public.bs_posts where id='{pm}'"), lambda o: o == '0')
test("Post expiré mais signalé gardé pour l'admin", False, admin(f"select count(*) from public.bs_posts where id='{p1}'"), lambda o: o == '1')
test("Admin : supprimer le post signalé (attendu)", False, sql(f"select public.bs_admin_post('{p1}', 'delete')", AD))
test("Plus aucun post signalé en attente", False, sql("select count(*) from public.bs_admin_reports()", AD), lambda o: o == '0')

# ---- Connexions ----
test("Enregistrer sa connexion (attendu)", False, sql("select public.bs_touch()", A))
test("Lire les connexions des autres", True, sql("select count(*) from public.bs_connexions", AD))

w = max(len(r[0]) for r in results)
for n, good, s, out in results: print(('✅' if good else '❌'), n.ljust(w), s, '' if good else out)
print(f"\n{sum(r[1] for r in results)} / {len(results)} réussies")

# ---- Suppression de compte ----
r2 = []
ok, out = sql("select public.bs_delete_me()", X)
print(('✅' if ok and admin(f"select count(*) from auth.users where id='{X}'")[1] == '0' else '❌'), "Supprimer son propre compte")
print(('✅' if not sql("select public.bs_delete_me()", AD)[0] else '❌'), "Le compte admin ne peut pas se supprimer depuis l'app")
