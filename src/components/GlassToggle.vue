<script setup>
// Interrupteur façon iOS ; le bouton devient une petite lentille de verre pendant qu'on le touche
const model = defineModel({ type: Boolean })
defineProps({ label: { type: String, default: '' } })
</script>

<template>
  <button type="button" role="switch" class="toggle" :class="{ on: model }" :aria-checked="model" :aria-label="label" @click="model = !model">
    <span class="knob" />
  </button>
</template>

<style scoped>
.toggle {
  position: relative; flex-shrink: 0; width: 56px; height: 32px; border-radius: 99px; padding: 0; cursor: pointer;
  border: 1px solid var(--line); background: var(--toggle-off);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.12);
  transition: background 0.25s ease;
}
.toggle.on { background: var(--accent); border-color: transparent; }
.knob {
  position: absolute; top: 2px; left: 2px; width: 38px; height: 26px; border-radius: 99px;
  background: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2), inset 0 0 0 0.5px rgba(0, 0, 0, 0.04);
  transition: transform 0.32s cubic-bezier(0.3, 1.4, 0.5, 1), background 0.2s, box-shadow 0.2s, width 0.2s;
}
.toggle.on .knob { transform: translateX(14px); }
/* Pendant l'appui : la pastille gonfle et devient transparente, comme une goutte de verre */
html:not(.opaque) .toggle:active .knob {
  background: rgba(255, 255, 255, 0.25);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.9), inset 0 -3px 6px rgba(255, 255, 255, 0.35), 0 4px 12px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(1px) saturate(160%);
  transform: scale(1.18);
}
html:not(.opaque) .toggle.on:active .knob { transform: translateX(14px) scale(1.18); }
</style>
