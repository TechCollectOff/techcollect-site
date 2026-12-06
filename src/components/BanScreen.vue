<script setup>
import { useRouter } from 'vue-router'
import { auth, leaveBanScreen } from '../lib/auth'

const router = useRouter()
const date = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

function restart() {
  leaveBanScreen()
  router.replace('/connexion')
}
</script>

<template>
  <main class="ban">
    <div class="card box">
      <span class="icon">🚫</span>
      <h1>Ton compte a été banni</h1>
      <p class="muted">Le {{ date(auth.ban.banned_at) }}, par l'administration de TechCollect.</p>

      <blockquote>
        <span class="label">Message de l'administrateur</span>
        <p>{{ auth.ban.message }}</p>
      </blockquote>

      <p class="info">
        Ta collection, tes photos, tes publications en brocante, tes amis et tes messages ont été supprimés.
      </p>
      <p class="info">
        Tu peux créer un nouveau compte, même avec la même adresse mail, à condition de respecter les règles de la communauté.
      </p>

      <button class="btn primary" @click="restart">Créer un nouveau compte</button>
    </div>
  </main>
</template>

<style scoped>
.ban { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 24px;
  background: radial-gradient(800px 600px at 50% 0%, rgba(255, 59, 48, 0.18), transparent 60%), var(--bg); }
.box { max-width: 440px; width: 100%; text-align: center; display: flex; flex-direction: column; gap: 12px; padding: 28px 22px; border-color: rgba(255, 59, 48, 0.4); }
.icon { font-size: 3.5rem; }
h1 { margin: 0; font-size: 1.5rem; }
.muted { margin: 0; font-size: 0.88rem; }
blockquote { margin: 8px 0; padding: 14px 16px; text-align: left; background: rgba(255, 59, 48, 0.08); border-left: 4px solid var(--danger); border-radius: 10px; }
.label { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--danger); }
blockquote p { margin: 6px 0 0; white-space: pre-wrap; line-height: 1.45; }
.info { margin: 0; font-size: 0.9rem; line-height: 1.45; color: var(--muted); }
.btn { margin-top: 8px; }
</style>
