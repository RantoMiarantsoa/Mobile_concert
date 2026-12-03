import { httpsCallable } from 'firebase/functions'
import { functions } from '@/firebase/config'

export interface CreateOrderInput {
  eventId: string
  items: Array<{ typeId: string; zoneId: string; qty: number }>
}

export interface CreateOrderResult {
  orderId: string
  total: number
  expiresAt: string
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const call = httpsCallable<CreateOrderInput, CreateOrderResult>(functions, 'createOrder')
  return (await call(input)).data
}
