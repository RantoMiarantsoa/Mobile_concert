
const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
const LIMITE_AFFICHE = 300 * 1024

export async function envoyerImage(file: File): Promise<string> {
  // Vérifier le format
  const formatsAutorises = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ]

  if (!formatsAutorises.includes(file.type)) {
    throw new Error('Formats acceptés : JPG, PNG et WEBP.')
  }

  // Vérifier la taille : maximum 5 Mo
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('L’image ne doit pas dépasser 5 Mo.')
  }
  if (file.size >= LIMITE_AFFICHE) {
    throw new Error('L’affiche doit être compressée sous 300 Ko avant l’envoi.')
  }

  // Préparer les données à envoyer
  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', UPLOAD_PRESET)

  // Envoyer l'image à Cloudinary
  const url = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`

  const response = await fetch(url, {
    method: 'POST',
    body: formData
  })

  const resultat = await response.json()

  if (!response.ok) {
    throw new Error(resultat.error?.message || 'Erreur lors de l’envoi.')
  }

  // Retourner l'adresse de l'image
  return resultat.secure_url
}
