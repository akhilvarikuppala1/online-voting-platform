import { initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import { HttpsError, onCall } from 'firebase-functions/v2/https'

initializeApp()

const db = getFirestore()
const auth = getAuth()

function requireAuth(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to continue.')
  return request.auth
}

function requireAdmin(request) {
  const caller = requireAuth(request)
  if (caller.token.admin !== true) throw new HttpsError('permission-denied', 'Administrator access is required.')
  return caller
}

function assertString(value, field, max = 240) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new HttpsError('invalid-argument', `Provide a valid ${field}.`)
  }
  return value.trim()
}

async function audit(action, actor, target, metadata = {}) {
  await db.collection('activityLogs').add({
    action,
    actorId: actor.uid,
    actorName: actor.token.name || actor.token.email || 'Administrator',
    target,
    metadata,
    createdAt: FieldValue.serverTimestamp(),
  })
}

function normaliseCandidates(candidates) {
  if (!Array.isArray(candidates) || candidates.length < 2 || candidates.length > 30) {
    throw new HttpsError('invalid-argument', 'An election must have between two and thirty candidates.')
  }
  const ids = new Set()
  return candidates.map((candidate, index) => {
    const id = assertString(candidate.id, `candidate ${index + 1} ID`, 80)
    if (ids.has(id)) throw new HttpsError('invalid-argument', 'Candidate IDs must be unique.')
    ids.add(id)
    return {
      id,
      name: assertString(candidate.name, `candidate ${index + 1} name`, 120),
      party: typeof candidate.party === 'string' ? candidate.party.slice(0, 120) : '',
      role: typeof candidate.role === 'string' ? candidate.role.slice(0, 120) : '',
      description: typeof candidate.description === 'string' ? candidate.description.slice(0, 1000) : '',
      manifesto: typeof candidate.manifesto === 'string' ? candidate.manifesto.slice(0, 1000) : '',
      imageUrl: typeof candidate.imageUrl === 'string' ? candidate.imageUrl.slice(0, 2048) : '',
      votes: 0,
    }
  })
}

// The only ballot mutation endpoint. A deterministic document ID and a
// Firestore transaction provide duplicate-vote protection even under retries.
export const castVote = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAuth(request)
  const electionId = assertString(request.data?.electionId, 'election ID', 150)
  const candidateId = assertString(request.data?.candidateId, 'candidate ID', 100)
  const electionRef = db.collection('elections').doc(electionId)
  const voteRef = db.collection('votes').doc(`${electionId}_${caller.uid}`)

  const receipt = await db.runTransaction(async (transaction) => {
    const [electionSnapshot, voteSnapshot, profileSnapshot] = await Promise.all([
      transaction.get(electionRef),
      transaction.get(voteRef),
      transaction.get(db.collection('users').doc(caller.uid)),
    ])
    if (!profileSnapshot.exists || profileSnapshot.data().status !== 'active') {
      throw new HttpsError('permission-denied', 'Your account is not eligible to vote.')
    }
    if (!electionSnapshot.exists) throw new HttpsError('not-found', 'This election no longer exists.')
    if (voteSnapshot.exists) throw new HttpsError('already-exists', 'You have already voted in this election.')

    const election = electionSnapshot.data()
    const now = Date.now()
    const startsAt = election.startDate?.toDate?.().getTime?.() || new Date(election.startDate || 0).getTime()
    const endsAt = election.endDate?.toDate?.().getTime?.() || new Date(election.endDate || 0).getTime()
    if (election.status !== 'open' || (startsAt && now < startsAt) || (endsAt && now > endsAt)) {
      throw new HttpsError('failed-precondition', 'Voting is not open for this election.')
    }
    const candidates = Array.isArray(election.candidates) ? election.candidates : []
    const selected = candidates.find((candidate) => candidate.id === candidateId)
    if (!selected) throw new HttpsError('invalid-argument', 'That candidate is not part of this election.')

    const nextCandidates = candidates.map((candidate) => candidate.id === candidateId
      ? { ...candidate, votes: Number(candidate.votes || 0) + 1 }
      : candidate)
    const receiptId = `${electionId.slice(0, 6).toUpperCase()}-${caller.uid.slice(0, 6).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`
    transaction.create(voteRef, {
      userId: caller.uid,
      electionId,
      candidateId,
      candidateName: selected.name,
      receiptId,
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.update(electionRef, {
      candidates: nextCandidates,
      voteCount: Number(election.voteCount || 0) + 1,
      updatedAt: FieldValue.serverTimestamp(),
    })
    return receiptId
  })

  await audit('vote_submitted', caller, electionId)
  return { ok: true, receipt }
})

export const createElection = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const data = request.data || {}
  const title = assertString(data.title, 'title', 180)
  const description = assertString(data.description, 'description', 2000)
  const candidates = normaliseCandidates(data.candidates)
  const startDate = new Date(data.startDate)
  const endDate = new Date(data.endDate)
  if (Number.isNaN(startDate.valueOf()) || Number.isNaN(endDate.valueOf()) || endDate <= startDate) {
    throw new HttpsError('invalid-argument', 'Provide a valid election schedule.')
  }
  const ref = db.collection('elections').doc()
  await ref.set({
    title,
    description,
    category: typeof data.category === 'string' ? data.category.slice(0, 100) : 'General',
    bannerImage: typeof data.bannerImage === 'string' ? data.bannerImage.slice(0, 2048) : '',
    banner: typeof data.banner === 'string' ? data.banner.slice(0, 40) : 'aurora',
    rules: Array.isArray(data.rules) ? data.rules.slice(0, 20).map((rule) => String(rule).slice(0, 500)) : [],
    visibility: ['Campus-wide', 'Members only', 'Invite only'].includes(data.visibility) ? data.visibility : 'Members only',
    startDate,
    endDate,
    candidates,
    status: 'draft',
    voteCount: 0,
    eligibleVoters: Number(data.eligibleVoters || 0),
    createdBy: caller.uid,
    createdByName: caller.token.name || caller.token.email || 'Administrator',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })
  await audit('election_created', caller, ref.id, { title })
  return { id: ref.id }
})

export const changeElectionStatus = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const electionId = assertString(request.data?.electionId, 'election ID', 150)
  const status = assertString(request.data?.status, 'status', 30)
  if (!['draft', 'open', 'closed', 'archived'].includes(status)) {
    throw new HttpsError('invalid-argument', 'Invalid election status.')
  }
  const ref = db.collection('elections').doc(electionId)
  const election = await ref.get()
  if (!election.exists) throw new HttpsError('not-found', 'Election not found.')
  if (status === 'open' && (election.data().candidates || []).length < 2) {
    throw new HttpsError('failed-precondition', 'Add at least two candidates before opening an election.')
  }
  await ref.update({ status, updatedAt: FieldValue.serverTimestamp() })
  await audit(`election_${status}`, caller, electionId)
  return { ok: true }
})

// Editing is limited to the mutable election definition. Voting tallies,
// creators, and lifecycle state are never accepted from a browser payload.
export const updateElection = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const electionId = assertString(request.data?.electionId, 'election ID', 150)
  const input = request.data?.changes || {}
  const ref = db.collection('elections').doc(electionId)
  const current = await ref.get()
  if (!current.exists) throw new HttpsError('not-found', 'Election not found.')
  const currentData = current.data()
  if (input.candidates && (['closed', 'published', 'archived'].includes(currentData.status) || Number(currentData.voteCount || 0) > 0)) {
    throw new HttpsError('failed-precondition', 'Candidate lists cannot change after votes have been cast or an election has closed.')
  }
  const changes = { updatedAt: FieldValue.serverTimestamp() }
  if (input.title !== undefined) changes.title = assertString(input.title, 'title', 180)
  if (input.description !== undefined) changes.description = assertString(input.description, 'description', 2000)
  if (input.category !== undefined) changes.category = assertString(input.category, 'category', 100)
  if (input.rules !== undefined) {
    if (!Array.isArray(input.rules) || input.rules.length > 20) throw new HttpsError('invalid-argument', 'Invalid election rules.')
    changes.rules = input.rules.map((rule) => assertString(rule, 'rule', 500))
  }
  if (input.candidates !== undefined) changes.candidates = normaliseCandidates(input.candidates)
  if (input.startDate !== undefined || input.endDate !== undefined) {
    const startDate = new Date(input.startDate || currentData.startDate?.toDate?.() || currentData.startDate)
    const endDate = new Date(input.endDate || currentData.endDate?.toDate?.() || currentData.endDate)
    if (Number.isNaN(startDate.valueOf()) || Number.isNaN(endDate.valueOf()) || endDate <= startDate) {
      throw new HttpsError('invalid-argument', 'Provide a valid election schedule.')
    }
    changes.startDate = startDate
    changes.endDate = endDate
  }
  await ref.update(changes)
  await audit('election_updated', caller, electionId, { changed: Object.keys(changes).filter((key) => key !== 'updatedAt') })
  return { ok: true }
})

export const duplicateElection = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const electionId = assertString(request.data?.electionId, 'election ID', 150)
  const source = await db.collection('elections').doc(electionId).get()
  if (!source.exists) throw new HttpsError('not-found', 'Election not found.')
  const sourceData = source.data()
  const ref = db.collection('elections').doc()
  const candidates = (sourceData.candidates || []).map((candidate) => ({ ...candidate, votes: 0 }))
  await ref.set({
    ...sourceData,
    title: `${sourceData.title} (Copy)`,
    candidates,
    status: 'draft',
    voteCount: 0,
    duplicatedFrom: electionId,
    createdBy: caller.uid,
    createdByName: caller.token.name || caller.token.email || 'Administrator',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  })
  await audit('election_duplicated', caller, ref.id, { sourceElectionId: electionId })
  return { id: ref.id }
})

export const deleteElection = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const electionId = assertString(request.data?.electionId, 'election ID', 150)
  const ref = db.collection('elections').doc(electionId)
  const election = await ref.get()
  if (!election.exists) throw new HttpsError('not-found', 'Election not found.')
  if (Number(election.data().voteCount || 0) > 0) {
    throw new HttpsError('failed-precondition', 'Archive elections with votes instead of deleting them.')
  }
  await ref.delete()
  await audit('election_deleted', caller, electionId)
  return { ok: true }
})

export const requestAdminAccess = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAuth(request)
  const profile = await db.collection('users').doc(caller.uid).get()
  if (!profile.exists) throw new HttpsError('failed-precondition', 'Create your profile before requesting access.')
  const data = request.data || {}
  const reason = assertString(data.reason, 'reason', 2000)
  const existing = await db.collection('adminRequests').where('userId', '==', caller.uid).where('status', '==', 'Pending').limit(1).get()
  if (!existing.empty) throw new HttpsError('already-exists', 'You already have a pending request.')
  const ref = db.collection('adminRequests').doc()
  await ref.set({
    userId: caller.uid,
    name: profile.data().displayName || caller.token.name || '',
    email: profile.data().email || caller.token.email || '',
    organization: assertString(data.organization, 'organization', 180),
    experience: assertString(data.experience, 'experience', 2000),
    reason,
    additionalComments: typeof data.additionalComments === 'string' ? data.additionalComments.slice(0, 2000) : '',
    status: 'Pending',
    submittedAt: FieldValue.serverTimestamp(),
  })
  await audit('admin_request_submitted', caller, ref.id)
  return { id: ref.id }
})

export const reviewAdminRequest = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const requestId = assertString(request.data?.requestId, 'request ID', 150)
  const decision = assertString(request.data?.decision, 'decision', 30)
  if (!['Approved', 'Rejected'].includes(decision)) throw new HttpsError('invalid-argument', 'Invalid review decision.')
  const requestRef = db.collection('adminRequests').doc(requestId)
  let applicantId = ''
  await db.runTransaction(async (transaction) => {
    const application = await transaction.get(requestRef)
    if (!application.exists) throw new HttpsError('not-found', 'Request not found.')
    const data = application.data()
    if (data.status !== 'Pending') throw new HttpsError('failed-precondition', 'This request has already been reviewed.')
    applicantId = data.userId
    transaction.update(requestRef, { status: decision, reviewedBy: caller.uid, reviewedAt: FieldValue.serverTimestamp() })
    if (decision === 'Approved') {
      transaction.update(db.collection('users').doc(applicantId), { role: 'admin', updatedAt: FieldValue.serverTimestamp() })
      transaction.set(db.collection('notifications').doc(), {
        userId: applicantId,
        title: 'Administrator access approved',
        body: 'You can now access the Votely administrator workspace.',
        type: 'admin_access',
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      })
    }
  })
  if (decision === 'Approved') {
    const account = await auth.getUser(applicantId)
    await auth.setCustomUserClaims(applicantId, { ...(account.customClaims || {}), admin: true })
  }
  await audit(`admin_request_${decision.toLowerCase()}`, caller, requestId, { applicantId })
  return { ok: true }
})

export const changeUserRole = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const userId = assertString(request.data?.userId, 'user ID', 150)
  const role = assertString(request.data?.role, 'role', 20)
  if (!['voter', 'admin'].includes(role)) throw new HttpsError('invalid-argument', 'Invalid role.')
  if (userId === caller.uid && role !== 'admin') throw new HttpsError('failed-precondition', 'Transfer super admin before removing your own access.')
  await db.collection('users').doc(userId).update({ role, updatedAt: FieldValue.serverTimestamp() })
  const account = await auth.getUser(userId)
  await auth.setCustomUserClaims(userId, { ...(account.customClaims || {}), admin: role === 'admin' })
  await audit(role === 'admin' ? 'admin_promoted' : 'admin_removed', caller, userId)
  return { ok: true }
})

export const updateUserStatus = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const userId = assertString(request.data?.userId, 'user ID', 150)
  const status = assertString(request.data?.status, 'status', 20)
  if (!['active', 'suspended'].includes(status)) throw new HttpsError('invalid-argument', 'Invalid status.')
  await db.collection('users').doc(userId).update({ status, updatedAt: FieldValue.serverTimestamp() })
  await audit(status === 'active' ? 'user_activated' : 'user_suspended', caller, userId)
  return { ok: true }
})

export const publishResults = onCall({ enforceAppCheck: true, region: 'us-central1' }, async (request) => {
  const caller = requireAdmin(request)
  const electionId = assertString(request.data?.electionId, 'election ID', 150)
  const electionRef = db.collection('elections').doc(electionId)
  const election = await electionRef.get()
  if (!election.exists) throw new HttpsError('not-found', 'Election not found.')
  const data = election.data()
  if (!['closed', 'published'].includes(data.status)) throw new HttpsError('failed-precondition', 'Close the election before publishing results.')
  const candidates = [...(data.candidates || [])].sort((a, b) => Number(b.votes || 0) - Number(a.votes || 0))
  if (!candidates.length) throw new HttpsError('failed-precondition', 'No candidates found.')
  await db.collection('results').doc(electionId).set({
    electionId,
    electionTitle: data.title,
    winner: candidates[0],
    runnerUp: candidates[1] || null,
    candidates,
    totalVotes: Number(data.voteCount || 0),
    eligibleVoters: Number(data.eligibleVoters || 0),
    published: true,
    declaredBy: caller.uid,
    declaredAt: FieldValue.serverTimestamp(),
  })
  await electionRef.update({ status: 'published', updatedAt: FieldValue.serverTimestamp() })
  await audit('results_declared', caller, electionId)
  return { ok: true, winnerId: candidates[0].id }
})
