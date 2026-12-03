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

export interface SubmitPaymentRefInput {
  orderId: string
  paymentMethod: 'mvola' | 'orange' | 'airtel'
  paymentRef: string
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const call = httpsCallable<CreateOrderInput, CreateOrderResult>(functions, 'createOrder')
  return (await call(input)).data
}

export async function submitPaymentRef(input: SubmitPaymentRefInput): Promise<{ orderId: string; status: 'validation_en_attente' }> {
  const call = httpsCallable<SubmitPaymentRefInput, { orderId: string; status: 'validation_en_attente' }>(functions, 'submitPaymentRef')
  return (await call(input)).data
}
