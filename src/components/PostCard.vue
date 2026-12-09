<script setup>
import { ref } from 'vue'
import { remaining, like } from '../lib/bs'
import { auth } from '../lib/auth'

const props = defineProps({ post: { type: Object, required: true } })
const emit = defineEmits(['report'])
const busy = ref(false), error = ref(''), pop = ref(false)

async function toggleLike() {
  if (props.post.mine || busy.value) return
  if (!auth.me?.can_write) { error.value = "Tu ne peux pas encore mettre de j'aime."; return }
  error.value = ''; busy.value = true
  const on = !props.post.liked
  props.post.liked = on; props.post.likes += on ? 1 : -1
  if (on) { pop.value = true; setTimeout(() => (pop.value = false), 350) }
  try { props.post.likes = await like(props.post.id, on) } catch (e) {
    props.post.liked = !on; props.post.likes += on ? -1 : 1; error.value = e.message
  } finally { busy.value = false }
}
</script>

<template>
  <article class="post" :class="{ mine: post.mine }">
    <header><span class="uid">UID {{ post.uid_tag }}</span><span class="t" :title="'Disparaît dans ' + remaining(post.expires_at)">{{ remaining(post.expires_at) }}</span></header>
    <p class="body">{{ post.body }}</p>
    <footer>
      <button class="like" :class="{ on: post.liked, pop }" :disabled="post.mine" :aria-pressed="post.liked" :aria-label="post.liked ? 'Retirer mon j\'aime' : 'J\'aime'" @click="toggleLike">
        {{ post.liked || post.mine ? '♥' : '♡' }} {{ post.likes }}
      </button>
      <span v-if="post.mine" class="me">ton post</span>
      <button v-else class="rep" @click="emit('report', post)">⚑ Signaler</button>
    </footer>
    <p v-if="error" class="error">{{ error }}</p>
  </article>
</template>

<style scoped>
.post { border: 1px solid var(--line); background: var(--panel); padding: 14px; display: flex; flex-direction: column; gap: 10px; animation: in 0.35s ease both; }
.post.mine { border-color: var(--line2); }
@keyframes in { from { opacity: 0; transform: translateY(10px); } }
header { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; }
.uid { color: var(--g); letter-spacing: 0.04em; }
.t { color: var(--muted); font-variant-numeric: tabular-nums; }
.body { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; font-size: 15px; }
footer { display: flex; justify-content: space-between; align-items: center; }
.like, .rep { background: none; border: 0; padding: 8px 4px; min-height: 40px; cursor: pointer; font-size: 14px; }
.like { color: var(--m); transition: transform 0.15s; }
.like.pop { transform: scale(1.3); }
.like:disabled { cursor: default; opacity: 0.8; }
.rep { color: var(--muted); font-size: 13px; }
.me { color: var(--muted); font-size: 12px; }
</style>
