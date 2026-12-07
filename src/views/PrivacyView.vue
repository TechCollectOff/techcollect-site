<script setup>
import { useRouter } from 'vue-router'
import { auth } from '../lib/auth'
const router = useRouter()
</script>

<template>
  <div class="page">
    <header class="topbar">
      <button class="btn ghost small" @click="auth.session ? router.push('/') : router.push('/connexion')">←</button>
      <span class="title">🔒 Confidentialité</span>
    </header>

    <main class="content">
      <section class="card hero" data-zone="minimum">
        <span class="big">🛡️</span>
        <h1>TechCollect ne collecte que le strict nécessaire</h1>
        <ul class="pills">
          <li>✉️ Ton mail reste privé</li>
          <li>🚫 Rien n'est revendu</li>
          <li>📵 Aucune pub, aucun traceur</li>
        </ul>
      </section>

      <section class="card" data-zone="collecte">
        <h2>Ce que TechCollect enregistre</h2>
        <dl>
          <dt>✉️ Ton adresse mail</dt><dd>Uniquement pour te connecter. Jamais affichée, jamais partagée.</dd>
          <dt>🏷️ Ton pseudo</dt><dd>Ton nom dans l'app, visible par les collectionneurs de ton espace.</dd>
          <dt>🎂 Ton âge</dt><dd>Seulement pour te placer dans le bon espace (moins de 18 ans ou adultes). Invisible pour les autres.</dd>
          <dt>📦 Tes appareils et photos</dt><dd>Visibles selon ton choix : au grenier (personne), au garage (tes amis), en brocante (ton espace).</dd>
          <dt>📅 Tes jours de connexion</dt><dd>Pour ton WrappedUp du mois, visibles par toi seul.</dd>
          <dt>💬 Tes messages</dt><dd>Chiffrés de bout en bout et conservés uniquement sur ton appareil. Exception : si un membre de moins de 18 ans appuie sur <b>SOS</b>, il transmet lui-même la conversation au modérateur, qui la conserve pour pouvoir la remettre aux autorités si nécessaire.</dd>
          <dt>🎬 Tes vidéos de l'Étagère</dt><dd>Visibles par les membres de ton espace. Tu peux les supprimer à tout moment.</dd>
          <dt>🌐 Ta dernière connexion</dt><dd>Ton adresse IP et un identifiant aléatoire de ton appareil (pas une empreinte, pas un traceur). Ils servent uniquement à bloquer quelqu'un qui met en danger d'autres membres. Personne ne peut les consulter, pas même le modérateur.</dd>
        </dl>
      </section>

      <section class="card" data-zone="jamais">
        <h2>Ce que TechCollect ne fera jamais</h2>
        <ul class="list">
          <li>❌ Vendre, louer ou partager tes données.</li>
          <li>❌ Afficher de la publicité ou utiliser des traceurs.</li>
          <li data-zone="identifiants">❌ Te demander tes identifiants sur un site externe, par mail ou par message. Ton mot de passe ne se tape que sur <b>techcollectoff.github.io</b>.</li>
        </ul>
      </section>

      <section class="card tips" data-zone="conseils">
        <h2>Nos recommandations</h2>
        <ul class="list">
          <li>⚠️ Ne publie jamais d'informations personnelles : adresse, téléphone, nom complet, photo de papiers, numéro de série complet.</li>
          <li>🔑 Ne partage jamais tes identifiants, même avec un ami ou quelqu'un qui dit faire partie de TechCollect.</li>
          <li>🔎 Vérifie toujours l'adresse du site avant de te connecter.</li>
        </ul>
      </section>

      <p class="muted foot">Les données sont hébergées par Supabase, le site par GitHub Pages.</p>
    </main>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; }
.content { max-width: 640px; margin: 0 auto; padding: 16px 16px 48px; display: flex; flex-direction: column; gap: 14px; }
.hero { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.big { font-size: 3rem; }
h1 { margin: 0; font-size: 1.45rem; letter-spacing: -0.02em; }
h2 { margin: 0 0 10px; font-size: 1.05rem; }
.pills { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.pills li { background: var(--chip); border: 1px solid var(--line); border-radius: 99px; padding: 6px 12px; font-size: 0.88rem; font-weight: 600; }
dl { display: grid; grid-template-columns: 1fr; gap: 4px; margin: 0; }
dt { font-weight: 700; margin-top: 8px; }
dd { margin: 0; color: var(--muted); font-size: 0.92rem; }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; font-size: 0.95rem; line-height: 1.45; }
.tips { background: rgba(255, 204, 0, 0.14); }
.foot { text-align: center; font-size: 0.82rem; }
</style>
