<script setup>
import { VISIBILITY } from '../data/catalog'
defineProps({ modelValue: { type: String, default: 'garage' } })
defineEmits(['update:modelValue'])
</script>

<template>
  <div class="vis">
    <button v-for="(v, k) in VISIBILITY" :key="k" type="button" :class="{ on: modelValue === k }" @click="$emit('update:modelValue', k)">
      <span class="i">{{ v.icon }}</span>
      <strong>{{ v.label }}</strong>
      <small>{{ v.hint }}</small>
    </button>
  </div>
</template>

<style scoped>
.vis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.vis button {
  display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; cursor: pointer;
  background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 10px 6px; color: var(--text); font: inherit;
}
.vis button.on { border-color: var(--accent); background: var(--accent-soft); }
.i { font-size: 1.5rem; }
strong { font-size: 0.85rem; }
small { font-size: 0.72rem; color: var(--muted); }
</style>
