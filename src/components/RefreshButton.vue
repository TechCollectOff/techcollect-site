<script setup>
import { ui } from '../lib/prefs'
import { auth, checkBan } from '../lib/auth'
import { loadRelations } from '../lib/social'
import { syncInbox } from '../lib/messages'

// Une nouvelle version du site a-t-elle été publiée ? (compare le script principal de index.html)
async function newVersionAvailable() {
  try {
    const current = document.querySelector('script[type="module"][src]')?.getAttribute('src')
    if (!current) return false
    const html = await (await fetch('./index.html', { cache: 'no-store' })).text()
    return !html.includes(current)
  } catch { return false }
}

async function refresh() {
  if (ui.refreshing) return
  ui.refreshing = true
  const started = Date.now()
  if (await newVersionAvailable()) { location.reload(); return }
  if (auth.session) {
    if (await checkBan()) { ui.refreshing = false; return }
    loadRelations().catch(() => {})
    syncInbox().catch(() => {})
  }
  ui.refreshKey++ // recharge la page affichée et ses données
  setTimeout(() => (ui.refreshing = false), Math.max(0, 650 - (Date.now() - started)))
}
</script>

<template>
  <button class="refresh" :class="{ spin: ui.refreshing }" title="Rafraîchir" aria-label="Rafraîchir" @click="refresh">
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M20 11.5a8 8 0 1 1-2.6-5.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      <path d="M20.5 3.5v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
</template>

<style scoped>
.refresh {
  flex-shrink: 0; width: 38px; height: 38px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  color: var(--text); cursor: pointer; padding: 0;
  background: var(--chip); border: 1px solid var(--line);
  box-shadow: var(--btn-shadow);
  backdrop-filter: var(--glass-filter);
  transition: transform 0.15s ease;
}
.refresh:active { transform: scale(0.92); }
.spin svg { animation: spin 0.65s cubic-bezier(0.4, 0.1, 0.3, 1); }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
