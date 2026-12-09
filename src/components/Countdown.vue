<script setup>
// Décompte jours / heures / minutes / secondes jusqu'à une date
import { computed } from 'vue'
import { remaining, pad } from '../lib/transition'

const props = defineProps({ to: { type: Date, required: true }, big: Boolean })
const r = computed(() => remaining(props.to))
const parts = computed(() => [
  ...(r.value.d ? [{ v: r.value.d, l: r.value.d > 1 ? 'jours' : 'jour' }] : []),
  { v: pad(r.value.h), l: 'h' },
  { v: pad(r.value.m), l: 'min' },
  { v: pad(r.value.s), l: 's' },
])
</script>

<template>
  <div class="cd" :class="{ big }" role="timer" aria-live="off">
    <span v-for="p in parts" :key="p.l" class="part"><b>{{ p.v }}</b><small>{{ p.l }}</small></span>
  </div>
</template>

<style scoped>
.cd { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.part { display: flex; flex-direction: column; align-items: center; min-width: 58px; padding: 10px 8px; border-radius: 14px; background: var(--bg); }
.part b { font-size: 28px; font-weight: 600; letter-spacing: -0.02em; line-height: 1; }
.part small { margin-top: 4px; font-size: 12px; color: var(--muted); }
.big .part { min-width: 76px; padding: 14px 10px; }
.big .part b { font-size: 44px; }
</style>
