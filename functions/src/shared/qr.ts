import { createHmac, timingSafeEqual } from 'node:crypto'
import { defineSecret } from 'firebase-functions/params'

export const QR_HMAC_SECRET = defineSecret('QR_HMAC_SECRET')

export function qrTokenFor(ticketId: string, secret: string): string {
  const signature = createHmac('sha256', secret).update(ticketId).digest('hex')
  return `${ticketId}.${signature}`
}

export function verifyQrToken(token: string, secret: string): { ticketId: string; valid: boolean } | null {
  const separator = token.lastIndexOf('.')
  if (separator <= 0) return null
  const ticketId = token.slice(0, separator)
  const provided = token.slice(separator + 1)
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(ticketId) || !/^[a-f0-9]{64}$/i.test(provided)) return null
  const expected = Buffer.from(qrTokenFor(ticketId, secret).split('.').at(-1)!, 'hex')
  const actual = Buffer.from(provided, 'hex')
  return { ticketId, valid: actual.length === expected.length && timingSafeEqual(actual, expected) }
}
