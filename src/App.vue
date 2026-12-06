<script setup>
import { watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { auth } from './lib/auth'

const router = useRouter()
const route = useRoute()

// Redirige automatiquement à la connexion / déconnexion
// (on surveille seulement connecté / déconnecté, pas le renouvellement du jeton)
watch(() => !!auth.session, (loggedIn) => {
  if (!loggedIn) router.replace('/connexion')
  else if (route.name === 'auth') router.replace('/')
})
</script>

<template>
  <RouterView />
</template>
