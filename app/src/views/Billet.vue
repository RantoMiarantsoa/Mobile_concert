<template>
    <ion-page>
        <ion-content class="ion-padding">
            <form class="formulaire" @submit.prevent="ajouterTypeBillet">
                <section class="gestion-billet">
                    <h2>Billets du concert</h2>
                    <p>Définissez les différents types de billets.</p>

                    <div class="form-billet">
                        <ion-item>
                            <ion-input v-model="nom" label="Nom du billet" label-placement="stacked"
                                placeholder="Gold, Standard, VIP" required />
                        </ion-item>

                        <ion-item>
                            <ion-input v-model.number="quantite" type="number" label="Quantité"
                                label-placement="stacked" placeholder="Nombre de billets" min="1" required />
                        </ion-item>

                        <ion-item>
                            <ion-input v-model="prix" label="Prix" label-placement="stacked" placeholder="Ex : 25000"
                                required />
                        </ion-item>

                        <ion-item>
                            <ion-select v-model="idZone" label="Zone" label-placement="stacked"
                                placeholder="Choisir une zone" required>
                                <ion-select-option v-for="(zone, index) in zones" :key="index" :value="zone.id">
                                    {{ zone.nom }}
                                </ion-select-option>
                            </ion-select>
                        </ion-item>

                        <ion-item>
                            <ion-input v-model="debutVente" type="datetime-local" label="Début de vente"
                                label-placement="stacked" />
                        </ion-item>

                        <ion-item>
                            <ion-input v-model="finVente" type="datetime-local" label="Fin de vente"
                                label-placement="stacked" />
                        </ion-item>

                        <ion-item>
                            <ion-input v-model.number="limiteParCommande" type="number" label="Limite par commande"
                                label-placement="stacked" placeholder="Ex : 5" min="1" />
                        </ion-item>

                        <p v-if="erreur" class="erreur">
                            {{ erreur }}
                        </p>

                        <ion-button type="submit" expand="block">
                            Ajouter ce billet
                        </ion-button>
                    </div>

                    <div v-if="typesBillets.length > 0">
                        <h3>Billets créés ({{ typesBillets.length }})</h3>

                        <ion-card v-for="(billet, index) in typesBillets" :key="billet.id ?? index">
                            <ion-card-content>
                                <div class="billet-item">
                                    <div>
                                        <ion-input v-model="billet.nom" label="Nom" label-placement="stacked" required />
                                        <ion-input
                                            v-model.number="billet.quantite"
                                            type="number"
                                            label="Quantité"
                                            label-placement="stacked"
                                            :min="(billet.billetsVendus ?? 0) + (billet.placesReservees ?? 0)"
                                            required
                                        />
                                        <ion-input v-model="billet.prix" type="number" label="Prix (Ar)" label-placement="stacked" required />
                                        <ion-select
                                            v-model="billet.idZone"
                                            label="Zone"
                                            label-placement="stacked"
                                            :disabled="(billet.billetsVendus ?? 0) + (billet.placesReservees ?? 0) > 0"
                                        >
                                            <ion-select-option v-for="zone in zones" :key="zone.id" :value="zone.id">{{ zone.nom }}</ion-select-option>
                                        </ion-select>
                                        <ion-input v-model="billet.debutVente" type="datetime-local" label="Début de vente" label-placement="stacked" required />
                                        <ion-input v-model="billet.finVente" type="datetime-local" label="Fin de vente" label-placement="stacked" required />
                                        <ion-input v-model.number="billet.limiteParCommande" type="number" label="Limite par commande" label-placement="stacked" min="1" required />
                                        <p>Vendus : {{ billet.billetsVendus ?? 0 }} · Réservés : {{ billet.placesReservees ?? 0 }}</p>
                                    </div>

                                    <ion-button type="button" color="danger" fill="clear"
                                        :disabled="(billet.billetsVendus ?? 0) + (billet.placesReservees ?? 0) > 0"
                                        @click="supprimerTypeBillet(index)">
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
                           <ion-button
                               v-if="!concertCreeId"
                               type="button"
                               :disabled="creationEnCours || typesBillets.length === 0"
                               @click="validerEtCreerConcert"
                           >
                               <ion-spinner v-if="creationEnCours" name="crescent" />
                               <span v-else>{{ estModification ? 'Enregistrer les modifications' : 'Valider et créer le concert' }}</span>
                           </ion-button>
                    </div>
                       <p v-if="erreurCreation" class="erreur" role="alert">
                           {{ erreurCreation }}
                       </p>
                       <p v-if="concertCreeId" class="succes" role="status">
                           {{ estModification ? 'Modifications enregistrées.' : 'Concert créé avec succès.' }} Identifiant : {{ concertCreeId }}
                       </p>
                       <p v-if="avertissementAffiche" class="avertissement" role="status">
                           {{ avertissementAffiche }}
                       </p>
                </section>
            </form>
        </ion-content>
    </ion-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { FirebaseError } from 'firebase/app'
import {
    IonPage,
    IonContent,
    IonItem,
    IonInput,
    IonButton,
    IonCard,
    IonCardContent,
    IonSelect,
    IonSelectOption,
    IonSpinner
} from '@ionic/vue'

import { useTypeBillet } from '@/composables/useTypeBillet'
import { useZones } from '@/composables/useZone'
import { useConcertCreation } from '@/composables/useConcertCreation'
import { ajouterAfficheConcert, creerConcert, modifierConcert } from '@/services/eventService'
import type { DocumentEvenement, Zone } from '@/types'
import router from '@/router'

const route = useRoute()
const identifiantModification = computed(() => typeof route.query.eventId === 'string' ? route.query.eventId : '')
const estModification = computed(() => identifiantModification.value !== '')

function precedent() {
    void router.push({
        path: '/concert/zones',
        query: identifiantModification.value ? { eventId: identifiantModification.value } : {},
    })
}

const {
    typesBillets,
    nom,
    prix,
    quantite,
    idZone,
    debutVente,
    finVente,
    limiteParCommande,
    erreur,
    ajouterTypeBillet,
    supprimerTypeBillet
} = useTypeBillet()

const { zones } = useZones()
const {
    titre,
    genre,
    description,
    nomLieu,
    ville,
    ouverturePortes,
    debut,
    urlAffiche,
    fichierAffiche,
    instructionsPaiement
} = useConcertCreation()

const erreurCreation = ref('')
const avertissementAffiche = ref('')
const creationEnCours = ref(false)
const concertCreeId = ref('')

function convertirDateEnISO(valeur: string, nomChamp: string): string {
    const date = new Date(valeur)
    if (Number.isNaN(date.getTime())) {
        throw new Error(`La date « ${nomChamp} » est invalide.`)
    }
    return date.toISOString()
}

async function validerEtCreerConcert() {
    erreurCreation.value = ''

    if (zones.value.length === 0) {
        erreurCreation.value = 'Ajoutez au moins une zone avant de continuer.'
        return
    }
    if (typesBillets.value.length === 0) {
        erreurCreation.value = 'Ajoutez au moins un type de billet.'
        return
    }

    creationEnCours.value = true

    try {
        const evenement: DocumentEvenement = {
            organisateurId: '',
            titre: titre.value.trim(),
            genre: genre.value.trim(),
            description: description.value.trim(),
            urlAffiche: urlAffiche.value,
            lieu: {
                nom: nomLieu.value.trim(),
                ville: ville.value.trim()
            },
            ouverturePortes: convertirDateEnISO(
                ouverturePortes.value,
                'ouverture des portes'
            ),
            debut: convertirDateEnISO(debut.value, 'début du concert'),
            statut: 'publié',
            capacite: 0,
            creeLe: new Date().toISOString(),
            instructionsPaiement: instructionsPaiement.value,
        }

        const zonesParId: Record<string, Zone> = {}
        for (const zone of zones.value) {
            const { id, ...donneesZone } = zone
            zonesParId[id] = donneesZone
        }

        const billetsAvecDatesISO = typesBillets.value.map((billet) => ({
            ...billet,
            debutVente: convertirDateEnISO(
                billet.debutVente,
                `début de vente de ${billet.nom}`
            ),
            finVente: convertirDateEnISO(
                billet.finVente,
                `fin de vente de ${billet.nom}`
            )
        }))

        const identifiantConcert = identifiantModification.value
        let identifiantEnregistre = identifiantConcert
        if (identifiantConcert) {
            await modifierConcert(identifiantConcert, evenement, zonesParId, billetsAvecDatesISO)
        } else {
            identifiantEnregistre = await creerConcert(evenement, zonesParId, billetsAvecDatesISO)
        }
        concertCreeId.value = identifiantEnregistre

        if (fichierAffiche.value) {
            try {
                urlAffiche.value = await ajouterAfficheConcert(
                    identifiantEnregistre,
                    fichierAffiche.value
                )
                fichierAffiche.value = null
            } catch (causeAffiche: unknown) {
                avertissementAffiche.value =
                    causeAffiche instanceof Error
                        ? `Le concert est créé, mais l’affiche n’a pas pu être enregistrée : ${causeAffiche.message}`
                        : 'Le concert est créé, mais l’affiche n’a pas pu être enregistrée.'
            }
        }
        if (identifiantConcert) {
            await router.replace('/organizer')
        }
    } catch (cause: unknown) {
        if (cause instanceof FirebaseError && cause.code === 'permission-denied') {
            erreurCreation.value =
                'Firestore a refusé la création. Vérifiez les règles de sécurité.'
        } else if (cause instanceof Error) {
            erreurCreation.value = cause.message
        } else {
            erreurCreation.value =
                'Une erreur inattendue est survenue pendant la création.'
        }
    } finally {
        creationEnCours.value = false
    }
}
</script>

<style scoped>
.erreur {
    color: var(--ion-color-danger);
}

.succes {
    color: var(--ion-color-success);
}

.avertissement {
    color: var(--ion-color-warning-shade);
}
</style>
