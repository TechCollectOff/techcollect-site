<script setup>
// Jusqu'au 10 décembre 2026 à 00:00 : TechCollect. Ensuite : la page Backspace, à la même adresse.
import { isClosed } from './lib/transition'
import TechCollectApp from './TechCollectApp.vue'
import BackspaceLanding from './views/BackspaceLanding.vue'
</script>

<template>
  <BackspaceLanding v-if="isClosed" />
  <TechCollectApp v-else />
</template>
