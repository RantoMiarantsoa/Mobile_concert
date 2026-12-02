import { createApp } from 'vue'
import { IonicVue } from '@ionic/vue'
import App from './App.vue'
import './firebase/config.ts'

import '@ionic/vue/css/core.css'
import '@ionic/vue/css/normalize.css'
import '@ionic/vue/css/structure.css'
import '@ionic/vue/css/typography.css'
import '@ionic/vue/css/padding.css'

createApp(App).use(IonicVue).mount('#app')
