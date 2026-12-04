import { onSchedule } from 'firebase-functions/v2/scheduler'
import { expirePendingOrders } from './orderExpiration'
import { db } from './shared/admin'

export const expireOrders = onSchedule('every 15 minutes', () => expirePendingOrders(db))

export { createOrder } from './createOrder'
export { submitPaymentRef } from './submitPaymentRef'
export { confirmPayment } from './confirmPayment'
export { rejectPayment } from './rejectPayment'
export { validateTicket } from './validateTicket'
