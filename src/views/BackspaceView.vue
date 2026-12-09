<script setup>
// Onglet « Projet Backspace » : décompte, ce qui change, téléchargement des données
import Countdown from '../components/Countdown.vue'
import ExportButton from '../components/ExportButton.vue'
import InstallGuide from '../components/InstallGuide.vue'
import { CLOSE_AT } from '../lib/transition'
</script>

<template>
  <main class="page">
    <section class="hero">
      <p class="eyebrow">Projet Backspace</p>
      <h1>TechCollect devient Backspace.</h1>
      <p>Même adresse. Nouveau départ. Rendez-vous à minuit.</p>
      <Countdown :to="CLOSE_AT" big />
    </section>

    <section class="card">
      <h2>Backspace, c'est quoi ?</h2>
      <p>Un réseau social construit autour de la vie privée.</p>
      <ul class="feat">
        <li><b>Anonyme.</b> Pas de photo de profil, pas de profils visibles, pas d'abonnés. Au-dessus de chaque post, seul un identifiant chiffré, différent à chaque fois.</li>
        <li><b>Éphémère.</b> Chaque post disparaît au bout de 24 heures.</li>
        <li><b>Simple.</b> Deux onglets : Posts et Moi. On publie un texte, avec ou sans photo, et on peut mettre un j'aime. Pas de hashtags, pas de messages privés.</li>
        <li><b>Protégé.</b> Moins de 18 ans et adultes ont chacun leur espace, et chaque post peut être signalé.</li>
      </ul>
    </section>

    <section class="card">
      <h2>Ce qui se passe</h2>
      <ol class="timeline">
        <li><time>Jusqu'à ce soir minuit</time><span>TechCollect marche normalement.</span></li>
        <li><time>10 décembre, 00:00</time><span>TechCollect ferme. Tous les posts de la Brocante et toutes les vidéos de l'Étagère sont supprimés. La page Backspace prend sa place.</span></li>
        <li><time>Ensuite</time><span>Ton compte est conservé : tu te connectes à Backspace avec le même mail et le même mot de passe.</span></li>
        <li><time>1er janvier 2027, 00:00</time><span>Fin du téléchargement des données TechCollect.</span></li>
      </ol>
    </section>

    <section class="card center">
      <h2>Garde tes données</h2>
      <p>Un fichier ZIP avec ta collection, les photos de tes appareils, ton Cercle, tes messages enregistrés sur cet appareil et tes vidéos de l'Étagère.</p>
      <p class="muted small">Tes posts de la Brocante ne seront plus là après minuit : télécharge avant pour les garder. Les messages n'existent que sur l'appareil qui les a reçus : fais-le sur chacun de tes appareils.</p>
      <ExportButton />
    </section>

    <section class="card">
      <h2>Réinstaller l'app</h2>
      <p>Si TechCollect est sur ton écran d'accueil, supprime-le après minuit et ajoute Backspace à la place pour avoir la nouvelle icône.</p>
      <InstallGuide />
    </section>
  </main>
</template>

<style scoped>
.page { max-width: 760px; margin: 0 auto; padding: 0 16px 60px; display: flex; flex-direction: column; gap: 18px; }
.hero { gap: 14px; }
.eyebrow { color: var(--danger) !important; font-size: 17px !important; font-weight: 600; }
.card { display: flex; flex-direction: column; gap: 12px; }
.card.center { align-items: center; text-align: center; }
h2 { margin: 0; font-size: 26px; }
.card p { margin: 0; line-height: 1.45; }
.small { font-size: 14px; }
.feat { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; line-height: 1.4; }
.timeline { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 14px; }
.timeline li { display: flex; flex-direction: column; gap: 2px; padding-left: 14px; border-left: 3px solid var(--accent); }
.timeline time { font-weight: 600; }
.timeline span { color: var(--muted); line-height: 1.4; }
</style>
