<script setup>
// Affiché à la place de l'Étagère, de la Brocante et du Cercle tant que l'âge n'est pas vérifié
import { useRouter } from 'vue-router'
const router = useRouter()
</script>

<template>
  <div class="lock">
    <section class="hero">
      <span class="ic">🔒</span>
      <h1>Vérifie ton âge</h1>
      <p>L'Étagère, la Brocante et le Cercle social s'ouvrent une fois ton âge confirmé.</p>
      <div class="actions">
        <button class="btn primary" @click="router.push('/verifier')">Vérifier mon âge</button>
        <button class="btn ghost" @click="router.push('/')">Ma collection</button>
      </div>
    </section>
    <p class="why muted">Pas besoin de pièce d'identité : un parent peut confirmer par mail, ou des amis déjà vérifiés peuvent te parrainer. C'est ce qui garde les moins de 18 ans et les adultes chacun dans leur espace.</p>
  </div>
</template>

<style scoped>
.lock { max-width: 640px; margin: 0 auto; padding: 40px 20px; text-align: center; }
.ic { font-size: 52px; }
.why { margin-top: 24px; font-size: 15px; line-height: 1.5; }
</style>
