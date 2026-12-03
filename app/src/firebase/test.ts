import { db } from './config'; // Importez votre instance Firestore
import { doc, setDoc } from 'firebase/firestore';

export async function testerLiaisonFirestore() {
  // 1. Récupérer et afficher le projectId configuré dans l'app
  const projectId = db.app.options.projectId;
  console.log(`🔗 Tentative de liaison au projet Firebase : ${projectId}`);

  try {
    // 2. Référence vers le document précis "test/ping" (Collection: test, Document: ping)
    const pingRef = doc(db, 'test', 'ping');

    // 3. Écrire le document
    await setDoc(pingRef, {
      status: "pong",
      timestamp: new Date().toISOString(),
      testedBy: "Développeur"
    });

    console.log("✅ Écriture réussie du document 'test/ping' !");
    console.log(`👉 Ouvrez votre console Firebase (${projectId}) pour observer la collection 'test'.`);
  } catch (erreur) {
    console.error("❌ Erreur lors du test de liaison :", erreur);
  }
}
