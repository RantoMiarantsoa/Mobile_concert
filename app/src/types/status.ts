// Valeurs de statut, définies une seule fois pour tout le projet.

export const STATUTS_EVENEMENT = [
  'publié',
  'annulé',
  'terminé',
] as const
export type StatutEvenement = (typeof STATUTS_EVENEMENT)[number]

export const STATUTS_COMMANDE = [
  'reservé',
  'paiement_en_attente',
  'validation_en_attente',
  'payée',
  'rejetée',
  'expirée',
  'expiré',
] as const
export type StatutCommande = (typeof STATUTS_COMMANDE)[number]

export const STATUTS_BILLET = ['valide', 'utilisé', 'annulé'] as const
export type StatutBillet = (typeof STATUTS_BILLET)[number]

// Transitions autorisées (utiles dans les Cloud Functions et les tests)
export const TRANSITIONS_EVENEMENT: Record<
  StatutEvenement,
  StatutEvenement[]
> = {

  'publié': ['terminé', 'annulé'],
  'annulé': [],
  'terminé': [],
}

export const TRANSITIONS_COMMANDE: Record<
  StatutCommande,
  StatutCommande[]
> = {
  'reservé': ['validation_en_attente', 'expirée'],
  'paiement_en_attente': ['validation_en_attente', 'expirée'],
  validation_en_attente: ['payée', 'rejetée', 'expirée'],
  'payée': [],
  'rejetée': [],
  'expirée': [],
  'expiré': [],
}

export const TRANSITIONS_BILLET: Record<StatutBillet, StatutBillet[]> = {
  valide: ['utilisé', 'annulé'],
  'utilisé': [],
  'annulé': [],
}

export function transitionAutorisee<S extends string>(
  transitions: Record<S, S[]>,
  depart: S,
  arrivee: S,
): boolean {
  return transitions[depart].includes(arrivee)
}
