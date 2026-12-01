
import { db } from '@/firebase/config';
import { eventConverter } from '@/firebase/converters';
import { collection, getDocs } from 'firebase/firestore';

export async function getEvents() {
  const eventsCol = collection(db, 'events').withConverter(eventConverter);
  const snapshot = await getDocs(eventsCol);
  return snapshot.docs.map(doc => doc.data()); // Typé automatiquement en AvecIdentifiant<DocumentEvenement>[]
}
