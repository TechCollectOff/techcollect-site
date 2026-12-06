<script setup>
import { computed } from 'vue'
const props = defineProps({ name: { type: String, default: '?' }, size: { type: Number, default: 40 } })
const hue = computed(() => [...(props.name || '?')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7))
</script>

<template>
  <span class="av" :style="{ width: size + 'px', height: size + 'px', fontSize: size * 0.45 + 'px', background: `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 50) % 360} 70% 45%))` }">
    {{ (name || '?').charAt(0).toUpperCase() }}
  </span>
</template>

<style scoped>
.av { display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; color: #fff; font-weight: 800; flex-shrink: 0; }
</style>
