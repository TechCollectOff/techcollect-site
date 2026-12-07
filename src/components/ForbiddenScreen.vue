<script setup>
import { auth } from '../lib/auth'
</script>

<template>
  <main class="wrap">
    <section class="card box">
      <span class="big">⛔</span>
      <h1>Accès interdit</h1>
      <p>Cette connexion ou cet appareil a été bloqué par la modération de TechCollect, à la suite d'un comportement qui a mis en danger d'autres membres.</p>
      <p v-if="auth.ban?.message" class="msg">« {{ auth.ban.message }} »</p>
      <p class="muted small">Si tu penses qu'il s'agit d'une erreur (par exemple une connexion partagée à l'école), demande à un adulte de contacter la modération.</p>
    </section>
  </main>
</template>

<style scoped>
.wrap { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 20px; }
.box { max-width: 440px; text-align: center; display: flex; flex-direction: column; gap: 12px; }
.big { font-size: 3.4rem; }
h1 { margin: 0; color: var(--danger); }
p { margin: 0; line-height: 1.45; }
.msg { font-style: italic; background: var(--bg); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px; }
.small { font-size: 0.85rem; }
</style>
