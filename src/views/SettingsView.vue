<script setup>
import { useRouter } from 'vue-router'
import { auth, signOut, isMinor } from '../lib/auth'
import { prefs, canRefract } from '../lib/prefs'
import RefreshButton from '../components/RefreshButton.vue'
import GlassToggle from '../components/GlassToggle.vue'
import Avatar from '../components/Avatar.vue'

const router = useRouter()
</script>

<template>
  <div class="page">
    <header class="topbar">
      <span class="title">⚙️ Réglages</span>
      <RefreshButton />
    </header>

    <main class="content">
      <section class="card account">
        <Avatar :name="auth.pseudo" :size="52" />
        <div class="grow">
          <strong>{{ auth.pseudo }}</strong>
          <span class="muted">{{ isMinor() ? 'Espace moins de 18 ans' : 'Espace 18 ans et plus' }}</span>
        </div>
      </section>

      <h2>Apparence</h2>
      <section class="card group">
        <div class="row">
          <span class="ic">🌙</span>
          <div class="grow"><strong>Mode sombre</strong></div>
          <GlassToggle v-model="prefs.dark" label="Mode sombre" />
        </div>
        <div class="row">
          <span class="ic">💧</span>
          <div class="grow">
            <strong>Réduire la transparence et les réfractions</strong>
            <small class="muted">Désactivé : effet verre liquide, réfractions et animations entre les pages. Activé : tout devient opaque et plus simple à lire.</small>
          </div>
          <GlassToggle v-model="prefs.reduceGlass" label="Réduire la transparence et les réfractions" />
        </div>
        <p v-if="!canRefract && !prefs.reduceGlass" class="note muted">
          Sur ce navigateur, la réfraction de l'arrière-plan n'est pas possible pour un site web : TechCollect garde le flou, les reflets et la lentille de la barre d'onglets.
          La réfraction complète fonctionne sur Chrome, Edge et Android.
        </p>
      </section>

      <h2>Compte</h2>
      <section class="card group">
        <button class="row link" @click="router.push('/confidentialite')"><span class="ic">🔒</span><span class="grow">Confidentialité</span><span class="chev">›</span></button>
        <button v-if="auth.isAdmin" class="row link" @click="router.push('/admin')"><span class="ic">🛡️</span><span class="grow">Administration</span><span class="chev">›</span></button>
        <button class="row link danger" @click="signOut"><span class="ic">⏻</span><span class="grow">Se déconnecter</span></button>
      </section>
    </main>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 20px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; font-size: 1.25rem; flex: 1; }
.content { max-width: 640px; margin: 0 auto; padding: 16px 16px 120px; display: flex; flex-direction: column; gap: 10px; }
h2 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin: 14px 6px 0; }
.account { display: flex; align-items: center; gap: 14px; }
.grow { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.group { padding: 4px 16px; }
.row { display: flex; align-items: center; gap: 12px; padding: 13px 0; border-bottom: 1px solid var(--line-soft); width: 100%; }
.row:last-of-type { border-bottom: 0; }
.row small { font-size: 0.8rem; line-height: 1.35; }
.ic { width: 30px; height: 30px; border-radius: 9px; display: flex; align-items: center; justify-content: center; background: var(--bg); font-size: 1rem; flex-shrink: 0; }
.link { background: none; border: 0; border-bottom: 1px solid var(--line-soft); color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.link.danger { color: var(--danger); }
.chev { color: var(--muted); font-size: 1.3rem; }
.note { font-size: 0.8rem; line-height: 1.4; margin: 0 0 12px; }
</style>
