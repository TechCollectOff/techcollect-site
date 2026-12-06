import subprocess, uuid
DB=['psql','-h','/tmp','-p','5433','-U','postgres','-d','tc','-At','-q','-v','ON_ERROR_STOP=1']
def sql(q, user=None, role='authenticated'):
    pre = '' if user is None and role is None else (f"set role {role}; " + (f"set request.jwt.claim.sub = '{user}'; " if user else "set request.jwt.claim.sub = ''; "))
    r = subprocess.run(DB + ['-c', pre + q], capture_output=True, text=True)
    return (r.returncode == 0, (r.stdout.strip() or r.stderr.strip().split('\n')[0]))
def admin(q): return sql(q, None, None)

ids = {k: str(uuid.uuid4()) for k in ['ADMIN','A','V','M','M2','M3','M4','M5']}
ages = {'ADMIN':34,'A':30,'V':40,'M':14,'M2':15,'M3':13,'M4':16,'M5':12}
for k,i in ids.items():
    ok,out = admin(f"""insert into auth.users (id,email,raw_user_meta_data) values ('{i}','{k.lower()}@ex.fr','{{"pseudo":"{k.lower()}_user","age":{ages[k]}}}')""")
    assert ok, out
admin(f"update public.profiles set is_admin = true where id = '{ids['ADMIN']}'")
A,V,M,M2,AD = ids['A'],ids['V'],ids['M'],ids['M2'],ids['ADMIN']

# Données de la victime et des mineurs (créées « par eux-mêmes »)
assert sql(f"insert into public.devices (category,brand,model,condition,visibility,photo_path) values ('iphone','Apple','iPhone 4','bon','grenier','{V}/secret.jpg')", V)[0]
admin(f"insert into storage.objects (bucket_id,name,owner) values ('photos','{V}/secret.jpg','{V}')")
assert sql(f"insert into public.devices (category,brand,model,condition,visibility) values ('console','Sega','Dreamcast','bon','garage')", V)[0]
assert sql(f"insert into public.devices (category,brand,model,condition,visibility) values ('ipod','Apple','iPod nano','bon','brocante')", M)[0]
assert sql(f"insert into public.devices (category,brand,model,condition,visibility) values ('console','Nintendo','GameCube','bon','brocante')", V)[0]
mdev = admin(f"select id from public.devices where user_id='{M}'")[1]
vbroc = admin(f"select id from public.devices where user_id='{V}' and visibility='brocante'")[1]
vgarage = admin(f"select id from public.devices where user_id='{V}' and visibility='garage'")[1]
assert sql(f"insert into public.likes (device_id) values ('{mdev}')", M2)[0]

results=[]
def test(name, expect_blocked, res, check=None):
    ok,out = res
    blocked = (not ok) or (check is not None and not check(out))
    results.append((name, blocked == expect_blocked, 'bloqué' if blocked else 'autorisé', out[:90]))

# ---- Photos ----
test("Pointer une fiche vers la photo privée d'un autre", True,
     sql(f"insert into public.devices (category,brand,model,condition,visibility,photo_path) values ('iphone','x','x','bon','brocante','{V}/secret.jpg')", A))
test("Lire la photo du grenier d'un autre", True, sql(f"select count(*) from storage.objects where name='{V}/secret.jpg'", A), lambda o: o=='1')
test("Envoyer un fichier dans le dossier d'un autre", True, sql(f"insert into storage.objects (bucket_id,name) values ('photos','{V}/pirate.jpg')", A))
test("Chemin de photo avec « .. »", True, sql(f"insert into public.devices (category,brand,model,condition,photo_path) values ('iphone','x','x','bon','{A}/../{V}/secret.jpg')", A))
# ---- Profils ----
test("Lire l'âge (birth_year) des autres", True, sql("select birth_year from public.profiles", A))
test("Lire le rôle admin des autres", True, sql("select is_admin from public.profiles", A))
test("Se donner le rôle admin", True, sql(f"update public.profiles set is_admin = true where id='{A}'", A))
test("Changer son pseudo", True, sql(f"update public.profiles set pseudo='admin' where id='{A}'", A))
test("Changer son âge une fois renseigné", True, sql(f"update public.profiles set birth_year=2015 where id='{A}'", A))
test("Lire son propre profil via my_profile()", False, sql("select * from public.my_profile()", A), lambda o: 'a_user' in o)
# ---- Espaces d'âge ----
test("Adulte qui voit le pseudo d'un mineur", True, sql(f"select count(*) from public.profiles where id='{M}'", A), lambda o: o=='1')
test("Adulte qui voit la brocante d'un mineur", True, sql(f"select count(*) from public.devices where user_id='{M}'", A), lambda o: o=='1')
test("Mineur qui voit la brocante d'un adulte", True, sql(f"select count(*) from public.devices where user_id='{V}'", M), lambda o: o=='1')
test("Mineur qui voit la brocante d'un autre mineur", False, sql(f"select count(*) from public.devices where user_id='{M}'", M2), lambda o: o=='1')
test("Adulte qui lit les likes de mineurs", True, sql(f"select count(*) from public.likes where device_id='{mdev}'", A), lambda o: o=='1')
test("Interroger le groupe d'âge de n'importe qui", True, sql(f"select public.age_group('{M}')", A))
test("Demande d'ami adulte -> mineur", True, sql(f"insert into public.friendships (addressee) values ('{M}')", A))
# ---- Visibilité ----
test("Voir le garage d'un non-ami", True, sql(f"select count(*) from public.devices where id='{vgarage}'", A), lambda o: o=='1')
test("Voir la brocante d'un adulte (attendu)", False, sql(f"select count(*) from public.devices where id='{vbroc}'", A), lambda o: o=='1')
test("Accès sans être connecté (anon) aux appareils", True, sql("select count(*) from public.devices", None, 'anon'))
# ---- Amitiés ----
test("Créer directement une amitié acceptée", True, sql(f"insert into public.friendships (addressee,status) values ('{V}','accepted')", A))
assert sql(f"insert into public.friendships (addressee) values ('{A}')", V)[0]   # V demande A
fid = admin(f"select id from public.friendships where requester='{V}' and addressee='{A}'")[1]
test("Détourner une demande reçue (changer le demandeur)", True, sql(f"update public.friendships set requester='{AD}', status='accepted' where id='{fid}'", A))
test("Accepter une demande reçue (attendu)", False, sql(f"update public.friendships set status='accepted' where id='{fid}'", A))
test("Voir le garage d'un ami (attendu)", False, sql(f"select count(*) from public.devices where id='{vgarage}'", A), lambda o: o=='1')
# ---- Messages ----
test("Écrire à un non-ami", True, sql(f"insert into public.messages (recipient, body) values ('{M}','salut')", A))
test("Écrire en se faisant passer pour un autre", True, sql(f"insert into public.messages (sender, recipient, body) values ('{V}','{A}','faux')", A))
admin(f"insert into public.friendships (requester,addressee,status) values ('{AD}','{M}','accepted')")
test("Admin qui écrit à un mineur (même « ami »)", True, sql(f"insert into public.messages (recipient, body) values ('{M}','x')", AD))
assert sql(f"insert into public.messages (recipient, body) values ('{V}','coucou')", A)[0]
test("Lire les messages destinés à quelqu'un d'autre", True, sql("select count(*) from public.messages", M2), lambda o: o!='0')
test("Spam : 40 messages en une minute", True, sql(f"do $$ begin for i in 1..40 loop insert into public.messages (recipient, body) values ('{V}','spam'); end loop; end $$", A))
# ---- Données falsifiées ----
test("Prix estimé délirant", True, sql("insert into public.devices (category,brand,model,condition,estimated_price) values ('iphone','x','x','bon',99999999)", A))
test("État inventé", True, sql("insert into public.devices (category,brand,model,condition) values ('iphone','x','x','neuf-de-ouf')", A))
test("Rareté au-delà de 100", True, sql("insert into public.devices (category,brand,model,condition,rarity_score) values ('iphone','x','x','bon',250)", A))
test("Inventer des jours de connexion", True, sql("insert into public.app_opens (day) values ('2020-01-01')", A))
test("Historique sur l'appareil d'un autre", True, sql(f"insert into public.device_events (device_id,type) values ('{vbroc}','other')", A))
test("Modifier l'appareil d'un autre", True, sql(f"update public.devices set model='pwned' where id='{vbroc}' returning id", A), lambda o: o != '')
test("Supprimer l'appareil d'un autre", True, sql(f"delete from public.devices where id='{vbroc}' returning id", A), lambda o: o != '')
# ---- Signalements (espace moins de 18 ans) ----
test("Adulte qui envoie un signalement", True, sql(f"insert into public.reports (target_user, reason) values ('{V}','harcelement')", A))
test("Mineur qui signale un adulte (autre espace)", True, sql(f"insert into public.reports (target_user, reason) values ('{A}','adulte')", M2))
test("Signalement avec une cause inventée", True, sql(f"insert into public.reports (target_user, reason) values ('{M}','nimportequoi')", M2))
test("Signalement au nom d'un autre enfant", True, sql(f"insert into public.reports (reporter, target_user, reason) values ('{M}','{M}','violence')", M2))
test("Signalement déjà « traité » à la création", True, sql(f"insert into public.reports (target_user, reason, status) values ('{M}','violence','done')", M2))
test("Mineur qui signale un post d'un mineur (attendu)", False, sql(f"insert into public.reports (target_user, device_id, reason) values ('{M}','{mdev}','violence')", M2))
test("Le post signalé disparaît pour l'enfant qui l'a signalé", False, sql(f"select count(*) from public.devices where id='{mdev}'", M2), lambda o: o=='0')
test("Signaler deux fois le même post", True, admin(f"set role authenticated; set request.jwt.claim.sub='{M2}'; insert into public.reports (target_user, device_id, reason) select '{M}', '{mdev}', 'danger'"))
test("Post visible pour les autres enfants après 1 signalement", False, sql(f"select count(*) from public.devices where id='{mdev}'", ids['M5']), lambda o: o=='1')
sql(f"insert into public.reports (target_user, device_id, reason) values ('{M}','{mdev}','violence')", ids['M3'])
sql(f"insert into public.reports (target_user, device_id, reason) values ('{M}','{mdev}','violence')", ids['M4'])
test("Post masqué pour tout l'espace après 3 signalements", False, sql(f"select count(*) from public.devices where id='{mdev}'", ids['M5']), lambda o: o=='0')
test("L'auteur du post garde l'accès à son post", False, sql(f"select count(*) from public.devices where id='{mdev}'", M), lambda o: o=='1')
test("Lire les signalements des autres", True, sql("select count(*) from public.reports", M), lambda o: o!='0')
test("Mineur qui classe un signalement", True, sql("update public.reports set status='done' returning id", M2), lambda o: o != '')
test("Spam : 30 signalements en un jour", True, sql(f"do $$ begin for i in 1..30 loop insert into public.reports (target_user, reason) values ('{M}','autre'); end loop; end $$", M2))
test("Admin qui lit les signalements (attendu)", False, sql("select count(*) from public.reports", AD), lambda o: o!='0')
test("Admin qui classe un signalement (attendu)", False, sql("update public.reports set status='done' returning id", AD), lambda o: o != '')
test("Compteur admin interrogé par un non-admin", True, sql("select public.admin_open_reports()", A), lambda o: o!='0')
# ---- Administration ----
test("Bannir quelqu'un sans être admin", True, sql(f"select public.admin_ban('{V}','test')", A))
test("Lister les comptes sans être admin", True, sql("select count(*) from public.admin_users()", A), lambda o: o!='0')
test("Lire le registre des bans sans être admin", True, sql("select count(*) from public.bans", A), lambda o: o!='0')
test("Admin qui voit le garage des autres", True, sql(f"select count(*) from public.devices where id='{vgarage}'", AD), lambda o: o=='1')
test("Admin qui voit la brocante d'un mineur (modération, attendu)", False, sql(f"select count(*) from public.devices where id='{mdev}'", AD), lambda o: o=='1')
test("Admin qui bannit un autre admin", True, sql(f"select public.admin_ban('{AD}','x')", AD))
test("Bannissement par l'admin (attendu)", False, sql(f"select public.admin_ban('{V}','Arnaque')", AD))
test("Données du banni supprimées", False, admin(f"select count(*) from public.devices where user_id='{V}'"), lambda o: o=='0')
test("Message de ban lisible sans connexion (attendu)", False, sql(f"select message from public.ban_notice('{V}', null)", None, 'anon'), lambda o: o=='Arnaque')
test("Réinscription avec le même mail (attendu)", False, admin(f"""insert into auth.users (email,raw_user_meta_data) values ('v@ex.fr','{{"pseudo":"v_new","age":40}}')"""))
test("Plus d'écran de ban après réinscription", False, sql("select count(*) from public.ban_notice(null, 'v@ex.fr')", None, 'anon'), lambda o: o=='0')

w = max(len(r[0]) for r in results)
for name, good, state, out in results:
    print(f"{'✅' if good else '❌'} {name.ljust(w)}  {state}")
print(f"\n{sum(r[1] for r in results)}/{len(results)} conformes")
for name, good, state, out in results:
    if not good: print('DÉTAIL', name, '->', out)
