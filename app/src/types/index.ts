export * from './status'
export * from './user'
export * from './event'
export * from './order'
export * from './ticket'

// Document Firestore lu avec son identifiant
export type AvecIdentifiant<T> = T & { id: string }
