import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const uid = process.argv[2]
if (!uid) {
  console.error('Usage: node scripts/grant-admin.mjs <Firebase UID>')
  process.exit(1)
}

initializeApp({ credential: applicationDefault() })
const auth = getAuth()
const db = getFirestore()
const account = await auth.getUser(uid)

await auth.setCustomUserClaims(uid, { ...(account.customClaims || {}), admin: true })
await db.collection('users').doc(uid).set({
  uid,
  email: account.email || '',
  displayName: account.displayName || account.email?.split('@')[0] || 'Administrator',
  role: 'admin',
  status: 'active',
  updatedAt: FieldValue.serverTimestamp(),
}, { merge: true })

console.log(`Granted administrator access to ${uid}. The user must sign out and back in to refresh their token.`)
