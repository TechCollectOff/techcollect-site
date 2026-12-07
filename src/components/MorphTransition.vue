<script setup>
// Ouverture et fermeture d'un panneau en « morphing » depuis le bouton touché (voir lib/morph.js)
import { morphEnter, morphLeave } from '../lib/morph'
</script>

<template>
  <Transition :css="false" @enter="morphEnter" @leave="morphLeave"><slot /></Transition>
</template>
