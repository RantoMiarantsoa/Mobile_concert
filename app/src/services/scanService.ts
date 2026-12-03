import { httpsCallable } from 'firebase/functions'
import { functions } from '@/firebase/config'

export interface ValidateTicketInput {
  eventId: string
  qrToken: string
  scannedZoneId?: string
}

export interface ValidateTicketResult {
  result: 'ok' | 'already_used' | 'invalid' | 'wrong_event' | 'wrong_zone'
  usedAt?: string
  expectedZoneId?: string
}

export async function validateTicket(input: ValidateTicketInput): Promise<ValidateTicketResult> {
  const call = httpsCallable<ValidateTicketInput, ValidateTicketResult>(functions, 'validateTicket')
  return (await call(input)).data
}
