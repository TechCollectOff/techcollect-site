<script setup>
import { ref, watchEffect, computed } from 'vue'
import { CATEGORIES, VISIBILITY, conditionLabel } from '../data/catalog'
import { describeSpecs, brokenParts } from '../lib/describe'
import { photoUrl, loadEvents } from '../lib/devices'
import { rarityLabel } from '../lib/valuation'

const props = defineProps({ device: { type: Object, required: true } })
defineEmits(['close'])

const url = ref(null)
const events = ref([])
watchEffect(async () => { url.value = await photoUrl(props.device.photo_path) })
watchEffect(async () => { events.value = props.device.id ? await loadEvents(props.device.id) : [] })

const rows = computed(() => describeSpecs(props.device.specs))
const broken = computed(() => brokenParts(props.device.specs))
const euro = (n) => n == null ? '–' : Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const date = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const EVENT = {
  damage: ['💥', 'Dégâts'], repair: ['🔧', 'Réparation'], battery: ['🔋', 'Batterie'],
  software: ['⬆️', 'Mise à jour logicielle'], sale: ['💸', 'Revente'], other: ['📝', 'Note'],
}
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
        <p class="muted cat">{{ device.category === 'other' ? `✨ ${device.brand}` : CATEGORIES[device.category]?.label }} · ajouté le {{ date(device.created_at) }}</p>
        <h2>{{ device.category === 'other' ? device.model : `${device.brand} ${device.model}` }}</h2>
        <span v-if="device.status === 'sold'" class="sold">Vendu{{ device.specs?.salePrice ? ` ${euro(device.specs.salePrice)}` : '' }}</span>

        <div v-if="device.category !== 'other'" class="scores">
          <div>
            <span class="muted">Rareté</span>
            <strong>{{ device.rarity_score ?? '–' }}<small>/100</small></strong>
            <em v-if="device.rarity_score != null">{{ rarityLabel(device.rarity_score) }}</em>
          </div>
          <div><span class="muted">Valeur estimée</span><strong>{{ euro(device.estimated_price) }}</strong></div>
        </div>

        <slot />

        <dl>
          <dt>Visibilité</dt><dd>{{ VISIBILITY[device.visibility]?.icon }} {{ VISIBILITY[device.visibility]?.label }}</dd>
          <dt>État</dt><dd>{{ conditionLabel(device.condition) || '–' }}</dd>
          <template v-for="[k, v] in rows" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template>
          <template v-if="device.category !== 'other'"><dt>Hors service</dt>
          <dd :class="broken.length ? 'ko' : 'ok'">{{ broken.length ? broken.join(', ') : 'Rien, tout fonctionne' }}</dd></template>
        </dl>

        <section v-if="events.length" class="history">
          <h3>Historique</h3>
          <ol>
            <li v-for="e in events" :key="e.id">
              <span class="ev-icon">{{ EVENT[e.type]?.[0] }}</span>
              <div>
                <strong>{{ EVENT[e.type]?.[1] }}</strong>
                <span class="muted"> · {{ date(e.created_at) }}</span>
                <p v-if="e.description">{{ e.description }}</p>
                <p v-if="e.data?.before && e.data?.after" class="muted small">
                  Valeur {{ euro(e.data.before.price) }} → {{ euro(e.data.after.price) }} · Rareté {{ e.data.before.rarity }} → {{ e.data.after.rarity }}
                </p>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </article>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed; inset: 0; z-index: 20; background: var(--scrim); backdrop-filter: blur(5px);
  display: flex; align-items: flex-end; justify-content: center;
}
.sheet {
  color: var(--text);
  width: 100%; max-width: 560px; max-height: 92dvh; overflow-y: auto;
  background: var(--sheet-bg); border: 1px solid var(--line); border-radius: 28px 28px 0 0;
  backdrop-filter: var(--glass-filter); box-shadow: var(--glass-shadow);
  padding-bottom: env(safe-area-inset-bottom);
}
@media (min-width: 700px) { .overlay { align-items: center; } .sheet { border-radius: 28px; } }
.hero { position: relative; background: linear-gradient(135deg, rgba(52, 199, 89, 0.18), rgba(10, 132, 255, 0.16)); min-height: 140px; display: flex; align-items: center; justify-content: center; }
.hero img { width: 100%; max-height: 360px; object-fit: cover; display: block; }
.placeholder { font-size: 4rem; padding: 30px; }
.close {
  position: absolute; top: 12px; right: 12px; width: 36px; height: 36px; border-radius: 50%;
  border: 1px solid var(--line); background: var(--chip); color: var(--text); font-size: 1rem; cursor: pointer;
  backdrop-filter: blur(5px);
}
.body { padding: 18px 20px 24px; }
.cat { margin: 0; font-size: 0.85rem; }
h2 { margin: 4px 0 12px; font-size: 1.4rem; }
.sold { display: inline-block; margin-bottom: 12px; background: rgba(255, 59, 48, 0.12); color: var(--danger); padding: 2px 10px; border-radius: 99px; font-size: 0.8rem; font-weight: 700; }
.scores { display: flex; gap: 12px; margin-bottom: 18px; }
.scores div { flex: 1; display: flex; flex-direction: column; gap: 4px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; }
.scores strong { font-size: 1.3rem; }
.scores small { color: var(--muted); font-size: 0.8rem; }
.scores em { font-style: normal; font-size: 0.8rem; color: var(--accent); }
dl { display: grid; grid-template-columns: auto 1fr; gap: 9px 16px; margin: 0; }
dt { color: var(--muted); }
dd { margin: 0; word-break: break-word; }
.ok { color: var(--accent); }
.ko { color: var(--danger); }
.history { margin-top: 22px; }
.history h3 { font-size: 1rem; margin: 0 0 10px; }
.history ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.history li { display: flex; gap: 12px; }
.ev-icon { font-size: 1.3rem; }
.history p { margin: 4px 0 0; }
.small { font-size: 0.82rem; }
</style>
