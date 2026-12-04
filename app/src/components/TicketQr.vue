<template>
  <div class="qr-wrap">
    <ion-spinner v-if="loading" aria-label="Génération du QR code" />
    <img v-else-if="image" :src="image" alt="QR code du billet" />
    <p v-else role="alert">Le QR code n’a pas pu être généré.</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { IonSpinner } from '@ionic/vue'
import QRCode from 'qrcode'

const props = defineProps<{ token: string }>()
const image = ref('')
const loading = ref(true)

async function renderQr() {
  loading.value = true
  try { image.value = await QRCode.toDataURL(props.token, { errorCorrectionLevel: 'M', margin: 2, width: 280 }) }
  catch { image.value = '' }
  finally { loading.value = false }
}

onMounted(renderQr)
watch(() => props.token, renderQr)
</script>

<style scoped>
.qr-wrap { display: grid; place-items: center; min-height: 290px; }
.qr-wrap img { width: min(280px, 100%); height: auto; image-rendering: pixelated; }
</style>
