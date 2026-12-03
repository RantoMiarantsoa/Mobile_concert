<template>
    <ion-page>
        <ion-content class="ion-padding">
            <form class="formulaire">

                <section class="gestion-zones">
                    <h2>Zones du concert</h2>
                    <p>Définissez les différentes catégories de places.</p>

                    <div class="form-zone">
                        <ion-item>
                            <ion-input v-model="nom" label="Nom de la zone" label-placement="stacked"
                                />
                        </ion-item>

                        <ion-item>
                            <ion-input v-model.number="capacite" type="number" label="Capacité"
                                label-placement="stacked" placeholder="Nombre de places" min="1" />
                        </ion-item>

                        <ion-item>
                            <ion-label>Couleur</ion-label>
                            <input v-model="couleur" type="color" />
                        </ion-item>

                        <ion-item>
                            <ion-input v-model.number="ordre" type="number" label="Ordre d'affichage"
                                label-placement="stacked" min="1" />
                        </ion-item>

                        <ion-button type="button" expand="block" @click="ajouterZone">
                            Ajouter cette zone
                        </ion-button>
                        <p v-if="erreur" class="erreur" role="alert">
                            {{ erreur }}
                        </p>
                    </div>

                    <div v-if="zones.length > 0">
                        <h3>Zones créées ({{ zones.length }})</h3>

                        <ion-card v-for="(zone, index) in zones" :key="index">
                            <ion-card-content>
                                <div class="zone-item">
                                    <div class="zone-couleur" :style="{ backgroundColor: zone.couleur }" />

                                    <div class="zone-fields">
                                        <ion-input v-model="zone.nom" label="Nom" label-placement="stacked" required />
                                        <ion-input
                                            v-model.number="zone.capacite"
                                            type="number"
                                            label="Capacité"
                                            label-placement="stacked"
                                            :min="(zone.billetsVendus ?? 0) + (zone.placesReservees ?? 0)"
                                            required
                                        />
                                        <p>Vendues : {{ zone.billetsVendus ?? 0 }} · Réservées : {{ zone.placesReservees ?? 0 }}</p>
                                        <ion-label>Couleur</ion-label>
                                        <input v-model="zone.couleur" type="color" />
                                        <ion-input v-model.number="zone.ordre" type="number" label="Ordre" label-placement="stacked" min="1" />
                                    </div>

                                    <ion-button
                                        type="button"
                                        color="danger"
                                        fill="clear"
                                        :disabled="(zone.billetsVendus ?? 0) + (zone.placesReservees ?? 0) > 0"
                                        @click="supprimerZone(index)"
                                    >
                                        Supprimer
                                    </ion-button>
                                </div>
                            </ion-card-content>
                        </ion-card>
                    </div>
                    <div class="navigation">
                        <ion-button type="button" fill="outline" @click="precedent">
                            Précédent
                        </ion-button>

                        <ion-button type="button" @click="suivant" :disabled="zones.length === 0">
                            Suivant
                        </ion-button>
                    </div>
                </section>

            </form>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import {
    IonPage,
    IonContent,
    IonCardContent,
    IonCard,
    IonButton,
    IonItem,
    IonInput,
    IonLabel
} from '@ionic/vue'
import { useRoute, useRouter } from 'vue-router'

const router = useRouter()
const route = useRoute()

import { useZones } from '@/composables/useZone'

const {
    zones,
    nom,
    capacite,
    couleur,
    ordre,
    erreur,
    ajouterZone,
    supprimerZone
} = useZones()

function suivant() {
    void router.push({ path: '/concert/typeBillet', query: route.query })
}
function precedent() {
    void router.push({ path: '/concert/concertInsert', query: route.query })
}
</script>

<style scoped>
.erreur {
    color: var(--ion-color-danger);
}
.zone-fields {
    flex: 1;
    min-width: 0;
}
</style>
