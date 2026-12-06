<script setup>
import { ref, watchEffect, computed } from 'vue'
import { CATEGORIES, conditionLabel } from '../data/catalog'
import { describeSpecs, brokenParts } from '../lib/describe'
import { photoUrl } from '../lib/devices'

const props = defineProps({ device: { type: Object, required: true } })
defineEmits(['close'])

const url = ref(null)
watchEffect(async () => { url.value = await photoUrl(props.device.photo_path) })

const rows = computed(() => describeSpecs(props.device.specs))
const broken = computed(() => brokenParts(props.device.specs))
const euro = (n) => n == null ? '–' : Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const added = computed(() => new Date(props.device.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))
</script>

<template>
  <div class="overlay" @click.self="$emit('close')">
    <article class="sheet">
      <div class="hero">
        <img v-if="url" :src="url" alt="" />
        <span v-else class="placeholder">{{ CATEGORIES[device.category]?.icon }}</span>
        <button class="close" aria-label="Fermer" @click="$emit('close')">✕</button>
      </div>

      <div class="body">
        <p class="muted cat">{{ CATEGORIES[device.category]?.label }} · ajouté le {{ added }}</p>
        <h2>{{ device.brand }} {{ device.model }}</h2>
        <span v-if="device.status === 'sold'" class="sold">Vendu</span>

        <div class="scores">
          <div><span class="muted">Rareté</span><strong>{{ device.rarity_score ?? '–' }}<small>/100</small></strong></div>
          <div><span class="muted">Valeur estimée</span><strong>{{ euro(device.estimated_price) }}</strong></div>
        </div>

        <dl>
          <dt>État</dt><dd>{{ conditionLabel(device.condition) || '–' }}</dd>
          <template v-for="[k, v] in rows" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template>
          <dt>Hors service</dt>
          <dd :class="broken.length ? 'ko' : 'ok'">{{ broken.length ? broken.join(', ') : 'Rien, tout fonctionne' }}</dd>
        </dl>
      </div>
    </article>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed; inset: 0; z-index: 20; background: rgba(0, 0, 0, 0.65);
  display: flex; align-items: flex-end; justify-content: center;
}
.sheet {
  width: 100%; max-width: 560px; max-height: 92dvh; overflow-y: auto;
  background: var(--panel); border: 1px solid var(--line); border-radius: 20px 20px 0 0;
  padding-bottom: env(safe-area-inset-bottom);
}
@media (min-width: 700px) { .overlay { align-items: center; } .sheet { border-radius: 20px; } }
.hero { position: relative; background: var(--bg); min-height: 140px; display: flex; align-items: center; justify-content: center; }
.hero img { width: 100%; max-height: 360px; object-fit: cover; display: block; }
.placeholder { font-size: 4rem; padding: 30px; }
.close {
  position: absolute; top: 12px; right: 12px; width: 36px; height: 36px; border-radius: 50%;
  border: 0; background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 1rem; cursor: pointer;
}
.body { padding: 18px 20px 24px; }
.cat { margin: 0; font-size: 0.85rem; }
h2 { margin: 4px 0 12px; font-size: 1.4rem; }
.sold { display: inline-block; margin-bottom: 12px; background: rgba(255, 107, 107, 0.12); color: var(--danger); padding: 2px 10px; border-radius: 99px; font-size: 0.8rem; font-weight: 700; }
.scores { display: flex; gap: 12px; margin-bottom: 18px; }
.scores div { flex: 1; display: flex; flex-direction: column; gap: 4px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; }
.scores strong { font-size: 1.3rem; }
.scores small { color: var(--muted); font-size: 0.8rem; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 9px 16px; margin: 0; }
dt { color: var(--muted); }
dd { margin: 0; word-break: break-word; }
.ok { color: var(--accent); }
.ko { color: var(--danger); }
</style>
