import subprocess, uuid
DB=['psql','-h','/tmp','-p','5433','-U','postgres','-d','tc','-At','-q','-v','ON_ERROR_STOP=1']
def sql(q, user=None, role='authenticated'):
    pre = '' if user is None and role is None else (f"set role {role}; " + (f"set request.jwt.claim.sub = '{user}'; " if user else "set request.jwt.claim.sub = ''; "))
    r = subprocess.run(DB + ['-c', pre + q], capture_output=True, text=True)
    return (r.returncode == 0, (r.stdout.strip() or r.stderr.strip().split('\n')[0]))
def admin(q): return sql(q, None, None)

ids = {k: str(uuid.uuid4()) for k in ['ADMIN','A','V','M','M2','M3','M4','M5','M6']}
ages = {'ADMIN':34,'A':30,'V':40,'M':14,'M2':15,'M3':13,'M4':16,'M5':12,'M6':17}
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
# ---- Étagère (vidéos) ----
def sqlh(q, user=None, ip=None, role='authenticated'):
    h = "set request.headers = '" + ('{"x-forwarded-for":"%s, 10.0.0.1"}' % ip if ip else '{}') + "'; "
    pre = f"set role {role}; " + (f"set request.jwt.claim.sub = '{user}'; " if user else "set request.jwt.claim.sub = ''; ")
    r = subprocess.run(DB + ['-c', h + pre + q], capture_output=True, text=True)
    return (r.returncode == 0, (r.stdout.strip() or r.stderr.strip().split('\n')[0]))
M3,M4,M5 = ids['M3'],ids['M4'],ids['M5']
admin(f"""insert into storage.objects (bucket_id,name,owner,metadata) values ('videos','{M}/v1.mp4','{M}','{{"size":6000000}}')""")
ok,_ = sql(f"insert into public.shelf_videos (video_path, caption, duration_s, device_id) values ('{M}/v1.mp4','Mon iPod',42,'{mdev}')", M)
assert ok, _
mvid = admin(f"select id from public.shelf_videos where user_id='{M}'")[1]
test("Fiche de l'objet joint recopiée par la base", False, admin(f"select device_snapshot->>'model' from public.shelf_videos where id='{mvid}'"), lambda o: o=='iPod nano')
test("Mineur qui voit la vidéo d'un autre mineur (attendu)", False, sql(f"select count(*) from public.shelf_videos where id='{mvid}'", M2), lambda o: o=='1')
test("Adulte qui voit la vidéo d'un mineur", True, sql(f"select count(*) from public.shelf_videos where id='{mvid}'", A), lambda o: o=='1')
test("Adulte qui lit le fichier vidéo d'un mineur", True, sql(f"select count(*) from storage.objects where name='{M}/v1.mp4'", A), lambda o: o=='1')
test("Lire les vidéos sans être connecté", True, sql("select count(*) from public.shelf_videos", None, 'anon'), lambda o: o!='0')
test("Vidéo pointant vers le dossier d'un autre", True, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{M}/v1.mp4',10)", M2))
test("Vidéo avec « .. » dans le chemin", True, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{M2}/../{M}/x.mp4',10)", M2))
test("Vidéo de plus de 60 secondes", True, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{M2}/long.mp4',120)", M2))
test("Joindre l'objet d'un autre", True, sql(f"insert into public.shelf_videos (video_path, duration_s, device_id) values ('{M2}/x.mp4',10,'{mdev}')", M2))
test("Fiche d'objet falsifiée", True, sql(f"""insert into public.shelf_videos (video_path, duration_s, device_snapshot) values ('{M2}/y.mp4',10,'{{"model":"iPhone 99","estimated_price":99999}}')""", M2))
test("Envoyer un fichier vidéo dans le dossier d'un autre", True, sql(f"insert into storage.objects (bucket_id,name) values ('videos','{M}/pirate.mp4')", M2))
test("Supprimer la vidéo d'un autre", True, sql(f"delete from public.shelf_videos where id='{mvid}' returning id", M2), lambda o: o != '')
test("Aimer une vidéo d'un autre espace", True, sql(f"insert into public.shelf_likes (video_id) values ('{mvid}')", A))
test("Aimer une vidéo de son espace (attendu)", False, sql(f"insert into public.shelf_likes (video_id) values ('{mvid}')", M2))
for i in range(1,5): admin(f"""insert into storage.objects (bucket_id,name,owner,metadata) values ('videos','{M2}/s{i}.mp4','{M2}','{{"size":1000}}')""")
test("Spam : 4 vidéos en un jour (limite 3)", True, sql(f"do $$ begin for i in 1..4 loop insert into public.shelf_videos (video_path, duration_s) values ('{M2}/s' || i || '.mp4', 5); end loop; end $$", M2))
test("Signaler une vidéo (mineur, attendu)", False, sql(f"insert into public.reports (target_user, video_id, reason) values ('{M}','{mvid}','violence')", M3))
test("La vidéo signalée disparaît pour l'enfant qui l'a signalée", False, sql(f"select count(*) from public.shelf_videos where id='{mvid}'", M3), lambda o: o=='0')
# ---- SOS ----
admin(f"insert into public.friendships (requester,addressee,status) values ('{M4}','{M5}','accepted')")
test("Adulte qui envoie un SOS", True, sql(f"insert into public.sos_alerts (target_user, transcript) values ('{V}','x')", A))
test("SOS d'un mineur contre un adulte (autre espace)", True, sql(f"insert into public.sos_alerts (target_user, transcript) values ('{A}','x')", M5))
test("SOS au nom d'un autre enfant", True, sql(f"insert into public.sos_alerts (reporter, target_user, transcript) values ('{M3}','{M4}','x')", M5))
test("SOS d'un mineur (attendu)", False, sql(f"insert into public.sos_alerts (target_user, transcript) values ('{M4}','[18:02] m4 : donne ton adresse')", M5))
test("Contact coupé automatiquement après le SOS", False, admin(f"select count(*) from public.friendships where '{M5}' in (requester, addressee) and '{M4}' in (requester, addressee)"), lambda o: o=='0')
test("L'autre personne ne peut plus écrire après le SOS", True, sql(f"insert into public.messages (recipient, body) values ('{M5}','re')", M4))
test("Lire les SOS sans être admin", True, sql("select count(*) from public.sos_alerts", M4), lambda o: o!='0')
test("Admin qui lit les SOS (attendu)", False, sql("select count(*) from public.sos_alerts", AD), lambda o: o!='0')
sosid = admin("select id from public.sos_alerts limit 1")[1]
# ---- Messages du modérateur et pause ----
test("Message « modérateur » envoyé par un non-admin", True, sql(f"insert into public.mod_notices (recipient, template) values ('{M5}','soutien')", A))
test("Message libre (hors modèles) envoyé par l'admin", True, sql(f"insert into public.mod_notices (recipient, template) values ('{M5}','viens me voir')", AD))
test("Message de soutien envoyé par l'admin (attendu)", False, sql(f"insert into public.mod_notices (recipient, template, sos_id) values ('{M5}','soutien','{sosid}')", AD))
nid = admin(f"select id from public.mod_notices where recipient='{M5}'")[1]
test("L'enfant répond « oui » (attendu)", False, sql(f"update public.mod_notices set answer='oui', answered_at=now() where id='{nid}' returning id", M5), lambda o: o != '')
test("L'enfant change le texte du message", True, sql(f"update public.mod_notices set template='pause' where id='{nid}'", M5))
test("Lire les messages du modérateur adressés à un autre", True, sql("select count(*) from public.mod_notices", M4), lambda o: o!='0')
test("Mettre quelqu'un en pause sans être admin", True, sql(f"select public.admin_pause('{M5}', 30)", A))
test("Sortir soi-même de sa pause", True, sql(f"update public.profiles set paused_until=null where id='{M5}'", M5))
test("Pause de 30 min par l'admin (attendu)", False, sql(f"select public.admin_pause('{M5}', 30)", AD))
test("La pause apparaît dans son profil", False, sql("select paused_until > now() from public.my_profile()", M5), lambda o: o=='t')
# ---- Bannissement par IP et appareil ----
test("Enregistrer sa connexion (attendu)", False, sqlh("select public.touch_client('appareil-m4-123456')", M4, '203.0.113.7'))
test("Lire les adresses IP des comptes", True, sql("select count(*) from public.account_clients", AD), lambda o: o!='0')
test("Bannir par IP sans être admin", True, sqlh(f"select public.admin_ban_client('{M4}','x')", A, '198.51.100.1'))
M6=ids['M6']
sqlh("select public.touch_client('appareil-admin-0001')", AD, '198.51.100.9')
sqlh("select public.touch_client('appareil-m6-000001')", M6, '198.51.100.9')
test("Ban sur la même connexion que l'admin : appareil bloqué quand même", False, sqlh(f"select public.admin_ban_client('{M6}','test')", AD, '198.51.100.9'), lambda o: 'appareil bloqué' in o and 'non bloquée' in o)
test("… et la connexion de l'admin n'est pas bloquée", False, admin("select count(*) from public.banned_clients where ip='198.51.100.9'"), lambda o: o=='0')
test("L'admin n'est jamais vu comme banni", False, sqlh("select public.client_banned('appareil-admin-0001')", AD, '198.51.100.9'), lambda o: o=='f')
test("Message envoyé à un ami, exactement comme l'app (attendu)", False, sql(f"insert into public.messages (recipient, body) values ('{V}','salut')", A))
test("Ban IP + appareil par l'admin (attendu)", False, sqlh(f"select public.admin_ban_client('{M4}','Harcèlement d''un mineur')", AD, '198.51.100.1'), lambda o: 'connexion bloquée' in o and 'appareil bloqué' in o)
test("Conversation du SOS conservée après le ban", False, admin(f"select target_pseudo from public.sos_alerts where id='{sosid}'"), lambda o: o=='m4_user')
test("Connexion bannie détectée (sans compte)", False, sqlh("select public.client_banned(null)", None, '203.0.113.7', 'anon'), lambda o: o=='t')
test("Appareil banni détecté, même sur une autre IP", False, sqlh("select public.client_banned('appareil-m4-123456')", None, '192.0.2.50', 'anon'), lambda o: o=='t')
admin(f"""insert into auth.users (id,email,raw_user_meta_data) values ('{uuid.uuid4()}','m4bis@ex.fr','{{"pseudo":"m4_bis","age":14}}')""")
M4B=admin("select id from public.profiles where pseudo='m4_bis'")[1]
test("Nouveau compte sur l'appareil banni : repéré aussitôt", False, sqlh("select public.touch_client('appareil-m4-123456')", M4B, '192.0.2.77'), lambda o: o=='t')
test("… et sa nouvelle connexion est bloquée aussi", False, admin("select count(*) from public.banned_clients where ip='192.0.2.77'"), lambda o: o=='1')
test("Requête API depuis une IP bannie", True, sqlh("select public.check_banned_client()", None, '203.0.113.7', 'anon'))
test("L'admin n'est jamais bloqué par un ban IP", False, sqlh("select public.check_banned_client()", AD, '203.0.113.7'))
test("Requête depuis une autre IP (attendu)", False, sqlh("select public.check_banned_client()", None, '192.0.2.50', 'anon'))
test("Liste des bans IP sans être admin", True, sql("select count(*) from public.admin_banned_clients()", A), lambda o: o!='0')
test("IP en clair dans la liste admin", True, sql("select ip_masked from public.admin_banned_clients()", AD), lambda o: '203.0.113.7' in o)
bid = admin("select id from public.banned_clients limit 1")[1]
test("Débloquer une IP sans être admin", True, sql(f"select public.admin_unban_client('{bid}')", A), lambda o: admin(f"select count(*) from public.banned_clients where id='{bid}'")[1]=='0')
# ---- Quotas (010) ----
test("Lire le fichier vidéo sans l'avoir ouvert", True, sql(f"select count(*) from storage.objects where name='{M}/v1.mp4'", M5), lambda o: o=='1')
test("Ouvrir une vidéo de son espace (attendu)", False, sql(f"select public.shelf_open('{mvid}')", M5), lambda o: o=='ok')
test("Lire le fichier après l'avoir ouvert (attendu)", False, sql(f"select count(*) from storage.objects where name='{M}/v1.mp4'", M5), lambda o: o=='1')
test("Adulte qui ouvre la vidéo d'un mineur", True, sql(f"select public.shelf_open('{mvid}')", A), lambda o: o=='ok')
test("Gonfler soi-même le nombre de vues", True, sql(f"insert into public.shelf_views (video_id, user_id) values ('{mvid}','{M2}')", M2))
test("Taille de vidéo falsifiée", True, sql(f"insert into public.shelf_videos (video_path, duration_s, size_bytes) values ('{M2}/s4.mp4',5,1)", M2))
test("Publier sans avoir envoyé le fichier", True, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{M5}/fantome.mp4',5)", M5))
test("Compteur de vues visible (attendu)", False, sql(f"select views from public.shelf_view_counts(array['{mvid}'::uuid])", M2), lambda o: o=='1')
admin("update public.shelf_egress set bytes = 4000::bigint * 1024 * 1024")
test("Plafond mensuel atteint : la vidéo ne se charge plus", False, sql(f"select public.shelf_open('{mvid}')", M2), lambda o: o=='quota')
admin("update public.shelf_egress set bytes = 0")
# Expiration
admin(f"update public.shelf_videos set expires_at = now() - interval '1 minute' where id='{mvid}'")
test("Vidéo expirée invisible après 24 h", False, sql(f"select count(*) from public.shelf_videos where id='{mvid}'", M2), lambda o: o=='0')
admin(f"update storage.objects set created_at = now() - interval '2 hours' where name='{M}/v1.mp4'")
test("Vidéo expirée mais signalée : gardée pour le modérateur", False, sql("select count(*) from public.shelf_cleanup() n", M2) and admin(f"select count(*) from public.shelf_videos where id='{mvid}'"), lambda o: o=='1')
test("… et le modérateur la voit encore (attendu)", False, sql(f"select count(*) from public.shelf_videos where id='{mvid}'", AD), lambda o: o=='1')
admin(f"update public.reports set status='done' where video_id='{mvid}'")
test("Nettoyage : fichier expiré listé pour suppression", False, sql("select string_agg(n, ',') from public.shelf_cleanup() n", M2), lambda o: f'{M}/v1.mp4' in o)
test("Adulte qui récupère la liste des fichiers de mineurs", True, sql("select count(*) from public.shelf_cleanup() n", A), lambda o: o!='0')
test("Adulte qui lit un fichier orphelin de mineur", True, sql(f"select count(*) from storage.objects where bucket_id='videos'", A), lambda o: o!='0')
test("Supprimer le fichier orphelin d'un autre (attendu)", False, sql(f"delete from storage.objects where name='{M}/v1.mp4' returning name", M2), lambda o: o!='')
admin(f"""insert into storage.objects (bucket_id,name,owner,metadata,created_at) values ('videos','{M5}/recent.mp4','{M5}','{{"size":10}}', now())""")
test("Supprimer un fichier en cours d'envoi d'un autre", True, sql(f"delete from storage.objects where name='{M5}/recent.mp4' returning name", M2), lambda o: o!='')
# Budget : les moins vues partent
admin("update public.app_limits set value = 20000000 where key in ('storage_budget','video_budget')")
admin("update public.app_limits set value = 100 where key = 'videos_per_day'")
admin("delete from public.shelf_videos")
vids={}
for i,(u,sz) in enumerate([(M2,8000000),(M3,8000000)]):
    admin(f"""insert into storage.objects (bucket_id,name,owner,metadata) values ('videos','{u}/b{i}.mp4','{u}','{{"size":{sz}}}')""")
    sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{u}/b{i}.mp4',5)", u)
    vids[i]=admin(f"select id from public.shelf_videos where video_path='{u}/b{i}.mp4'")[1]
sql(f"select public.shelf_open('{vids[1]}')", M5)   # la vidéo de M3 est vue, celle de M2 non
admin(f"""insert into storage.objects (bucket_id,name,owner,metadata) values ('videos','{M5}/b9.mp4','{M5}','{{"size":8000000}}')""")
test("Budget plein : nouvelle vidéo acceptée (attendu)", False, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{M5}/b9.mp4',5)", M5))
test("… et la vidéo la moins vue a été supprimée", False, admin(f"select string_agg(video_path, ',' order by video_path) from public.shelf_videos"), lambda o: f'{M2}/b0.mp4' not in o and f'{M3}/b1.mp4' in o and f'{M5}/b9.mp4' in o)
admin(f"""insert into storage.objects (bucket_id,name,owner,metadata) values ('videos','{M5}/huge.mp4','{M5}','{{"size":30000000}}')""")
test("Vidéo de plus de 20 Mo", True, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{M5}/huge.mp4',5)", M5))
admin("update public.app_limits set value = 1000 where key = 'photo_room'")
test("Photo refusée quand le stockage est plein", True, sql(f"insert into storage.objects (bucket_id,name) values ('photos','{M5}/p.jpg')", M5))
admin("update public.app_limits set value = 950 * 1024 * 1024 where key = 'photo_room'")
test("Photo acceptée quand il y a de la place (attendu)", False, sql(f"insert into storage.objects (bucket_id,name) values ('photos','{M5}/p.jpg')", M5))
test("Jauge de stockage sans être admin", True, sql("select count(*) from public.admin_storage()", A), lambda o: o!='0')
test("Jauge de stockage pour l'admin (attendu)", False, sql("select active_videos from public.admin_storage()", AD), lambda o: o=='2')
# ---- Vérification de l'âge et conditions (012) ----
test("Activer la vérification sans être admin", True, sql("select public.admin_set_setting('age_check_enabled','true')", A))
test("Réglage inventé par l'admin", True, sql("select public.admin_set_setting('pirate','true')", AD))
admin(f"insert into public.devices (user_id, category, brand, model, visibility) values ('{V}','phone','Nokia','3310','brocante')")
test("Avant activation : la Brocante est visible (attendu)", False, sql(f"select count(*) from public.devices where user_id='{V}' and visibility='brocante'", A), lambda o: o!='0')
test("Activer la vérification (admin, attendu)", False, sql("select public.admin_set_setting('age_check_enabled','true')", AD))
test("Non vérifié : Brocante des autres invisible", False, sql(f"select count(*) from public.devices where user_id='{V}' and visibility='brocante'", A), lambda o: o=='0')
test("Non vérifié : envoyer une demande d'ami", True, sql(f"insert into public.friendships (requester, addressee, status) values ('{A}','{ids['ADMIN']}','pending')", A))
test("Non vérifié : envoyer un message à un ami", True, sql(f"insert into public.messages (recipient, body) values ('{V}','hey')", A))
admin(f"""insert into storage.objects (bucket_id,name,owner,metadata) values ('videos','{A}/nv.mp4','{A}','{{"size":100}}')""")
test("Non vérifié : publier sur l'Étagère", True, sql(f"insert into public.shelf_videos (video_path, duration_s) values ('{A}/nv.mp4',5)", A))
test("Se déclarer vérifié soi-même", True, sql(f"update public.profiles set age_verified_at = now() where id='{A}'", A))
test("Se vérifier soi-même par l'outil admin", True, sql(f"select public.admin_set_verified('{A}', true)", A))
test("Parrainer sans être vérifié", False, sql(f"select public.vouch_age('{V}')", A), lambda o: 'vérifié' in o and 'parrainer' in o)
# Parrainage adulte : V vérifié par l'admin parraine A (amis)
admin(f"select 1")
sql(f"select public.admin_set_verified('{V}', true)", AD)
test("Parrainage par un compte de moins de 7 jours", False, sql(f"select public.vouch_age('{A}')", V), lambda o: '7 jours' in o)
admin(f"update public.profiles set created_at = now() - interval '30 days' where id in ('{V}','{M2}','{ids['M3']}')")
test("Parrainage entre adultes amis (attendu)", False, sql(f"select public.vouch_age('{A}')", V), lambda o: o=='vérifié')
test("Vérifié : la Brocante revient (attendu)", False, sql(f"select count(*) from public.devices where user_id='{V}' and visibility='brocante'", A), lambda o: o!='0')
test("Parrainer quelqu'un d'un autre espace", False, sql(f"select public.vouch_age('{M}')", V), lambda o: 'espace' in o)
test("Parrainer un non-ami", False, sql(f"select public.vouch_age('{ids['M5']}')", AD), lambda o: 'amis' in o or 'espace' in o)
# Accord parental
test("Créer une demande parentale sans passer par le serveur", True, sql(f"select public.parent_request_create('{ids['M5']}','parent@ex.fr','x')", ids['M5']))
tok='jeton-secret-de-test-123456'
h=admin(f"select encode(extensions.digest('{tok}','sha256'),'hex')")[1]
test("Demande parentale pour un adulte", False, sql(f"select public.parent_request_create('{A}','p@ex.fr','{h}')", None, 'service_role'), lambda o: 'moins de 18' in o)
test("Demande parentale (serveur, attendu)", False, sql(f"select public.parent_request_create('{ids['M5']}','parent@ex.fr','{h}')", None, 'service_role'), lambda o: o=='ok')
test("Lire les demandes parentales des autres", True, sql("select count(*) from public.age_parent_requests", A), lambda o: o!='0')
test("Le parent voit le pseudo de l'enfant (attendu)", False, sql(f"select pseudo from public.parent_request_info('{tok}')", None, 'anon'), lambda o: o=='m5_user')
test("L'enfant confirme lui-même depuis son compte", False, sql(f"select public.parent_request_answer('{tok}', true, 2000)", ids['M5']), lambda o: 'parent' in o)
test("Faux lien parental", False, sql("select public.parent_request_answer('nimportequoi', true, 2013)", None, 'anon'), lambda o: o=='lien invalide')
test("Le parent confirme (année 2013, attendu)", False, sql(f"select public.parent_request_answer('{tok}', true, 2013)", None, 'anon'), lambda o: o=='ok')
test("… l'enfant est vérifié et son année corrigée", False, sql("select age_verified::text || '/' || birth_year from public.my_profile()", ids['M5']), lambda o: o=='true/2013')
test("Réutiliser le lien parental", False, sql(f"select public.parent_request_answer('{tok}', true, 2000)", None, 'anon'), lambda o: o=='déjà traité')
# Parrainage chez les mineurs : 2 parrains
admin(f"insert into public.friendships (requester,addressee,status) values ('{M2}','{ids['M3']}','accepted'),('{ids['M5']}','{ids['M3']}','accepted')")
sql(f"select public.admin_set_verified('{M2}', true)", AD)
admin(f"update public.profiles set created_at = now() - interval '30 days' where id='{ids['M5']}'")
test("Mineur : 1 parrain sur 2", False, sql(f"select public.vouch_age('{ids['M3']}')", M2), lambda o: '1/2' in o)
test("Mineur : 2e parrain, vérifié (attendu)", False, sql(f"select public.vouch_age('{ids['M3']}')", ids['M5']), lambda o: o=='vérifié')
# Conditions
test("Accepter une vieille version des conditions", True, sql("select public.accept_terms(0)", A))
test("Accepter les conditions (attendu)", False, sql("select public.accept_terms(1)", A))
test("Modifier soi-même sa version des conditions", True, sql(f"update public.profiles set terms_version = 99 where id='{A}'", A))
test("Réglages publics lisibles sans compte (attendu)", False, sql("select public.app_settings_public()->>'age_check_enabled'", None, 'anon'), lambda o: o=='true')
sql("select public.admin_set_setting('age_check_enabled','false')", AD)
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
