import { initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  collection,
  limit,
} from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage'
import { ReCaptchaV3Provider, initializeAppCheck } from 'firebase/app-check'
import firebaseConfig from './firebaseConfig.js'

const app = initializeApp(firebaseConfig)
if (firebaseConfig.appCheckSiteKey && typeof window !== 'undefined') {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(firebaseConfig.appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  })
}
export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)
export const functions = getFunctions(app)
export { onAuthStateChanged }

const editableProfileFields = (profile) => ({
  displayName: profile.displayName || '',
  photoURL: profile.photoURL || '',
  phone: profile.phone || '',
  address: profile.address || '',
  bio: profile.bio || '',
  notifications: profile.notifications || { electionUpdates: true, results: true, weeklyDigest: false },
  biometricEnabled: Boolean(profile.biometricEnabled),
})

const profilePatch = (values) => Object.fromEntries(
  ['displayName', 'photoURL', 'phone', 'address', 'bio', 'notifications', 'biometricEnabled']
    .filter((key) => Object.prototype.hasOwnProperty.call(values, key))
    .map((key) => [key, key === 'biometricEnabled' ? Boolean(values[key]) : values[key]]),
)

// New users are always voters. Privileges are assigned only by the
// promoteUser callable Cloud Function, which also sets a custom claim.
export async function ensureUserProfile(user) {
  if (!user) return null
  const ref = doc(db, 'users', user.uid)
  const snapshot = await getDoc(ref)
  if (!snapshot.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || user.email?.split('@')[0] || 'Voter',
      photoURL: user.photoURL || '',
      role: 'voter',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      notifications: { electionUpdates: true, results: true, weeklyDigest: false },
      biometricEnabled: false,
    })
    return {
      uid: user.uid,
      email: user.email || '',
      role: 'voter',
      status: 'active',
      ...editableProfileFields(user),
    }
  }
  return { uid: user.uid, ...snapshot.data() }
}

export async function getUserProfile(uid) {
  const snapshot = await getDoc(doc(db, 'users', uid))
  return snapshot.exists() ? { uid: snapshot.id, ...snapshot.data() } : null
}

export function subscribeToProfile(uid, callback, onError) {
  return onSnapshot(doc(db, 'users', uid), (snapshot) => {
    callback(snapshot.exists() ? { uid: snapshot.id, ...snapshot.data() } : null)
  }, onError)
}

export function subscribeToElections(callback, onError) {
  const electionsQuery = query(collection(db, 'elections'), orderBy('createdAt', 'desc'))
  return onSnapshot(electionsQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export function subscribeToVotes(uid, callback, onError) {
  const votesQuery = query(collection(db, 'votes'), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(100))
  return onSnapshot(votesQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export function subscribeToUsers(callback, onError) {
  const usersQuery = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(250))
  return onSnapshot(usersQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export function subscribeToAdminRequests(callback, onError) {
  const requestsQuery = query(collection(db, 'adminRequests'), orderBy('submittedAt', 'desc'), limit(150))
  return onSnapshot(requestsQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export function subscribeToOwnAdminRequests(uid, callback, onError) {
  const requestsQuery = query(collection(db, 'adminRequests'), where('userId', '==', uid), orderBy('submittedAt', 'desc'), limit(30))
  return onSnapshot(requestsQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export function subscribeToActivityLogs(callback, onError) {
  const logsQuery = query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(150))
  return onSnapshot(logsQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export function subscribeToNotifications(uid, callback, onError) {
  const notificationsQuery = query(collection(db, 'notifications'), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(50))
  return onSnapshot(notificationsQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
  }, onError)
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const result = await signInWithPopup(auth, provider)
  await ensureUserProfile(result.user)
  return result.user
}

export async function signInWithEmail(email, password) {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password)
  await ensureUserProfile(result.user)
  return result.user
}

export async function createEmailAccount(name, email, password) {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password)
  const displayName = name.trim() || email.split('@')[0]
  await updateProfile(result.user, { displayName })
  await ensureUserProfile(result.user)
  return result.user
}

export const signOutUser = () => signOut(auth)
export const requestPasswordReset = (email) => sendPasswordResetEmail(auth, email.trim())

export async function updateUserProfile(uid, values) {
  const safeFields = profilePatch(values)
  await updateDoc(doc(db, 'users', uid), { ...safeFields, updatedAt: serverTimestamp() })
  if (auth.currentUser && values.displayName && auth.currentUser.displayName !== values.displayName) {
    await updateProfile(auth.currentUser, { displayName: values.displayName })
  }
}

function validateImage(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.')
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('Images must be smaller than 5 MB.')
}

export async function uploadProfileImage(uid, file) {
  validateImage(file)
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80)
  const imageRef = ref(storage, `avatars/${uid}/${Date.now()}-${safeName}`)
  await uploadBytes(imageRef, file, { contentType: file.type })
  return getDownloadURL(imageRef)
}

export async function uploadCandidateImage(electionId, candidateId, file) {
  validateImage(file)
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80)
  const imageRef = ref(storage, `candidates/${electionId}/${candidateId}/${Date.now()}-${safeName}`)
  await uploadBytes(imageRef, file, { contentType: file.type })
  return getDownloadURL(imageRef)
}

// All sensitive mutations are intentionally callable functions. Do not replace
// these with client-side tally/role updates: Firestore Rules deny those writes.
const call = (name, payload) => httpsCallable(functions, name)(payload).then((response) => response.data)
export const castVote = (payload) => call('castVote', payload)
export const createElection = (payload) => call('createElection', payload)
export const updateElection = (payload) => call('updateElection', payload)
export const changeElectionStatus = (payload) => call('changeElectionStatus', payload)
export const duplicateElection = (payload) => call('duplicateElection', payload)
export const deleteElection = (payload) => call('deleteElection', payload)
export const requestAdminAccess = (payload) => call('requestAdminAccess', payload)
export const reviewAdminRequest = (payload) => call('reviewAdminRequest', payload)
export const updateUserStatus = (payload) => call('updateUserStatus', payload)
export const changeUserRole = (payload) => call('changeUserRole', payload)
export const publishResults = (payload) => call('publishResults', payload)

// The browser ceremony is UX only. In a deployed environment the returned
// assertion must be verified by a WebAuthn-capable callable function.
export async function verifyBiometricPrompt() {
  if (!window.PublicKeyCredential || !window.isSecureContext) {
    throw new Error('Biometric verification requires a supported browser over HTTPS.')
  }
  return true
}
