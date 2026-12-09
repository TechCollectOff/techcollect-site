<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { auth, TERMS_VERSION } from '../lib/auth'

// 👉 Adresse de contact à renseigner (obligatoire dans les mentions légales)
const CONTACT = ''

const route = useRoute(), router = useRouter()
const tab = computed(() => route.meta.tab || 'conditions')
const TABS = [['conditions', 'Conditions'], ['confidentialite', 'Confidentialité'], ['mentions', 'Mentions légales']]
function back() { if (window.history.length > 1) router.back(); else router.push('/') }
</script>

<template>
  <main class="legal">
    <button class="link" @click="back">← Retour</button>
    <h1><span class="g">⌫</span> BACKSPACE</h1>
    <nav class="tabs small">
      <RouterLink v-for="[k, l] in TABS" :key="k" :to="'/' + k" :class="{ on: tab === k }">{{ l }}</RouterLink>
    </nav>

    <article v-if="tab === 'conditions'">
      <h2>Conditions de Backspace</h2>
      <p class="muted small">Version {{ TERMS_VERSION }} du 10 décembre 2026</p>
      <h3>1. Ce qu'est Backspace</h3>
      <p>Backspace est un réseau social gratuit et anonyme : on y publie de courts textes, visibles pendant 24 heures, puis effacés. Il n'y a ni photo de profil, ni abonnés, ni messages privés, ni hashtags. La seule réaction possible est un j'aime.</p>
      <h3>2. Qui peut l'utiliser</h3>
      <p>Backspace est réservé aux personnes de <b>13 ans et plus</b>. Entre 13 et 14 ans, l'accord d'un parent ou d'un responsable légal est nécessaire pour publier et réagir. Les moins de 18 ans et les adultes ont chacun leur espace, entièrement séparé : ils ne voient jamais les posts de l'autre espace. L'âge indiqué doit être le vrai.</p>
      <h3>3. Anonyme, mais pas hors la loi</h3>
      <p>Ton pseudo n'est jamais affiché. Chaque post porte un identifiant chiffré, différent à chaque fois : les autres utilisateurs ne peuvent ni savoir qui a écrit un post, ni relier deux posts entre eux. En revanche, comme tout hébergeur en France, Backspace conserve les données de connexion (adresse IP, date) pendant un an, et la modération peut retrouver l'auteur d'un post. Ces informations peuvent être transmises à la justice ou à la police si la loi l'exige.</p>
      <h3>4. Ce qui est interdit</h3>
      <ul>
        <li>Tout contenu illégal, et tout contenu qui met un enfant en danger.</li>
        <li>Le harcèlement, les moqueries ciblées, les menaces, l'incitation à la violence.</li>
        <li>La haine et la discrimination (origine, religion, genre, orientation, handicap…).</li>
        <li>Le contenu sexuel.</li>
        <li>Les informations personnelles : les tiennes ou celles des autres (nom, école, adresse, numéro, réseaux sociaux…).</li>
        <li>Les arnaques, le spam, la publicité, la vente.</li>
        <li>Les comptes multiples pour contourner un bannissement, et toute tentative d'attaquer le site.</li>
      </ul>
      <h3>5. Signalements et sanctions</h3>
      <p>Chaque post peut être signalé, anonymement. Un post signalé trois fois est caché en attendant la modération. La modération peut supprimer un post, bannir un compte (avec un message expliquant pourquoi), bloquer une connexion ou un appareil, et signaler un contenu aux autorités (plateforme PHAROS). Un post signalé n'est pas effacé au bout de 24 heures tant que la modération n'a pas décidé.</p>
      <h3>6. Tes posts</h3>
      <p>Tu restes responsable de ce que tu publies. Tes posts disparaissent au bout de 24 heures ; tu peux les supprimer avant depuis l'onglet Moi. 5 posts maximum par jour, 500 caractères maximum.</p>
      <h3>7. Gratuit, sans pub, sans revente</h3>
      <p>Backspace est un projet personnel, gratuit. Il n'y a ni publicité, ni traceur, ni vente, et aucune donnée n'est revendue. Le service est fourni tel quel et peut être modifié ou arrêté.</p>
      <h3>8. Si ça ne va pas</h3>
      <p>Si un post te fait du mal, signale-le et parles-en à quelqu'un de confiance. <b>3018</b> : harcèlement et violences en ligne (gratuit, anonyme). <b>119</b> : enfance en danger. <b>17</b> : urgence.</p>
    </article>

    <article v-else-if="tab === 'confidentialite'">
      <h2>Confidentialité</h2>
      <p>Backspace collecte le strict nécessaire, ne revend rien, n'affiche aucune publicité et n'utilise aucun traceur.</p>
      <h3>Ce qui est enregistré</h3>
      <ul>
        <li><b>Ton compte</b> : mail (privé, sert uniquement à te connecter), pseudo (visible par toi seul), année de naissance (pour l'espace d'âge), mot de passe chiffré (illisible, même par l'administrateur).</li>
        <li><b>Tes posts et tes j'aime</b> : effacés au bout de 24 heures. Personne ne peut voir qui a aimé un post.</li>
        <li><b>Tes signalements</b> : anonymes pour l'auteur du post.</li>
        <li><b>Les données de connexion</b> : adresse IP et date, gardées un an pour respecter la loi, puis effacées. Elles ne sont lisibles par aucun utilisateur.</li>
        <li><b>Un identifiant d'appareil aléatoire</b>, stocké dans ton navigateur : il sert uniquement à bloquer un appareil banni.</li>
        <li><b>Le mail d'un parent</b>, si tu as entre 13 et 14 ans : utilisé uniquement pour lui envoyer la demande d'accord (service d'envoi Brevo).</li>
      </ul>
      <h3>Tes droits</h3>
      <p>Tu peux supprimer ton compte à tout moment depuis l'onglet Moi : tout est effacé. Pour toute autre demande (accès, correction), utilise l'adresse des mentions légales.</p>
    </article>

    <article v-else>
      <h2>Mentions légales</h2>
      <p><b>Éditeur</b> : Backspace est un site personnel non professionnel. Son éditeur est un particulier.</p>
      <p><b>Contact</b> : {{ CONTACT || 'adresse bientôt disponible' }}</p>
      <p><b>Hébergement du site</b> : GitHub Pages, service de GitHub, Inc. (github.com).</p>
      <p><b>Base de données et comptes</b> : Supabase, Inc. (supabase.com).</p>
      <p><b>Envoi des mails aux parents</b> : Brevo (brevo.com).</p>
      <p><b>Signaler un contenu illicite</b> : bouton Signaler sur chaque post, ou plateforme officielle PHAROS : internet-signalement.gouv.fr.</p>
    </article>
  </main>
</template>

<style scoped>
.legal { max-width: 640px; margin: 0 auto; padding: calc(20px + var(--top)) 18px calc(40px + var(--bottom)); display: flex; flex-direction: column; gap: 14px; line-height: 1.6; }
h1 { font-size: 20px; letter-spacing: 0.14em; }
h2 { font-size: 18px; text-transform: uppercase; color: var(--g); }
h3 { font-size: 15px; margin-top: 14px; }
p, ul { margin: 6px 0 0; }
ul { padding-left: 20px; }
.tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.tabs a { padding: 8px 12px; border: 1px solid var(--line2); color: var(--muted); text-decoration: none; }
.tabs a.on { border-color: var(--g); color: var(--g); }
</style>
