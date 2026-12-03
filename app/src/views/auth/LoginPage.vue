<template>
  <ion-page>
    <ion-header><ion-toolbar><ion-title>Connexion</ion-title></ion-toolbar></ion-header>
    <ion-content class="ion-padding">
      <form class="auth-form" @submit.prevent="submit">
        <h1>Bienvenue</h1>
        <p>Connecte-toi pour retrouver tes concerts et ton espace.</p>
        <ion-item>
          <ion-input v-model="email" label="E-mail" label-placement="stacked" type="email" autocomplete="email" required />
        </ion-item>
        <ion-item>
          <ion-input v-model="password" label="Mot de passe" label-placement="stacked" type="password" autocomplete="current-password" required />
        </ion-item>
        <ion-text v-if="error" color="danger"><p role="alert">{{ error }}</p></ion-text>
        <ion-button expand="block" type="submit" :disabled="busy">{{ busy ? 'Connexion…' : 'Se connecter' }}</ion-button>
        <ion-button expand="block" fill="clear" router-link="/register">Créer un compte</ion-button>
        <ion-button expand="block" fill="clear" router-link="/forgot-password">Mot de passe oublié ?</ion-button>
      </form>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonPage, IonText, IonTitle, IonToolbar } from '@ionic/vue'
import { useAuth } from '@/composables/useAuth'
import { homeForRole } from '@/composables/useRole'

const auth = useAuth()
const router = useRouter()
const route = useRoute()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await auth.login(email.value, password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : homeForRole(auth.role.value)
    await router.replace(redirect)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Connexion impossible.'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.auth-form { max-width: 30rem; margin: 8vh auto 0; }
.auth-form h1 { margin-bottom: .5rem; }
.auth-form > p { color: var(--ion-color-medium); margin-bottom: 1.5rem; }
ion-item { margin-bottom: .75rem; }
</style>
