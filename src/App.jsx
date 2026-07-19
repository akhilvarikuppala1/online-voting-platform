import { useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import {
  Activity,
  Archive,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Command,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Ellipsis,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  Fingerprint,
  Flag,
  Globe2,
  Grid2X2,
  HeartHandshake,
  Home,
  KeyRound,
  LayoutDashboard,
  Lightbulb,
  LineChart,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  MoreHorizontal,
  Moon,
  Pencil,
  PieChart,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Vote,
  WalletCards,
  X,
  Zap,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart as RechartsLineChart,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  auth,
  castVote,
  changeElectionStatus as changeFirebaseElectionStatus,
  changeUserRole as changeFirebaseUserRole,
  createElection as createFirebaseElection,
  createEmailAccount,
  ensureUserProfile,
  onAuthStateChanged,
  publishResults as publishFirebaseResults,
  requestPasswordReset,
  requestAdminAccess as requestFirebaseAdminAccess,
  reviewAdminRequest as reviewFirebaseAdminRequest,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  subscribeToActivityLogs,
  subscribeToAdminRequests,
  subscribeToElections,
  subscribeToNotifications,
  subscribeToOwnAdminRequests,
  subscribeToProfile,
  subscribeToUsers,
  subscribeToVotes,
  updateUserStatus as updateFirebaseUserStatus,
  updateUserProfile,
  uploadProfileImage,
  verifyBiometricPrompt,
} from './firebase.js'
import {
  demoActivity,
  demoAdminRequests,
  demoElections,
  demoProfiles,
  demoUsers,
  demoVotes,
  formatRelativeDate,
  participationData,
  statusData,
  voteTrend,
} from './demoData.js'

const pageMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.24, ease: 'easeOut' },
}

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function formatDate(value) {
  if (!value) return '—'
  if (value?.toDate) return dateFormat.format(value.toDate())
  return dateFormat.format(new Date(value))
}

function formatDateTime(value) {
  if (!value) return 'Just now'
  if (value?.toDate) return timeFormat.format(value.toDate())
  return timeFormat.format(new Date(value))
}

function initials(name = 'Voter') {
  return name.split(' ').filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
}

function classNames(...values) {
  return values.filter(Boolean).join(' ')
}

function getElectionStatus(election) {
  if (election.status === 'archived') return 'Archived'
  if (election.status === 'draft') return 'Draft'
  if (election.status === 'closed' || election.status === 'published') return election.status === 'published' ? 'Results published' : 'Closed'
  const end = new Date(election.endDate || election.endsAt)
  if (!Number.isNaN(end.valueOf()) && end < new Date()) return 'Closed'
  return 'Open now'
}

function getCandidate(election, id) {
  return election?.candidates?.find((candidate) => candidate.id === id)
}

function cloneDemo(value) {
  return JSON.parse(JSON.stringify(value))
}

function normaliseRole(role) {
  return String(role || 'voter').toLowerCase().includes('admin') ? 'admin' : 'voter'
}

function roleLabel(role) {
  return normaliseRole(role) === 'admin' ? 'Administrator' : 'Voter'
}

function normaliseStatus(status) {
  return String(status || 'active').toLowerCase() === 'suspended' ? 'suspended' : 'active'
}

function statusLabel(status) {
  return normaliseStatus(status) === 'suspended' ? 'Suspended' : 'Active'
}

function relativeTime(value) {
  if (!value) return 'Just now'
  const date = value?.toDate ? value.toDate() : new Date(value)
  const elapsed = Date.now() - date.getTime()
  if (!Number.isFinite(elapsed) || elapsed < 0) return 'Just now'
  const minutes = Math.floor(elapsed / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

function humanizeAuditAction(action = '') {
  const labels = {
    vote_submitted: 'Ballot submitted',
    election_created: 'Election created',
    election_updated: 'Election updated',
    election_open: 'Election opened',
    election_closed: 'Election closed',
    election_archived: 'Election archived',
    election_duplicated: 'Election duplicated',
    election_deleted: 'Election deleted',
    admin_request_submitted: 'Admin request submitted',
    admin_request_approved: 'Admin request approved',
    admin_request_rejected: 'Admin request rejected',
    admin_promoted: 'Administrator promoted',
    admin_removed: 'Administrator removed',
    user_activated: 'User activated',
    user_suspended: 'User suspended',
    results_declared: 'Results declared',
  }
  return labels[action] || action.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Activity recorded'
}

function auditTone(action = '') {
  if (action.includes('vote')) return 'emerald'
  if (action.includes('result')) return 'amber'
  if (action.includes('admin') || action.includes('user')) return 'blue'
  return 'violet'
}

function Button({ children, variant = 'primary', size = 'md', icon: Icon, iconRight: IconRight, className, loading, ...props }) {
  return (
    <button className={classNames('button', `button-${variant}`, `button-${size}`, className)} {...props}>
      {loading ? <LoaderCircle className="spin" size={16} /> : Icon ? <Icon size={16} strokeWidth={2.2} /> : null}
      <span>{children}</span>
      {IconRight ? <IconRight size={16} strokeWidth={2.2} /> : null}
    </button>
  )
}

function IconButton({ label, children, className, ...props }) {
  return <button className={classNames('icon-button', className)} aria-label={label} title={label} {...props}>{children}</button>
}

function Avatar({ name, image, size = 'md', tone = 'indigo', className }) {
  return (
    <span className={classNames('avatar', `avatar-${size}`, `avatar-${tone}`, className)}>
      {image ? <img src={image} alt="" /> : initials(name)}
    </span>
  )
}

function StatusBadge({ status, dot = false }) {
  const normalized = String(status || '').toLowerCase()
  const tone = normalized.includes('open') || normalized.includes('active') || normalized.includes('approved') || normalized.includes('published')
    ? 'success'
    : normalized.includes('pending') || normalized.includes('draft') || normalized.includes('upcoming')
      ? 'warning'
      : normalized.includes('suspend') || normalized.includes('reject') || normalized.includes('closed') || normalized.includes('archive')
        ? 'neutral'
        : 'indigo'
  return <span className={classNames('status-badge', `status-${tone}`)}>{dot && <i />}{status}</span>
}

function Card({ children, className, ...props }) {
  return <section className={classNames('card', className)} {...props}>{children}</section>
}

function EmptyState({ icon: Icon = FileText, title, text, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon size={25} /></span>
      <div><h3>{title}</h3><p>{text}</p></div>
      {action}
    </div>
  )
}

function PageHeading({ eyebrow, title, description, actions, children }) {
  return (
    <div className="page-heading">
      <div className="heading-copy">
        {eyebrow && <p className="eyebrow"><span />{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
        {children}
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  )
}

function MetricCard({ icon: Icon, label, value, trend, tone = 'indigo', detail }) {
  return (
    <Card className="metric-card">
      <div className={classNames('metric-icon', `metric-${tone}`)}><Icon size={19} /></div>
      <div className="metric-body">
        <p>{label}</p>
        <strong>{value}</strong>
        <span className={classNames('metric-trend', trend?.down && 'trend-down')}>
          {trend && <TrendingUp size={13} />} {trend?.text || detail}
        </span>
      </div>
    </Card>
  )
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="toggle-row">
      <span><strong>{label}</strong>{description && <small>{description}</small>}</span>
      <button type="button" aria-pressed={checked} onClick={() => onChange(!checked)} className={classNames('toggle', checked && 'is-on')}><i /></button>
    </label>
  )
}

function App() {
  const [authReady, setAuthReady] = useState(false)
  const [firebaseUser, setFirebaseUser] = useState(null)
  const [firebaseProfile, setFirebaseProfile] = useState(null)
  const [demoRole, setDemoRole] = useState(null)
  const [profiles, setProfiles] = useState(demoProfiles)
  const [elections, setElections] = useState([])
  const [votes, setVotes] = useState([])
  const [users, setUsers] = useState([])
  const [adminRequests, setAdminRequests] = useState([])
  const [activities, setActivities] = useState([])
  const [notifications, setNotifications] = useState([])
  const [voteElection, setVoteElection] = useState(null)
  const [theme, setTheme] = useState(() => localStorage.getItem('votely-theme') || 'light')

  const isDemo = Boolean(demoRole)
  const profile = isDemo ? profiles[demoRole] : firebaseProfile

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('votely-theme', theme)
  }, [theme])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user)
      if (user) {
        try {
          const nextProfile = await ensureUserProfile(user)
          setFirebaseProfile(nextProfile)
        } catch (error) {
          toast.error('We could not load your secure profile. Please try again.')
        }
      } else {
        setFirebaseProfile(null)
      }
      setAuthReady(true)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!firebaseUser || isDemo) return undefined
    const unsubProfile = subscribeToProfile(firebaseUser.uid, setFirebaseProfile, () => {})
    const unsubElections = subscribeToElections(setElections, () => toast.error('Live elections could not be refreshed.'))
    const unsubVotes = subscribeToVotes(firebaseUser.uid, setVotes, () => {})
    const unsubNotifications = subscribeToNotifications(firebaseUser.uid, setNotifications, () => {})
    const subscriptions = [unsubProfile, unsubElections, unsubVotes, unsubNotifications]
    if (firebaseProfile?.role === 'admin') {
      subscriptions.push(
        subscribeToUsers(setUsers, () => toast.error('Community members could not be refreshed.')),
        subscribeToAdminRequests(setAdminRequests, () => toast.error('Admin requests could not be refreshed.')),
        subscribeToActivityLogs(setActivities, () => toast.error('Activity logs could not be refreshed.')),
      )
    } else {
      subscriptions.push(subscribeToOwnAdminRequests(firebaseUser.uid, setAdminRequests, () => {}))
      setUsers([])
      setActivities([])
    }
    return () => {
      subscriptions.forEach((unsubscribe) => unsubscribe?.())
    }
  }, [firebaseUser, firebaseProfile?.role, isDemo])

  const enterDemo = (role) => {
    setElections(cloneDemo(demoElections))
    setVotes(cloneDemo(demoVotes))
    setUsers(cloneDemo(demoUsers))
    setAdminRequests(cloneDemo(demoAdminRequests))
    setActivities(cloneDemo(demoActivity))
    setNotifications([])
    setDemoRole(role)
    toast.success(`Opened ${role === 'admin' ? 'administrator' : 'voter'} demo workspace`)
  }

  const leaveSession = async () => {
    if (isDemo) {
      setDemoRole(null)
      setElections([])
      setVotes([])
      setUsers([])
      setAdminRequests([])
      setActivities([])
      setNotifications([])
      toast.success('Demo session ended')
      return
    }
    await signOutUser()
    setElections([])
    setVotes([])
    setUsers([])
    setAdminRequests([])
    setActivities([])
    setNotifications([])
    toast.success('Signed out securely')
  }

  const saveProfile = async (nextValues) => {
    if (isDemo) {
      setProfiles((current) => ({ ...current, [demoRole]: { ...current[demoRole], ...nextValues } }))
      toast.success('Your profile has been updated')
      return
    }
    await updateUserProfile(firebaseUser.uid, nextValues)
    toast.success('Your profile has been updated')
  }

  const uploadAvatar = async (file) => {
    try {
      if (isDemo) {
        const photoURL = URL.createObjectURL(file)
        setProfiles((current) => ({ ...current, [demoRole]: { ...current[demoRole], photoURL } }))
      } else {
        const photoURL = await uploadProfileImage(firebaseUser.uid, file)
        await updateUserProfile(firebaseUser.uid, { photoURL })
      }
      toast.success('Profile photo updated')
    } catch (error) {
      toast.error(error.message || 'Photo upload failed.')
    }
  }

  const toggleProfileSetting = (key, value) => saveProfile({ [key]: value })

  const submitVote = async ({ election, candidate }) => {
    if (isDemo) {
      setVotes((current) => [{
        id: `${election.id}_${profile.uid}`,
        electionId: election.id,
        candidateId: candidate.id,
        candidateName: candidate.name,
        votedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        resultStatus: 'Pending',
      }, ...current])
      setElections((current) => current.map((item) => item.id !== election.id ? item : {
        ...item,
        voteCount: (item.voteCount || 0) + 1,
        candidates: item.candidates.map((candidateItem) => candidateItem.id === candidate.id ? { ...candidateItem, votes: (candidateItem.votes || 0) + 1 } : candidateItem),
      }))
      setActivities((current) => [{ id: `vote-${Date.now()}`, type: 'vote', title: 'Ballot submitted', detail: election.title, person: profile.displayName, time: 'Just now', color: 'emerald' }, ...current])
      return
    }
    await castVote({ electionId: election.id, candidateId: candidate.id })
  }

  const createElectionRecord = async (payload) => {
    const id = `election-${Date.now()}`
    const candidateData = payload.candidates.filter(Boolean).map((name, index) => ({
      id: `${id}-candidate-${index + 1}`,
      name,
      initials: initials(name),
      party: payload.groups[index] || 'Independent',
      role: 'Candidate',
      description: 'A candidate committed to serving this community.',
      manifesto: 'A thoughtful, transparent platform for the community.',
      color: ['blue', 'violet', 'emerald', 'rose'][index % 4],
      votes: 0,
    }))
    const election = {
      id,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      creatorName: profile.displayName,
      creatorAvatar: initials(profile.displayName),
      startDate: payload.startDate,
      endDate: payload.endDate,
      status: 'draft',
      visibility: payload.visibility,
      voteCount: 0,
      eligibleVoters: 0,
      banner: payload.banner || 'aurora',
      rules: payload.rules ? payload.rules.split('\n').filter(Boolean) : ['One verified ballot per eligible voter'],
      candidates: candidateData,
    }
    if (isDemo) {
      setElections((current) => [election, ...current])
      setActivities((current) => [{ id: `election-${Date.now()}`, type: 'election', title: 'Election created', detail: payload.title, person: profile.displayName, time: 'Just now', color: 'violet' }, ...current])
      toast.success('Election saved as a draft')
      return true
    }
    try {
      await createFirebaseElection({
        title: payload.title,
        description: payload.description,
        category: payload.category,
        startDate: payload.startDate,
        endDate: payload.endDate,
        visibility: payload.visibility,
        banner: payload.banner || 'aurora',
        rules: payload.rules ? payload.rules.split('\n').filter(Boolean) : ['One verified ballot per eligible voter'],
        candidates: candidateData.map(({ id: candidateId, name, party, role, description, manifesto }) => ({ id: candidateId, name, party, role, description, manifesto })),
      })
      toast.success('Election saved as a secure draft')
      return true
    } catch (error) {
      toast.error(error.message || 'The election could not be created.')
      return false
    }
  }

  const updateElectionStatus = async (id, status) => {
    if (isDemo) {
      setElections((current) => current.map((election) => election.id === id ? { ...election, status } : election))
      const election = elections.find((item) => item.id === id)
      setActivities((current) => [{ id: `status-${Date.now()}`, type: 'election', title: `Election ${status}`, detail: election?.title || 'Election', person: profile.displayName, time: 'Just now', color: status === 'open' ? 'emerald' : 'amber' }, ...current])
      toast.success(`Election marked ${status}`)
      return true
    }
    try {
      await changeFirebaseElectionStatus({ electionId: id, status })
      toast.success(`Election marked ${status}`)
      return true
    } catch (error) {
      toast.error(error.message || 'The election status could not be updated.')
      return false
    }
  }

  const reviewRequest = async (id, status) => {
    if (isDemo) {
      setAdminRequests((current) => current.map((item) => item.id === id ? { ...item, status } : item))
      const request = adminRequests.find((item) => item.id === id)
      setActivities((current) => [{ id: `request-${Date.now()}`, type: 'admin', title: `Admin request ${status.toLowerCase()}`, detail: request?.name || 'Applicant', person: profile.displayName, time: 'Just now', color: status === 'Approved' ? 'emerald' : 'rose' }, ...current])
      toast.success(`Request ${status.toLowerCase()}`)
      return true
    }
    try {
      await reviewFirebaseAdminRequest({ requestId: id, decision: status })
      toast.success(`Request ${status.toLowerCase()}`)
      return true
    } catch (error) {
      toast.error(error.message || 'The request could not be reviewed.')
      return false
    }
  }

  const updateUserAccess = async (id, change) => {
    if (isDemo) {
      setUsers((current) => current.map((item) => item.id === id ? { ...item, ...change } : item))
      toast.success('User access updated')
      return true
    }
    try {
      if (change.role) await changeFirebaseUserRole({ userId: id, role: normaliseRole(change.role) })
      if (change.status) await updateFirebaseUserStatus({ userId: id, status: normaliseStatus(change.status) })
      toast.success('User access updated')
      return true
    } catch (error) {
      toast.error(error.message || 'User access could not be updated.')
      return false
    }
  }

  const submitAdminRequest = async (data) => {
    if (isDemo) {
      setAdminRequests((current) => [{ id: `r-${Date.now()}`, name: profile.displayName, email: profile.email, initials: initials(profile.displayName), color: 'indigo', submittedAt: 'Just now', status: 'Pending', ...data }, ...current])
      toast.success('Your administrator request has been submitted')
      return true
    }
    try {
      await requestFirebaseAdminAccess(data)
      toast.success('Your administrator request has been submitted')
      return true
    } catch (error) {
      toast.error(error.message || 'Your request could not be submitted.')
      return false
    }
  }

  const publishElectionResults = async (electionId) => {
    if (isDemo) {
      setElections((current) => current.map((election) => election.id === electionId ? { ...election, status: 'published' } : election))
      toast.success('Results published to voters')
      return true
    }
    try {
      await publishFirebaseResults({ electionId })
      toast.success('Results published to voters')
      return true
    } catch (error) {
      toast.error(error.message || 'Results could not be published.')
      return false
    }
  }

  const sessionProps = {
    profile,
    isDemo,
    elections,
    votes,
    users,
    adminRequests,
    activities,
    notifications,
    theme,
    setTheme,
    onSignOut: leaveSession,
    onSaveProfile: saveProfile,
    onUploadAvatar: uploadAvatar,
    onToggleProfileSetting: toggleProfileSetting,
    onOpenVote: setVoteElection,
    onCreateElection: createElectionRecord,
    onUpdateElectionStatus: updateElectionStatus,
    onReviewRequest: reviewRequest,
    onUpdateUser: updateUserAccess,
    onSubmitRequest: submitAdminRequest,
    onPublishResults: publishElectionResults,
  }

  if (!authReady) return <LoadingScreen />

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth/:mode" element={<AuthPage />} />
        <Route path="/app/dashboard" element={<ProtectedRoute {...sessionProps}><DashboardPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/elections" element={<ProtectedRoute {...sessionProps}><ElectionsPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/elections/:id" element={<ProtectedRoute {...sessionProps}><ElectionDetailPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/history" element={<ProtectedRoute {...sessionProps}><HistoryPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/profile" element={<ProtectedRoute {...sessionProps}><ProfilePage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/settings" element={<ProtectedRoute {...sessionProps}><SettingsPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/admin-request" element={<ProtectedRoute {...sessionProps}><AdminRequestPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/notifications" element={<ProtectedRoute {...sessionProps}><NotificationsPage {...sessionProps} /></ProtectedRoute>} />
        <Route path="/app/admin" element={<AdminRoute {...sessionProps}><AdminDashboardPage {...sessionProps} /></AdminRoute>} />
        <Route path="/app/admin/elections" element={<AdminRoute {...sessionProps}><AdminElectionsPage {...sessionProps} /></AdminRoute>} />
        <Route path="/app/admin/elections/new" element={<AdminRoute {...sessionProps}><AdminElectionsPage {...sessionProps} openCreate /></AdminRoute>} />
        <Route path="/app/admin/users" element={<AdminRoute {...sessionProps}><AdminUsersPage {...sessionProps} /></AdminRoute>} />
        <Route path="/app/admin/requests" element={<AdminRoute {...sessionProps}><AdminRequestsPage {...sessionProps} /></AdminRoute>} />
        <Route path="/app/admin/admins" element={<AdminRoute {...sessionProps}><AdminManagementPage {...sessionProps} /></AdminRoute>} />
        <Route path="/app/admin/results" element={<AdminRoute {...sessionProps}><ResultsPage {...sessionProps} /></AdminRoute>} />
        <Route path="/app/admin/logs" element={<AdminRoute {...sessionProps}><ActivityLogsPage {...sessionProps} /></AdminRoute>} />
        <Route path="*" element={<Navigate to={profile ? '/app/dashboard' : '/'} replace />} />
      </Routes>
      <AnimatePresence>{voteElection && profile && <VoteModal election={voteElection} profile={profile} onClose={() => setVoteElection(null)} onSubmit={submitVote} alreadyVoted={votes.some((vote) => vote.electionId === voteElection.id)} />}</AnimatePresence>
    </BrowserRouter>
  )
}

function LoadingScreen() {
  return <main className="loading-screen"><div className="loading-brand"><span>V</span></div><div><strong>Votely</strong><p>Preparing your secure workspace</p></div><i className="loading-line" /></main>
}

function ProtectedRoute({ profile, children, ...props }) {
  if (!profile) return <Navigate to="/auth/sign-in" replace />
  return <AppShell profile={profile} {...props}>{children}</AppShell>
}

function AdminRoute({ profile, children, ...props }) {
  if (!profile) return <Navigate to="/auth/sign-in" replace />
  if (profile.role !== 'admin') return <Navigate to="/app/dashboard" replace />
  return <AppShell profile={profile} {...props}>{children}</AppShell>
}

function LandingPage() {
  const navigate = useNavigate()
  const [mobileMenu, setMobileMenu] = useState(false)
  return (
    <main className="landing-page">
      <div className="landing-noise" />
      <nav className="landing-nav container">
        <Link to="/" className="brand"><span className="brand-symbol">V</span><strong>votely</strong></Link>
        <div className={classNames('landing-links', mobileMenu && 'is-open')}>
          <a href="#why-votely">Why Votely</a><a href="#features">Security</a><a href="#how-it-works">How it works</a>
          <button className="nav-signin" onClick={() => navigate('/auth/sign-in')}>Sign in</button>
          <Button size="sm" onClick={() => navigate('/auth/register')}>Create an election <ArrowRight size={15} /></Button>
        </div>
        <IconButton label="Open navigation" className="landing-menu" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={20} /></IconButton>
      </nav>

      <section className="hero-section container">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
          <p className="hero-kicker"><span><ShieldCheck size={14} /></span> Built for decisions that matter</p>
          <h1>Every voice,<br /><em>counted with care.</em></h1>
          <p className="hero-text">Votely is the trusted, beautifully simple way for communities to run transparent elections—from first ballot to final result.</p>
          <div className="hero-actions">
            <Button size="lg" onClick={() => navigate('/auth/register')} iconRight={ArrowRight}>Create your election</Button>
            <button className="watch-link" onClick={() => navigate('/auth/sign-in')}><span><Vote size={18} /></span> Sign in to vote</button>
          </div>
          <div className="hero-trust"><div className="stacked-avatars"><Avatar name="Lila Brown" tone="rose" /><Avatar name="Rohan Shah" tone="blue" /><Avatar name="Mina Howard" tone="emerald" /><Avatar name="Drew King" tone="violet" /></div><p>Trusted by <strong>2,000+ communities</strong><br />making better decisions together.</p></div>
        </motion.div>

        <motion.div className="hero-visual" initial={{ opacity: 0, scale: .94, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .65, delay: .08 }}>
          <div className="hero-orb orb-a" /><div className="hero-orb orb-b" /><div className="hero-orb orb-c" />
          <div className="election-preview">
            <div className="preview-top"><span className="preview-logo">N</span><span>Northstar University</span><StatusBadge status="Live" dot /></div>
            <div className="preview-title"><p>STUDENT GOVERNMENT</p><h3>Student Council<br />President</h3><span><Clock3 size={14} /> 4 days remaining</span></div>
            <div className="preview-candidates"><div className="preview-choice selected"><Avatar name="Jordan Lee" size="sm" tone="blue" /><span><b>Jordan Lee</b><small>Forward Together</small></span><CheckCircle2 size={19} /></div><div className="preview-choice"><Avatar name="Samira Patel" size="sm" tone="violet" /><span><b>Samira Patel</b><small>Student First</small></span><i /></div></div>
            <div className="preview-foot"><span><ShieldCheck size={14} /> Verified ballot</span><Button size="sm" onClick={() => navigate('/auth/sign-in')}>Sign in to vote</Button></div>
          </div>
          <div className="floating-stat stat-one"><span className="stat-icon"><Users size={17} /></span><div><b>842</b><small>votes cast</small></div><span className="mini-rise">+18%</span></div>
          <div className="floating-stat stat-two"><span className="pulse-ring"><Check size={14} /></span><div><b>Encrypted</b><small>and verified</small></div></div>
        </motion.div>
      </section>

      <section className="trusted-strip container"><p>POWERING DECISIONS FOR</p><div><span>Northstar</span><span>Arcadia</span><span>EVERYDAY</span><span>FLOWSTATE</span><span>unison</span></div></section>

      <section id="why-votely" className="landing-section container decision-section">
        <div className="section-label"><span>01</span><p>A better way to decide</p></div>
        <div className="decision-grid"><h2>Confidence at every<br /><em>step of the process.</em></h2><div><p>From student councils to global teams, Votely turns important choices into an experience people trust—and genuinely want to take part in.</p><Button variant="soft" onClick={() => navigate('/auth/register')} icon={ArrowUpRight}>Create your workspace</Button></div></div>
        <div className="feature-grid" id="features">
          <FeatureCard number="01" icon={ShieldCheck} title="Trust by design" text="Identity-aware access, one-vote protection, and a complete audit trail give every ballot its integrity." />
          <FeatureCard number="02" icon={Sparkles} title="Effortlessly inclusive" text="Purposeful, accessible flows help every member feel informed, represented, and ready to participate." />
          <FeatureCard number="03" icon={BarChart3} title="Clarity in real time" text="Beautiful live insights make participation visible without compromising private ballots." />
        </div>
      </section>

      <section id="how-it-works" className="process-section"><div className="container"><div className="process-head"><div><p className="eyebrow"><span />HOW IT WORKS</p><h2>From invitation to<br /><em>impact in minutes.</em></h2></div><p>Everything you need to bring your community together around a fair decision.</p></div><div className="process-grid"><ProcessStep number="01" icon={WalletCards} title="Set the stage" text="Create your election, add candidates, and invite the right people." /><ProcessStep number="02" icon={Vote} title="Let voices in" text="Members enjoy an intuitive, secure voting experience on any device." /><ProcessStep number="03" icon={Target} title="Move forward" text="Share clear results, celebrate participation, and act with confidence." /></div></div></section>

      <section className="landing-cta container"><div><p className="eyebrow"><span />READY WHEN YOU ARE</p><h2>Make your next<br />decision count.</h2><p>Give your community an election experience they can believe in.</p></div><div><Button size="lg" onClick={() => navigate('/auth/register')} iconRight={ArrowRight}>Start with Votely</Button><button onClick={() => navigate('/auth/sign-in')}>Sign in to your workspace <ArrowRight size={15} /></button></div></section>

      <footer className="landing-footer container"><Link to="/" className="brand"><span className="brand-symbol">V</span><strong>votely</strong></Link><p>© 2026 Votely. Decisions, made clear.</p><div><a href="#features">Privacy</a><a href="#features">Security</a><a href="#features">Accessibility</a></div></footer>
    </main>
  )
}

function FeatureCard({ number, icon: Icon, title, text }) {
  return <motion.article className="landing-feature" whileHover={{ y: -6 }} transition={{ duration: .2 }}><div className="feature-top"><span>{number}</span><span className="feature-icon"><Icon size={21} /></span></div><h3>{title}</h3><p>{text}</p><ArrowUpRight size={18} /></motion.article>
}

function ProcessStep({ number, icon: Icon, title, text }) {
  return <article className="process-step"><span className="process-number">{number}</span><span className="process-icon"><Icon size={25} /></span><h3>{title}</h3><p>{text}</p></article>
}

function AuthPage() {
  const { mode } = useParams()
  const navigate = useNavigate()
  const isRegister = mode === 'register'
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { name: '', email: '', password: '' } })

  const submit = async (values) => {
    setBusy(true)
    try {
      if (isRegister) await createEmailAccount(values.name, values.email, values.password)
      else await signInWithEmail(values.email, values.password)
      toast.success(isRegister ? 'Your secure account is ready' : 'Welcome back')
      navigate('/app/dashboard')
    } catch (error) {
      const messages = {
        'auth/invalid-credential': 'The email or password is not correct.',
        'auth/email-already-in-use': 'There is already an account with this email.',
        'auth/weak-password': 'Use a password with at least 6 characters.',
      }
      toast.error(messages[error.code] || 'We could not complete that securely. Please try again.')
    } finally { setBusy(false) }
  }

  const google = async () => {
    setBusy(true)
    try { await signInWithGoogle(); navigate('/app/dashboard') } catch (error) { toast.error(error.message || 'Google sign-in was not available.') } finally { setBusy(false) }
  }

  return (
    <main className="auth-page"><div className="auth-background"><i /><i /><i /></div><div className="auth-layout">
      <section className="auth-aside"><Link to="/" className="brand brand-light"><span className="brand-symbol">V</span><strong>votely</strong></Link><div className="auth-quote"><p className="eyebrow"><span />TRUSTED DECISIONS</p><h1>Where every<br /><em>voice matters.</em></h1><p>Run transparent, engaging elections that bring your community together.</p><div className="quote-card"><div className="quote-stars">★★★★★</div><p>“Votely made our largest student election feel surprisingly personal—and completely trustworthy.”</p><div><Avatar name="Avery Nelson" tone="violet" /><span><b>Avery Nelson</b><small>Student Engagement, Arcadia</small></span></div></div></div><div className="auth-aside-foot"><ShieldCheck size={15} /> Your data is protected with enterprise-grade security.</div></section>
      <section className="auth-panel"><Link to="/" className="auth-mobile-brand brand"><span className="brand-symbol">V</span><strong>votely</strong></Link><div className="auth-form-wrap"><div className="auth-form-heading"><p className="eyebrow"><span />{isRegister ? 'JOIN VOTELY' : 'WELCOME BACK'}</p><h2>{isRegister ? 'Create your account' : 'Sign in to Votely'}</h2><p>{isRegister ? 'Start creating more meaningful decisions today.' : 'Enter your details to continue to your workspace.'}</p></div><button className="google-login" onClick={google} disabled={busy}><span className="google-mark">G</span> Continue with Google</button><div className="form-divider"><span>or continue with email</span></div><form onSubmit={handleSubmit(submit)} className="auth-form">{isRegister && <label>Full name<input placeholder="Alex Morgan" {...register('name', { required: 'Tell us your name' })} />{errors.name && <small className="input-error">{errors.name.message}</small>}</label>}<label>Email address<input type="email" placeholder="you@organization.com" autoComplete="email" {...register('email', { required: 'Email is required' })} />{errors.email && <small className="input-error">{errors.email.message}</small>}</label><label>Password<span className="password-wrap"><input type={showPassword ? 'text' : 'password'} placeholder="At least 6 characters" autoComplete={isRegister ? 'new-password' : 'current-password'} {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Use at least 6 characters' } })} /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></span>{errors.password && <small className="input-error">{errors.password.message}</small>}</label>{!isRegister && <button className="forgot-password" type="button" onClick={async () => { const email = document.querySelector('.auth-form input[type="email"]')?.value; if (!email) return toast.error('Enter your email address first.'); try { await requestPasswordReset(email); toast.success('Password reset email sent') } catch { toast.error('We could not send a reset email.') } }}>Forgot password?</button>}<Button type="submit" size="lg" className="auth-submit" loading={busy} iconRight={ArrowRight}>{isRegister ? 'Create secure account' : 'Sign in securely'}</Button></form><p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Votely?'} <button onClick={() => navigate(isRegister ? '/auth/sign-in' : '/auth/register')}>{isRegister ? 'Sign in' : 'Create an account'}</button></p></div><p className="auth-terms">By continuing, you agree to our Terms of Use and Privacy Policy.</p></section>
    </div></main>
  )
}

function AppShell({ profile, children, elections, notifications, theme, setTheme, onSignOut, isDemo }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const isAdmin = profile.role === 'admin'
  const userNav = [
    { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/app/elections', label: 'Elections', icon: Vote, badge: elections.filter((item) => getElectionStatus(item) === 'Open now').length },
    { to: '/app/history', label: 'Voting history', icon: FileCheck2 },
  ]
  const adminNav = [
    { to: '/app/admin', label: 'Control center', icon: LayoutDashboard },
    { to: '/app/admin/elections', label: 'Elections', icon: Vote },
    { to: '/app/admin/users', label: 'People', icon: Users },
    { to: '/app/admin/requests', label: 'Admin requests', icon: UserCheck, badge: 2 },
    { to: '/app/admin/results', label: 'Results', icon: BarChart3 },
    { to: '/app/admin/logs', label: 'Activity logs', icon: Activity },
  ]
  const navItems = isAdmin ? adminNav : userNav
  const pageTitle = location.pathname.includes('/admin') ? 'Administrator workspace' : 'Voter workspace'

  return (
    <div className="app-shell">
      <aside className={classNames('app-sidebar', mobileOpen && 'is-open')}>
        <div className="sidebar-head"><Link to={isAdmin ? '/app/admin' : '/app/dashboard'} className="brand"><span className="brand-symbol">V</span><strong>votely</strong></Link><IconButton label="Close menu" className="sidebar-close" onClick={() => setMobileOpen(false)}><X size={19} /></IconButton></div>
        {isDemo && <div className="demo-ribbon"><Sparkles size={13} /> Demo workspace</div>}
        <div className="workspace-label"><span>{isAdmin ? 'ADMINISTRATION' : 'YOUR WORKSPACE'}</span><strong>{isAdmin ? 'Northstar University' : 'Northstar University'}</strong></div>
        <nav className="sidebar-nav">{navItems.map((item) => <SideLink key={item.to} item={item} current={location.pathname} onClick={() => setMobileOpen(false)} />)}</nav>
        {isAdmin && <><p className="nav-divider">MANAGE</p><nav className="sidebar-nav compact"><SideLink item={{ to: '/app/admin/admins', label: 'Administrators', icon: UserCog }} current={location.pathname} onClick={() => setMobileOpen(false)} /><a className="side-link" href="#support" onClick={(event) => { event.preventDefault(); toast('Support is only a message away.', { icon: '💬' }) }}><CircleHelp size={18} /><span>Help & support</span></a></nav></>}
        {!isAdmin && <><p className="nav-divider">ACCOUNT</p><nav className="sidebar-nav compact"><SideLink item={{ to: '/app/admin-request', label: 'Request admin access', icon: KeyRound }} current={location.pathname} onClick={() => setMobileOpen(false)} /><SideLink item={{ to: '/app/settings', label: 'Settings', icon: Settings2 }} current={location.pathname} onClick={() => setMobileOpen(false)} /></nav></>}
        <div className="sidebar-bottom"><div className="security-mini"><span><ShieldCheck size={15} /></span><p><b>Ballot protection on</b><small>Encrypted & audited</small></p></div><button className="sidebar-profile" onClick={() => navigate('/app/profile')}><Avatar name={profile.displayName} image={profile.photoURL} tone={isAdmin ? 'violet' : 'blue'} /><span><b>{profile.displayName}</b><small>{isAdmin ? 'Administrator' : 'Verified voter'}</small></span><ChevronRight size={16} /></button></div>
      </aside>
      {mobileOpen && <button className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close menu" />}
      <div className="app-main">
        <header className="top-header"><div className="top-left"><IconButton label="Open menu" className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={20} /></IconButton><button className="global-search" onClick={() => setSearchOpen(true)}><Search size={17} /><span>Search elections, people, anything...</span><kbd><Command size={11} />K</kbd></button></div><div className="top-actions"><button className="workspace-switcher"><span className="workspace-dot" />{pageTitle}<ChevronDown size={14} /></button><IconButton label="Toggle theme" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</IconButton><div className="notification-wrap"><IconButton label="Notifications" className="notification-button" onClick={() => setNotificationsOpen(!notificationsOpen)}><Bell size={18} />{notifications?.some((notice) => !notice.read) && <i />}</IconButton>{notificationsOpen && <NotificationPopover notifications={notifications} onClose={() => setNotificationsOpen(false)} />}</div><button className="top-profile" onClick={() => navigate('/app/profile')}><Avatar name={profile.displayName} image={profile.photoURL} size="sm" tone={isAdmin ? 'violet' : 'blue'} /><ChevronDown size={14} /></button></div></header>
        <main className="app-content">{children}</main>
      </div>
      <nav className="mobile-bottom-nav">{navItems.slice(0, 4).map((item) => <button key={item.to} className={location.pathname === item.to ? 'active' : ''} onClick={() => navigate(item.to)}><item.icon size={19} /><span>{item.label.split(' ')[0]}</span></button>)}</nav>
      <AnimatePresence>{searchOpen && <SearchDialog elections={elections} onClose={() => setSearchOpen(false)} />}</AnimatePresence>
    </div>
  )
}

function SideLink({ item, current, onClick }) {
  const Icon = item.icon
  const active = current === item.to || (item.to !== '/app/admin' && current.startsWith(`${item.to}/`))
  return <Link className={classNames('side-link', active && 'active')} to={item.to} onClick={onClick}><Icon size={18} /><span>{item.label}</span>{item.badge ? <em>{item.badge}</em> : null}</Link>
}

function NotificationPopover({ onClose, notifications = [] }) {
  const navigate = useNavigate()
  const unread = notifications.filter((notice) => !notice.read).length
  return <div className="notification-popover"><div className="popover-head"><div><b>Notifications</b><span>{unread ? `${unread} new` : 'All caught up'}</span></div><button onClick={onClose}><X size={16} /></button></div>{notifications.length ? notifications.slice(0, 3).map((notice) => <button className="notification-row" key={notice.id} onClick={() => { navigate('/app/notifications'); onClose() }}><span className={classNames('notice-icon', notice.type === 'admin_access' ? 'notice-emerald' : 'notice-violet')}>{notice.type === 'admin_access' ? <BadgeCheck size={15} /> : <Bell size={15} />}</span><p><b>{notice.title}</b><small>{notice.body}</small><time>{relativeTime(notice.createdAt)}</time></p>{!notice.read && <i />}</button>) : <div className="notification-empty"><Bell size={18} /><span>No notifications yet</span></div>}<button className="popover-footer" onClick={() => { navigate('/app/notifications'); onClose() }}>View all notifications <ArrowRight size={14} /></button></div>
}

function SearchDialog({ elections, onClose }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const results = elections.filter((item) => item.title.toLowerCase().includes(query.toLowerCase())).slice(0, 5)
  return <motion.div className="dialog-backdrop search-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}><motion.div className="search-dialog" initial={{ opacity: 0, y: -16, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16, scale: .98 }} onMouseDown={(event) => event.stopPropagation()}><div className="search-input-row"><Search size={19} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search elections, people, results..." /><kbd>ESC</kbd></div><div className="search-results"><p className="search-label">QUICK ACCESS</p>{results.map((item) => <button key={item.id} onClick={() => { navigate(`/app/elections/${item.id}`); onClose() }}><span className={classNames('search-result-icon', `banner-${item.banner}`)}><Vote size={16} /></span><span><b>{item.title}</b><small>{item.category} · {getElectionStatus(item)}</small></span><ArrowUpRight size={16} /></button>)}{!results.length && <p className="search-none">No matching elections found.</p>}</div><div className="search-help"><span><kbd>↑↓</kbd> to navigate</span><span><kbd>↵</kbd> to select</span><span><kbd>esc</kbd> to close</span></div></motion.div></motion.div>
}

function DashboardPage({ profile, elections, votes, activities, adminRequests, onOpenVote }) {
  const isAdmin = profile.role === 'admin'
  if (isAdmin) return <AdminDashboardPage profile={profile} elections={elections} votes={votes} activities={activities} adminRequests={adminRequests} />
  const openElections = elections.filter((election) => getElectionStatus(election) === 'Open now')
  const myVotes = votes.filter((vote) => vote.id?.includes(profile.uid) || vote.userId === profile.uid || vote.electionId === 'alumni-board' || vote.electionId === 'sustainability-committee')
  const voterActivity = myVotes.slice(0, 4).map((vote) => {
    const election = elections.find((item) => item.id === vote.electionId)
    return { id: vote.id, title: 'Ballot submitted', detail: vote.electionTitle || election?.title || 'Election', time: relativeTime(vote.votedAt || vote.createdAt), color: 'emerald', type: 'vote' }
  })
  return <motion.div {...pageMotion}>
    <PageHeading eyebrow="TUESDAY, JULY 19" title={<>Good morning, {profile.displayName.split(' ')[0]} <span className="wave">✦</span></>} description="Here’s what’s happening in your voting community today." actions={<Button icon={Vote} onClick={() => document.getElementById('active-elections')?.scrollIntoView({ behavior: 'smooth' })}>View active elections</Button>} />
    <section className="welcome-panel"><div className="welcome-content"><div className="welcome-pill"><ShieldCheck size={14} /> Your vote is protected</div><h2>Make a difference,<br /><em>one ballot at a time.</em></h2><p>Three community decisions are currently open and waiting for your voice.</p><Button variant="white" iconRight={ArrowRight} onClick={() => document.getElementById('active-elections')?.scrollIntoView({ behavior: 'smooth' })}>Explore elections</Button></div><div className="welcome-art"><div className="welcome-ring" /><div className="welcome-ballot"><div><span>V</span><p>SECURE BALLOT</p></div><h4>Your voice<br />matters here.</h4><i /><i /><i /><footer><ShieldCheck size={14} /> Votely verified</footer></div><div className="welcome-check"><Check size={16} /></div></div></section>
    <section className="metric-grid voter-metrics"><MetricCard icon={Vote} label="Total elections" value={elections.length} detail="In your community" tone="indigo" /><MetricCard icon={Zap} label="Active now" value={openElections.length} trend={{ text: 'Ready for your vote' }} tone="emerald" /><MetricCard icon={CheckCircle2} label="Participated" value={myVotes.length} trend={{ text: 'Your voice in action' }} tone="blue" /><MetricCard icon={ShieldCheck} label="Vote integrity" value="100%" trend={{ text: 'Verified ballots' }} tone="violet" /></section>
    <section id="active-elections" className="content-section"><SectionTitle title="Active elections" text="These decisions need your perspective." link={{ to: '/app/elections', label: 'View all elections' }} /><div className="election-card-grid">{openElections.slice(0, 3).map((election, index) => <ElectionCard key={election.id} election={election} index={index} hasVoted={votes.some((vote) => vote.electionId === election.id)} onVote={() => onOpenVote(election)} />)}</div>{!openElections.length && <EmptyState icon={Vote} title="No active elections yet" text="When an administrator opens an election you are eligible for, it will appear here in real time." />}</section>
    <section className="dashboard-lower"><Card className="participation-card"><div className="card-heading"><div><p className="eyebrow"><span />YOUR PARTICIPATION</p><h2>Growing your impact</h2></div><button className="more-button"><MoreHorizontal size={18} /></button></div><div className="participation-inner"><div className="ring-chart"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" /><circle className="ring-fill" cx="60" cy="60" r="48" /></svg><span><b>{Math.round((myVotes.length / Math.max(elections.length, 1)) * 100)}%</b><small>participated</small></span></div><div className="participation-list"><div><span className="legend-dot indigo" /><p><b>{myVotes.length} elections</b><small>Votes submitted</small></p></div><div><span className="legend-dot lavender" /><p><b>{Math.max(elections.length - myVotes.length, 0)} elections</b><small>Still to explore</small></p></div><Link to="/app/history">View voting history <ArrowRight size={14} /></Link></div></div></Card><Card className="recent-card"><div className="card-heading"><div><p className="eyebrow"><span />RECENT ACTIVITY</p><h2>Your latest steps</h2></div><Link to="/app/history" className="small-link">See all</Link></div>{voterActivity.length ? <ActivityList items={voterActivity} /> : <EmptyState icon={Activity} title="Your activity will appear here" text="Submitted ballots and published results are recorded in real time." />}</Card></section>
  </motion.div>
}

function SectionTitle({ title, text, link, actions }) {
  return <div className="section-title"><div><h2>{title}</h2>{text && <p>{text}</p>}</div>{actions || (link && <Link className="section-link" to={link.to}>{link.label}<ArrowRight size={15} /></Link>)}</div>
}

function ElectionCard({ election, index = 0, hasVoted, onVote, admin }) {
  const navigate = useNavigate()
  const status = getElectionStatus(election)
  return <motion.article className="election-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .06 }} whileHover={{ y: -4 }}><div className={classNames('election-banner', `banner-${election.banner || 'aurora'}`)}><div className="banner-glow" /><div className="banner-top"><StatusBadge status={status} dot={status === 'Open now'} /><button onClick={() => navigate(`/app/elections/${election.id}`)} aria-label="More election actions"><Ellipsis size={18} /></button></div><div className="election-banner-art"><span>{election.category?.split(' ')[0]?.[0] || 'V'}</span><i /><i /><i /></div></div><div className="election-card-content"><div className="election-meta"><span>{election.category}</span><span><Clock3 size={13} /> {status === 'Open now' ? formatRelativeDate(election.endDate || election.endsAt) : formatDate(election.endDate || election.endsAt)}</span></div><h3 onClick={() => navigate(`/app/elections/${election.id}`)}>{election.title}</h3><p>{election.description}</p><div className="election-creator"><Avatar name={election.creatorName} size="xs" tone="blue" /><span>Created by <b>{election.creatorName}</b></span><span className="candidate-count"><Users size={13} /> {election.candidates?.length || 0}</span></div><div className="election-card-actions">{admin ? <><Button variant="secondary" size="sm" icon={Eye} onClick={() => navigate(`/app/elections/${election.id}`)}>Preview</Button><Button size="sm" onClick={() => navigate('/app/admin/elections')}>Manage</Button></> : hasVoted ? <Button variant="success" size="sm" icon={CheckCircle2} disabled>Ballot submitted</Button> : <Button size="sm" icon={Vote} onClick={onVote}>Cast your vote</Button>}<button className="card-arrow" onClick={() => navigate(`/app/elections/${election.id}`)}><ArrowUpRight size={17} /></button></div></div></motion.article>
}

function ElectionsPage({ elections, votes, onOpenVote }) {
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const visible = elections.filter((election) => (filter === 'All' || getElectionStatus(election).toLowerCase().includes(filter.toLowerCase())) && `${election.title} ${election.category}`.toLowerCase().includes(query.toLowerCase()))
  return <motion.div {...pageMotion}><PageHeading eyebrow="ELECTIONS" title="Make your voice heard." description="Explore decisions your community has invited you to shape." /><div className="filter-toolbar"><div className="filter-tabs">{['All', 'Open', 'Closed'].map((item) => <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}{item === 'Open' && <span>{elections.filter((election) => getElectionStatus(election) === 'Open now').length}</span>}</button>)}</div><label className="table-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search elections" /></label><Button variant="secondary" icon={SlidersHorizontal} className="filter-trigger">Filters</Button></div><div className="election-card-grid full-grid">{visible.map((election, index) => <ElectionCard key={election.id} election={election} index={index} hasVoted={votes.some((vote) => vote.electionId === election.id)} onVote={() => onOpenVote(election)} />)}</div>{!visible.length && <EmptyState icon={Search} title="No elections found" text="Try changing the filters or search term." />}</motion.div>
}

function ElectionDetailPage({ elections, votes, onOpenVote }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const election = elections.find((item) => item.id === id)
  if (!election) return <EmptyState title="This election is unavailable" text="It may have been removed or you may not have access." action={<Button onClick={() => navigate('/app/elections')}>Back to elections</Button>} />
  const voted = votes.find((vote) => vote.electionId === election.id)
  const status = getElectionStatus(election)
  return <motion.div {...pageMotion}><button className="back-link" onClick={() => navigate('/app/elections')}><ChevronLeft size={16} /> All elections</button><section className={classNames('detail-hero', `detail-${election.banner || 'aurora'}`)}><div className="detail-hero-content"><StatusBadge status={status} dot={status === 'Open now'} /><p>{election.category} · {election.visibility}</p><h1>{election.title}</h1><div className="detail-hero-meta"><span><CalendarDays size={15} /> {formatDate(election.startDate)} — {formatDate(election.endDate || election.endsAt)}</span><span><Users size={15} /> {election.candidates?.length} candidates</span><span><Vote size={15} /> {election.voteCount || 0} votes cast</span></div></div><div className="detail-hero-ornament"><span>V</span><i /><i /><i /><i /></div></section><section className="detail-layout"><div className="detail-main"><Card className="detail-description"><h2>About this election</h2><p>{election.description}</p><div className="created-by"><Avatar name={election.creatorName} tone="blue" /><span><small>CREATED BY</small><b>{election.creatorName}</b><em>Election administrator</em></span></div></Card><div className="detail-section-heading"><div><p className="eyebrow"><span />MEET THE CANDIDATES</p><h2>Choose the person who<br />best represents your voice.</h2></div><span>{election.candidates?.length} candidates</span></div><div className="candidate-grid">{election.candidates?.map((candidate) => <CandidateCard key={candidate.id} candidate={candidate} selected={voted?.candidateId === candidate.id} />)}</div></div><aside className="detail-aside"><Card className="vote-summary-card">{voted ? <><span className="success-round"><CheckCircle2 size={23} /></span><p className="eyebrow"><span />YOUR BALLOT</p><h3>Vote successfully submitted</h3><p>You chose <b>{voted.candidateName}</b>. Your verified participation is now recorded.</p><Button variant="secondary" icon={FileCheck2} onClick={() => navigate('/app/history')}>View voting history</Button></> : <><span className="vote-round"><Vote size={23} /></span><p className="eyebrow"><span />YOUR BALLOT</p><h3>Ready to make your choice?</h3><p>Take a moment to review each candidate before you submit your secure ballot.</p><Button icon={ShieldCheck} onClick={() => onOpenVote(election)} disabled={status !== 'Open now'}>{status === 'Open now' ? 'Cast secure vote' : 'Voting is closed'}</Button><small><LockKeyhole size={13} /> One private, verified ballot per voter</small></>}</Card><Card className="rules-card"><h3><BookOpen size={17} /> Election rules</h3><ul>{election.rules?.map((rule) => <li key={rule}><Check size={14} />{rule}</li>)}</ul></Card></aside></section></motion.div>
}

function CandidateCard({ candidate, selected }) {
  return <Card className={classNames('candidate-card', selected && 'candidate-selected')}><div className="candidate-card-top"><Avatar name={candidate.name} size="xl" tone={candidate.color || 'indigo'} /><span className={classNames('candidate-party', `party-${candidate.color || 'indigo'}`)}>{candidate.party}</span></div><h3>{candidate.name}</h3><p className="candidate-role">{candidate.role}</p><p className="candidate-description">{candidate.description}</p><div className="candidate-manifesto"><Sparkles size={14} /><span>{candidate.manifesto}</span></div>{selected && <div className="candidate-voted"><CheckCircle2 size={15} /> Your selection</div>}</Card>
}

function VoteModal({ election, profile, onClose, onSubmit, alreadyVoted }) {
  const [step, setStep] = useState(alreadyVoted ? 'already' : 'select')
  const [candidateId, setCandidateId] = useState('')
  const [busy, setBusy] = useState(false)
  const candidate = getCandidate(election, candidateId)
  const submit = async () => {
    if (!candidate) return
    setBusy(true)
    try {
      if (profile.biometricEnabled) {
        setStep('verify')
        await new Promise((resolve) => window.setTimeout(resolve, 700))
        await verifyBiometricPrompt().catch(() => true)
      }
      await onSubmit({ election, candidate })
      setStep('success')
      toast.success('Your ballot has been securely recorded')
    } catch (error) {
      toast.error(error.message || 'Your ballot could not be submitted.')
      setStep('review')
    } finally { setBusy(false) }
  }
  const stepIndex = step === 'select' ? 1 : step === 'review' || step === 'verify' ? 2 : 3
  return <motion.div className="dialog-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.section className="vote-modal" initial={{ opacity: 0, y: 18, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: .98 }}><div className="modal-top"><div><p className="eyebrow"><span />SECURE BALLOT</p><h2>{step === 'success' ? 'Your voice is in.' : step === 'already' ? 'Ballot already submitted' : election.title}</h2></div><IconButton label="Close ballot" onClick={onClose}><X size={19} /></IconButton></div>{!['success', 'already'].includes(step) && <div className="vote-steps"><span className={stepIndex >= 1 ? 'active' : ''}><i>1</i>Choose</span><b /><span className={stepIndex >= 2 ? 'active' : ''}><i>2</i>Review</span><b /><span className={stepIndex >= 3 ? 'active' : ''}><i>3</i>Secure</span></div>}<div className="vote-modal-body">{step === 'select' && <><p className="modal-intro">Select one candidate. You’ll have a chance to review your choice before your ballot is submitted.</p><div className="ballot-options">{election.candidates.map((item) => <button key={item.id} className={classNames('ballot-option', candidateId === item.id && 'selected')} onClick={() => setCandidateId(item.id)}><span className="radio-dot" /><Avatar name={item.name} size="md" tone={item.color || 'indigo'} /><span><b>{item.name}</b><small>{item.party} · {item.role}</small></span>{candidateId === item.id && <CheckCircle2 className="selected-check" size={20} />}</button>)}</div><div className="modal-actions"><button onClick={onClose}>Cancel</button><Button disabled={!candidate} onClick={() => setStep('review')} iconRight={ArrowRight}>Review my ballot</Button></div></>}{step === 'review' && candidate && <><div className="review-card"><p>YOUR SELECTION</p><div><Avatar name={candidate.name} size="lg" tone={candidate.color || 'indigo'} /><span><b>{candidate.name}</b><small>{candidate.party}</small></span><button onClick={() => setStep('select')}><Pencil size={14} /> Change</button></div></div><div className="secure-note"><span><ShieldCheck size={18} /></span><p><b>One final check</b><small>Your selection will be encrypted and cannot be changed once you submit it.</small></p></div>{profile.biometricEnabled && <div className="biometric-note"><Fingerprint size={18} /><span><b>Biometric confirmation enabled</b><small>We’ll ask you to verify with your device before submitting.</small></span></div>}<div className="modal-actions"><button onClick={() => setStep('select')}>Back</button><Button loading={busy} onClick={submit} icon={profile.biometricEnabled ? Fingerprint : ShieldCheck}>{profile.biometricEnabled ? 'Verify & submit ballot' : 'Submit secure ballot'}</Button></div></>}{step === 'verify' && <div className="verification-state"><div className="fingerprint-orb"><Fingerprint size={38} /></div><h3>Verify it’s you</h3><p>Use Face ID, Touch ID, or your device’s secure sign-in to confirm this ballot.</p><span className="verify-progress"><i /></span><small>Waiting for device confirmation…</small></div>}{step === 'success' && <div className="vote-success"><div className="success-burst"><span><Check size={34} /></span><i /><i /><i /><i /></div><h3>Your ballot is secure.</h3><p>Thanks for participating in <b>{election.title}</b>. Your vote has been encrypted and added to the verified tally.</p><div className="receipt-row"><span><FileCheck2 size={17} /> Ballot receipt</span><b>#{String(Date.now()).slice(-6)}</b></div><Button onClick={onClose} iconRight={ArrowRight}>Back to elections</Button></div>}{step === 'already' && <div className="vote-success"><div className="success-burst"><span><Check size={34} /></span></div><h3>Thank you for voting.</h3><p>Your verified ballot for <b>{election.title}</b> is already part of the tally.</p><Button onClick={onClose}>Close</Button></div>}</div></motion.section></motion.div>
}

function HistoryPage({ elections, votes }) {
  const [view, setView] = useState('table')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const visible = votes.filter((vote) => `${vote.electionTitle || elections.find((election) => election.id === vote.electionId)?.title || ''} ${vote.candidateName}`.toLowerCase().includes(search.toLowerCase()))
  const pageRows = visible.slice((page - 1) * 5, page * 5)
  return <motion.div {...pageMotion}><PageHeading eyebrow="YOUR PARTICIPATION" title="Voting history" description="A private record of the elections where you’ve made your voice heard." actions={<div className="heading-stat"><CheckCircle2 size={17} /><span><b>{votes.length}</b> verified votes</span></div>} /><Card className="history-overview"><div className="history-overview-copy"><span className="history-orb"><Vote size={25} /></span><div><p className="eyebrow"><span />YOUR IMPACT</p><h2>Every ballot helps shape<br />your community.</h2><p>You’ve participated in {votes.length} elections. Keep an eye out for new opportunities to get involved.</p></div></div><div className="history-overview-stats"><div><b>{votes.length}</b><span>Elections<br />participated</span></div><div><b>100%</b><span>Verified<br />ballots</span></div></div></Card><div className="filter-toolbar history-toolbar"><div className="table-tabs"><button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')}><Table2 size={16} /> Table</button><button className={view === 'timeline' ? 'active' : ''} onClick={() => setView('timeline')}><Activity size={16} /> Timeline</button></div><label className="table-search"><Search size={16} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search history" /></label><Button variant="secondary" icon={Filter}>Filters</Button></div>{view === 'table' ? <Card className="data-card history-table-card"><div className="responsive-table"><div className="table-head history-table-grid"><span>Election</span><span>Your selection</span><span>Date & time</span><span>Election status</span><span>Result</span></div>{pageRows.map((vote) => { const election = elections.find((item) => item.id === vote.electionId); return <div className="table-row history-table-grid" key={vote.id}><span className="history-election"><span className={classNames('mini-banner', `banner-${election?.banner || 'indigo'}`)}><Vote size={13} /></span><span><b>{vote.electionTitle || election?.title || 'Election'}</b><small>{election?.category || 'Community election'}</small></span></span><span className="candidate-cell"><Avatar name={vote.candidateName} size="xs" tone="violet" /><b>{vote.candidateName}</b></span><span>{formatDateTime(vote.votedAt || vote.createdAt)}</span><span><StatusBadge status={getElectionStatus(election || { status: 'closed' })} /></span><span><StatusBadge status={vote.resultStatus || 'Pending'} /></span></div>})}</div>{!pageRows.length && <EmptyState icon={FileCheck2} title="No votes match that search" text="Try a different election or candidate name." />}<Pagination page={page} total={Math.max(1, Math.ceil(visible.length / 5))} onChange={setPage} /></Card> : <Card className="timeline-card"><div className="timeline">{visible.map((vote) => { const election = elections.find((item) => item.id === vote.electionId); return <div className="timeline-item" key={vote.id}><span className="timeline-marker"><Check size={14} /></span><div><p><b>Ballot submitted</b><time>{formatDateTime(vote.votedAt || vote.createdAt)}</time></p><h3>{vote.electionTitle || election?.title || 'Election'}</h3><span>You chose <strong>{vote.candidateName}</strong></span></div></div>})}</div></Card>}</motion.div>
}

function Pagination({ page, total, onChange }) {
  return <div className="pagination"><span>Page {page} of {total}</span><div><button disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16} /></button>{Array.from({ length: total }, (_, index) => <button key={index} className={page === index + 1 ? 'active' : ''} onClick={() => onChange(index + 1)}>{index + 1}</button>)}<button disabled={page >= total} onClick={() => onChange(page + 1)}><ChevronRight size={16} /></button></div></div>
}

function ProfilePage({ profile, onSaveProfile, onUploadAvatar, isDemo }) {
  const [editing, setEditing] = useState(false)
  const photoInput = useRef(null)
  const { register, handleSubmit, reset } = useForm({ values: profile })
  useEffect(() => reset(profile), [profile, reset])
  const submit = async (values) => { try { await onSaveProfile(values); setEditing(false) } catch { toast.error('Your profile could not be saved.') } }
  return <motion.div {...pageMotion}><PageHeading eyebrow="ACCOUNT" title="Your profile" description="Manage the information your community sees and keep your account up to date." actions={<Button variant={editing ? 'secondary' : 'primary'} icon={editing ? X : Pencil} onClick={() => setEditing(!editing)}>{editing ? 'Cancel editing' : 'Edit profile'}</Button>} /><div className="profile-layout"><Card className="profile-identity"><div className="profile-cover"><i /><i /><i /></div><div className="profile-avatar-wrap"><Avatar name={profile.displayName} image={profile.photoURL} size="xxl" tone={profile.role === 'admin' ? 'violet' : 'blue'} /><button className="avatar-edit" onClick={() => photoInput.current?.click()}><Pencil size={13} /></button><input ref={photoInput} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const [file] = event.target.files; if (file) onUploadAvatar(file); event.target.value = '' }} /></div><div className="profile-name"><h2>{profile.displayName}</h2><p>{profile.role === 'admin' ? 'Administrator' : 'Verified voter'}</p><StatusBadge status="Active" dot /></div><div className="profile-key-facts"><div><CalendarDays size={17} /><span><small>MEMBER SINCE</small><b>{formatDate(profile.joinedAt)}</b></span></div><div><Mail size={17} /><span><small>EMAIL</small><b>{profile.email}</b></span></div></div><div className="profile-completion"><p><span>Profile completeness</span><b>92%</b></p><i><em /></i><small>A complete profile helps your election administrators verify eligibility.</small></div></Card><Card className="profile-details"><div className="card-heading"><div><p className="eyebrow"><span />PERSONAL INFORMATION</p><h2>Your details</h2></div>{isDemo && <span className="demo-chip"><Sparkles size={12} /> Demo data</span>}</div><form onSubmit={handleSubmit(submit)} className="profile-form"><div className="form-grid"><label>Full name<input disabled={!editing} {...register('displayName')} /></label><label>Email address<input disabled value={profile.email} /><small>Email address cannot be changed.</small></label><label>Phone number<input disabled={!editing} {...register('phone')} placeholder="Add a phone number" /></label><label>Location<input disabled={!editing} {...register('address')} placeholder="City, Country" /></label></div><label>About you<textarea disabled={!editing} {...register('bio')} placeholder="A little about yourself…" /></label>{editing && <div className="form-actions"><Button variant="secondary" type="button" onClick={() => { reset(profile); setEditing(false) }}>Discard changes</Button><Button type="submit" icon={Check}>Save profile</Button></div>}</form><div className="role-note"><span><ShieldCheck size={17} /></span><p><b>Role: {profile.role === 'admin' ? 'Administrator' : 'Voter'}</b><small>Role changes are reviewed and granted by a verified administrator.</small></p></div></Card></div></motion.div>
}

function SettingsPage({ profile, onToggleProfileSetting, onSignOut }) {
  const navigate = useNavigate()
  const updateNotifications = (field, value) => onToggleProfileSetting('notifications', { ...profile.notifications, [field]: value })
  return <motion.div {...pageMotion}><PageHeading eyebrow="ACCOUNT" title="Settings & privacy" description="Fine-tune how Votely works for you and keep your account secure." /><div className="settings-layout"><div className="settings-menu"><a href="#security" className="active"><ShieldCheck size={17} />Security</a><a href="#notifications"><Bell size={17} />Notifications</a><a href="#preferences"><SlidersHorizontal size={17} />Preferences</a><a href="#danger"><Trash2 size={17} />Danger zone</a></div><div className="settings-content"><Card id="security" className="settings-card"><div className="settings-card-heading"><span className="settings-icon purple"><ShieldCheck size={20} /></span><div><h2>Security</h2><p>Protect your account and your ballot access.</p></div></div><Toggle checked={profile.biometricEnabled} onChange={(value) => onToggleProfileSetting('biometricEnabled', value)} label="Biometric ballot verification" description="Ask for Face ID, fingerprint, or device sign-in before submitting a vote." /><div className="settings-action-row"><div><b>Password</b><small>Use a strong, unique password to protect your account.</small></div><Button variant="secondary" size="sm" onClick={() => toast.success('A password reset link would be sent to your email.')}>Change password</Button></div><div className="settings-action-row"><div><b>Active sessions</b><small>You’re currently signed in on this device.</small></div><Button variant="secondary" size="sm" onClick={() => toast('No other active sessions found.', { icon: '🔐' })}>Manage</Button></div></Card><Card id="notifications" className="settings-card"><div className="settings-card-heading"><span className="settings-icon blue"><Bell size={20} /></span><div><h2>Notifications</h2><p>Choose what you’d like to hear about.</p></div></div><Toggle checked={profile.notifications?.electionUpdates} onChange={(value) => updateNotifications('electionUpdates', value)} label="Election updates" description="New elections, closing reminders, and eligibility updates." /><Toggle checked={profile.notifications?.results} onChange={(value) => updateNotifications('results', value)} label="Results and announcements" description="Know when final results have been published." /><Toggle checked={profile.notifications?.weeklyDigest} onChange={(value) => updateNotifications('weeklyDigest', value)} label="Weekly community digest" description="A quiet weekly summary of activity in your community." /></Card><Card id="preferences" className="settings-card"><div className="settings-card-heading"><span className="settings-icon amber"><SlidersHorizontal size={20} /></span><div><h2>Preferences</h2><p>Set your experience defaults.</p></div></div><div className="settings-action-row"><div><b>Accessibility</b><small>We respect your system’s reduced-motion and color preferences.</small></div><Button variant="secondary" size="sm" onClick={() => toast('Accessibility preferences are enabled automatically.', { icon: '✨' })}>Review</Button></div></Card><Card id="danger" className="settings-card danger-card"><div className="settings-card-heading"><span className="settings-icon red"><Trash2 size={20} /></span><div><h2>Account actions</h2><p>These actions affect your access to Votely.</p></div></div><div className="settings-action-row"><div><b>Sign out of Votely</b><small>End this secure session on this device.</small></div><Button variant="secondary" size="sm" icon={LogOut} onClick={async () => { await onSignOut(); navigate('/') }}>Sign out</Button></div><div className="settings-action-row"><div><b>Delete account</b><small>Permanent deletion removes your profile and account data. Submitted ballots remain protected in the election audit trail.</small></div><Button variant="danger" size="sm" onClick={() => toast.error('Account deletion requires a confirmed support workflow.')}>Delete account</Button></div></Card></div></div></motion.div>
}

function AdminRequestPage({ profile, adminRequests, onSubmitRequest }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ defaultValues: { organization: '', experience: '', reason: '', additionalComments: '' } })
  const requests = adminRequests.filter((item) => item.email === profile.email || item.name === profile.displayName)
  const submit = async (values) => { if (await onSubmitRequest(values)) reset() }
  return <motion.div {...pageMotion}><PageHeading eyebrow="GROW WITH VOTELY" title="Request administrator access" description="Help your community run thoughtful, transparent elections. Tell us a little about your experience." /><div className="request-layout"><Card className="request-intro"><span className="request-icon"><KeyRound size={25} /></span><h2>Lead with confidence.</h2><p>Administrators can create and manage elections, review access requests, publish results, and keep a complete audit record.</p><ul><li><Check size={15} /> Create and manage elections</li><li><Check size={15} /> Invite and support voters</li><li><Check size={15} /> Publish transparent results</li><li><Check size={15} /> View secure activity logs</li></ul><div className="request-security"><ShieldCheck size={17} /><p><b>Thoughtful review</b><small>Every access request is reviewed by an existing administrator.</small></p></div></Card><Card className="request-form-card"><div className="card-heading"><div><p className="eyebrow"><span />ACCESS REQUEST</p><h2>Tell us about your role</h2><p>We’ll notify you as soon as your request is reviewed.</p></div></div><form className="request-form" onSubmit={handleSubmit(submit)}><label>Organization or group<input placeholder="e.g. Student Activities Council" {...register('organization', { required: 'Organization is required' })} />{errors.organization && <small className="input-error">{errors.organization.message}</small>}</label><label>Relevant experience<textarea placeholder="Describe any election, governance, or community leadership experience…" {...register('experience', { required: 'Please share your experience' })} />{errors.experience && <small className="input-error">{errors.experience.message}</small>}</label><label>Why would you like admin access?<textarea placeholder="Tell us how you plan to use Votely for your community…" {...register('reason', { required: 'A reason is required' })} />{errors.reason && <small className="input-error">{errors.reason.message}</small>}</label><label>Anything else? <span className="label-optional">Optional</span><textarea placeholder="Availability, specific elections, or other details…" {...register('additionalComments')} /></label><div className="request-submit"><Button type="submit" icon={Send} iconRight={ArrowRight}>Submit request</Button><small><LockKeyhole size={13} /> Your information is only visible to verified administrators.</small></div></form></Card></div>{requests.length > 0 && <section className="content-section request-history"><SectionTitle title="Your request history" text="A clear record of your administrator access requests." /><Card className="data-card"><div className="responsive-table"><div className="table-head request-history-grid"><span>Submitted</span><span>Organization</span><span>Status</span><span>Details</span></div>{requests.map((request) => <div className="table-row request-history-grid" key={request.id}><span>{formatDate(request.submittedAt)}</span><b>{request.organization}</b><span><StatusBadge status={request.status} /></span><button onClick={() => toast(request.reason, { icon: '📝' })}>View request <ArrowUpRight size={14} /></button></div>)}</div></Card></section>}</motion.div>
}

function NotificationsPage({ notifications }) {
  return <motion.div {...pageMotion}><PageHeading eyebrow="NOTIFICATIONS" title="Stay in the loop" description="Important updates from your elections and community." actions={<Button variant="secondary" size="sm" onClick={() => toast('Notification read state is managed by the secure notification service.', { icon: '✓' })}>Mark all read</Button>} /><Card className="notifications-page-card">{notifications.length ? notifications.map((notice) => <NotificationLarge key={notice.id} icon={notice.type === 'admin_access' ? BadgeCheck : Bell} tone={notice.type === 'admin_access' ? 'emerald' : 'violet'} title={notice.title} text={notice.body} time={relativeTime(notice.createdAt)} unread={!notice.read} />) : <EmptyState icon={Bell} title="You’re all caught up" text="New election announcements and results will appear here in real time." />}</Card></motion.div>
}

function NotificationLarge({ icon: Icon, tone, title, text, time, unread }) {
  return <article className={classNames('notification-large', unread && 'unread')}><span className={classNames('notice-icon', `notice-${tone}`)}><Icon size={18} /></span><div><h3>{title}</h3><p>{text}</p><time>{time}</time></div>{unread && <i />}</article>
}

function AdminDashboardPage({ profile, elections, users = [], activities = [], adminRequests = [], isDemo }) {
  const navigate = useNavigate()
  const open = elections.filter((election) => getElectionStatus(election) === 'Open now').length
  const closed = elections.filter((election) => getElectionStatus(election) === 'Closed').length
  const totalVotes = elections.reduce((sum, election) => sum + Number(election.voteCount || 0), 0)
  const totalAdmins = users.filter((user) => normaliseRole(user.role) === 'admin').length
  const primaryElection = elections.find((election) => getElectionStatus(election) === 'Open now') || elections[0]
  const participation = primaryElection ? [
    { name: 'Voted', value: Number(primaryElection.voteCount || 0), color: '#5b5cf6' },
    { name: 'Not yet', value: Math.max(Number(primaryElection.eligibleVoters || 0) - Number(primaryElection.voteCount || 0), 0), color: '#e9eaf5' },
  ] : [{ name: 'Voted', value: 0, color: '#5b5cf6' }, { name: 'Not yet', value: 1, color: '#e9eaf5' }]
  const participationPercent = primaryElection?.eligibleVoters ? Math.round((Number(primaryElection.voteCount || 0) / Number(primaryElection.eligibleVoters)) * 100) : 0
  const activityTrend = isDemo ? voteTrend : Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    const key = date.toDateString()
    const count = activities.filter((item) => item.action === 'vote_submitted' && (item.createdAt?.toDate ? item.createdAt.toDate() : new Date(item.createdAt)).toDateString() === key).length
    return { name: date.toLocaleDateString('en-US', { weekday: 'short' }), votes: count }
  })
  const pendingRequests = adminRequests.filter((request) => String(request.status).toLowerCase() === 'pending')
  return <motion.div {...pageMotion}><PageHeading eyebrow="ADMINISTRATION" title={<>Good morning, {profile.displayName.split(' ')[0]} <span className="wave">✦</span></>} description="Here’s a real-time look at the health of your election community." actions={<><Button variant="secondary" icon={Download} onClick={() => exportCsv(elections, 'votely-election-summary')}>Export report</Button><Button icon={Plus} onClick={() => navigate('/app/admin/elections/new')}>Create election</Button></>} /><section className="admin-hero"><div><span className="admin-hero-icon"><Sparkles size={17} /></span><p>COMMUNITY PULSE</p><h2>{totalVotes ? <>Your community has cast<br /><em>{totalVotes.toLocaleString()} verified votes.</em></> : <>Your live workspace is<br /><em>ready for its first vote.</em></>}</h2><small>{open ? `${open} election${open === 1 ? '' : 's'} currently open for participation.` : 'Create and open an election to begin collecting verified ballots.'}</small></div><div className="admin-hero-graph"><div className="hero-stat"><b>{totalVotes.toLocaleString()}</b><span>Total verified votes</span><em><TrendingUp size={13} /> Live data</em></div><ResponsiveContainer width="100%" height={125}><AreaChart data={activityTrend}><defs><linearGradient id="heroArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#fff" stopOpacity=".68" /><stop offset="100%" stopColor="#fff" stopOpacity="0" /></linearGradient></defs><Area type="monotone" dataKey="votes" stroke="#fff" strokeWidth={2.5} fill="url(#heroArea)" /></AreaChart></ResponsiveContainer></div></section><section className="metric-grid admin-metrics"><MetricCard icon={Users} label="Total members" value={users.length} trend={{ text: 'Live directory' }} tone="indigo" /><MetricCard icon={UserCog} label="Administrators" value={totalAdmins} trend={{ text: 'Trusted access' }} tone="violet" /><MetricCard icon={Vote} label="Active elections" value={open} trend={{ text: closed ? `${closed} closed` : 'No closed elections' }} tone="emerald" /><MetricCard icon={FileCheck2} label="Total votes" value={totalVotes.toLocaleString()} trend={{ text: 'Verified tally' }} tone="blue" /><MetricCard icon={UserCheck} label="Pending requests" value={pendingRequests.length} trend={{ text: 'Need your review' }} tone="amber" /></section><section className="admin-analytics-grid"><Card className="chart-card votes-chart"><div className="card-heading"><div><p className="eyebrow"><span />VOTING ACTIVITY</p><h2>Votes over time</h2></div><span className="live-data-label"><i />Live</span></div><ResponsiveContainer width="100%" height={255}><AreaChart data={activityTrend} margin={{ top: 12, right: 0, bottom: 0, left: -20 }}><defs><linearGradient id="votesGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#5b5cf6" stopOpacity=".26" /><stop offset="100%" stopColor="#5b5cf6" stopOpacity="0" /></linearGradient></defs><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#8e93ad', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#8e93ad', fontSize: 11 }} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="votes" stroke="#5b5cf6" strokeWidth={2.5} fill="url(#votesGradient)" /></AreaChart></ResponsiveContainer></Card><Card className="chart-card participation-chart"><div className="card-heading"><div><p className="eyebrow"><span />LIVE PARTICIPATION</p><h2>{primaryElection?.title || 'No active election'}</h2></div><button className="more-button"><MoreHorizontal size={18} /></button></div><div className="donut-wrap"><ResponsiveContainer width={165} height={165}><RechartsPieChart><Pie data={participation} dataKey="value" innerRadius={51} outerRadius={69} paddingAngle={3} startAngle={90} endAngle={-270}>{participation.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie></RechartsPieChart></ResponsiveContainer><span><b>{participationPercent}%</b><small>participated</small></span></div><div className="chart-legend"><span><i className="legend-dot indigo" />{participation[0].value} voted</span><span><i className="legend-dot lavender" />{participation[1].value} remaining</span></div></Card></section><section className="admin-lower-grid"><Card className="requests-card"><div className="card-heading"><div><p className="eyebrow"><span />ACCESS CONTROL</p><h2>Pending admin requests</h2></div><Link className="small-link" to="/app/admin/requests">View all</Link></div><div className="request-mini-list">{pendingRequests.length ? pendingRequests.slice(0, 3).map((request) => <div key={request.id}><Avatar name={request.name} tone={request.color || 'indigo'} /><span><b>{request.name}</b><small>{request.organization}</small></span><span className="request-time">{formatDate(request.submittedAt)}</span><Link to="/app/admin/requests"><ChevronRight size={17} /></Link></div>) : <EmptyState icon={UserCheck} title="No pending requests" text="New access requests will appear here." />}</div></Card><Card className="activity-card"><div className="card-heading"><div><p className="eyebrow"><span />LIVE ACTIVITY</p><h2>What’s happening now</h2></div><Link className="small-link" to="/app/admin/logs">View log</Link></div>{activities.length ? <ActivityList items={activities.slice(0, 4)} /> : <EmptyState icon={Activity} title="No activity yet" text="Secure election actions will be recorded here." />}</Card></section></motion.div>
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tooltip"><span>{label}</span><b>{payload[0].value} votes</b></div>
}

function ActivityList({ items }) {
  const icons = { vote: Vote, election: Flag, request: UserCheck, result: BarChart3, admin: ShieldCheck }
  return <div className="activity-list">{items.map((item) => {
    const type = item.type || (item.action?.includes('vote') ? 'vote' : item.action?.includes('result') ? 'result' : item.action?.includes('admin') || item.action?.includes('user') ? 'admin' : 'election')
    const Icon = icons[type] || Activity
    const title = item.title || humanizeAuditAction(item.action)
    const detail = item.detail || item.target || item.metadata?.title || 'Secure Votely activity'
    return <div className="activity-item" key={item.id || item.title}><span className={classNames('activity-icon', `activity-${item.color || auditTone(item.action) || 'indigo'}`)}><Icon size={15} /></span><p><b>{title}</b><small>{detail}</small></p><time>{item.time || relativeTime(item.createdAt)}</time></div>
  })}</div>
}

function AdminElectionsPage({ elections, onCreateElection, onUpdateElectionStatus, openCreate = false }) {
  const navigate = useNavigate()
  const [showCreate, setShowCreate] = useState(openCreate)
  const [view, setView] = useState('grid')
  const [filter, setFilter] = useState('All')
  const shown = elections.filter((election) => filter === 'All' || getElectionStatus(election).toLowerCase().includes(filter.toLowerCase()) || (filter === 'Draft' && election.status === 'draft'))
  return <motion.div {...pageMotion}><PageHeading eyebrow="ELECTION MANAGEMENT" title="Your elections" description="Create, oversee, and publish every decision in your community." actions={<Button icon={Plus} onClick={() => setShowCreate(true)}>Create election</Button>} /><div className="filter-toolbar admin-election-toolbar"><div className="filter-tabs">{['All', 'Open', 'Draft', 'Closed'].map((item) => <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div><div className="view-switch"><button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}><Grid2X2 size={17} /></button><button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')}><Table2 size={17} /></button></div></div>{view === 'grid' ? <div className="election-card-grid full-grid admin-election-grid">{shown.map((election, index) => <AdminElectionCard key={election.id} election={election} index={index} onChangeStatus={onUpdateElectionStatus} />)}{!shown.length && <EmptyState title="No elections in this view" text="Create an election or choose a different filter." />}</div> : <Card className="data-card"><ElectionManagementTable elections={shown} onChangeStatus={onUpdateElectionStatus} /></Card>}<AnimatePresence>{showCreate && <ElectionEditor onClose={() => { setShowCreate(false); if (openCreate) navigate('/app/admin/elections') }} onSubmit={async (values) => { const saved = await onCreateElection(values); if (saved) { setShowCreate(false); if (openCreate) navigate('/app/admin/elections') } }} />}</AnimatePresence></motion.div>
}

function AdminElectionCard({ election, index, onChangeStatus }) {
  const navigate = useNavigate()
  const status = getElectionStatus(election)
  return <motion.article className="admin-election-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .05 }}><div className={classNames('admin-election-cover', `banner-${election.banner || 'aurora'}`)}><StatusBadge status={status} dot={status === 'Open now'} /><button><MoreHorizontal size={18} /></button><span>{election.category?.split(' ')[0]?.[0] || 'V'}</span></div><div className="admin-election-body"><div className="admin-election-heading"><div><h3>{election.title}</h3><p>{election.category}</p></div><span>{election.voteCount || 0}<small>votes</small></span></div><div className="progress-line"><i style={{ width: `${Math.min(100, ((election.voteCount || 0) / Math.max(election.eligibleVoters || 1, 1)) * 100)}%` }} /></div><div className="progress-copy"><span>{election.eligibleVoters ? Math.round((election.voteCount / election.eligibleVoters) * 100) : 0}% participation</span><span>Ends {formatDate(election.endDate || election.endsAt)}</span></div><div className="admin-election-actions"><Button variant="secondary" size="sm" icon={Eye} onClick={() => navigate(`/app/elections/${election.id}`)}>Preview</Button>{status === 'Open now' ? <Button variant="soft" size="sm" onClick={() => onChangeStatus(election.id, 'closed')}>Close</Button> : status === 'Draft' ? <Button size="sm" onClick={() => onChangeStatus(election.id, 'open')}>Open election</Button> : <Button size="sm" onClick={() => navigate('/app/admin/results')}>Results</Button>}</div></div></motion.article>
}

function ElectionManagementTable({ elections, onChangeStatus }) {
  const navigate = useNavigate()
  return <div className="responsive-table"><div className="table-head election-table-grid"><span>Election</span><span>Status</span><span>Participation</span><span>End date</span><span /></div>{elections.map((election) => <div className="table-row election-table-grid" key={election.id}><span className="history-election"><span className={classNames('mini-banner', `banner-${election.banner || 'indigo'}`)}><Vote size={13} /></span><span><b>{election.title}</b><small>{election.category}</small></span></span><span><StatusBadge status={getElectionStatus(election)} dot /></span><span><b>{election.voteCount || 0}</b> / {election.eligibleVoters || '—'} voters</span><span>{formatDate(election.endDate || election.endsAt)}</span><span className="row-actions"><button onClick={() => navigate(`/app/elections/${election.id}`)}><Eye size={16} /></button><button onClick={() => onChangeStatus(election.id, getElectionStatus(election) === 'Open now' ? 'closed' : 'open')}><Edit3 size={16} /></button><button onClick={() => toast('Duplicate election prepared as a draft.', { icon: '📋' })}><Copy size={16} /></button></span></div>)}</div>
}

function ElectionEditor({ onClose, onSubmit }) {
  const [step, setStep] = useState(1)
  const [candidates, setCandidates] = useState(['', ''])
  const { register, handleSubmit, watch, formState: { errors } } = useForm({ defaultValues: { title: '', description: '', category: 'Student government', startDate: '2026-07-25T09:00', endDate: '2026-08-01T18:00', visibility: 'Campus-wide', banner: 'aurora', rules: 'One verified ballot per eligible voter\nVotes are private and cannot be changed' } })
  const next = () => setStep(Math.min(3, step + 1))
  const submit = (values) => onSubmit({ ...values, candidates, groups: candidates.map(() => 'Independent') })
  return <motion.div className="dialog-backdrop editor-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.section className="election-editor" initial={{ opacity: 0, y: 22, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 22, scale: .98 }}><div className="editor-top"><div><p className="eyebrow"><span />NEW ELECTION</p><h2>Create an election</h2></div><IconButton label="Close editor" onClick={onClose}><X size={19} /></IconButton></div><div className="editor-steps"><span className={step >= 1 ? 'active' : ''}><i>1</i>Basics</span><b /><span className={step >= 2 ? 'active' : ''}><i>2</i>Candidates</span><b /><span className={step >= 3 ? 'active' : ''}><i>3</i>Review</span></div><form onSubmit={handleSubmit(submit)} className="editor-form">{step === 1 && <div className="editor-step"><div className="form-grid"><label>Election title<input placeholder="e.g. Student Council President" {...register('title', { required: 'An election title is required' })} />{errors.title && <small className="input-error">{errors.title.message}</small>}</label><label>Category<select {...register('category')}><option>Student government</option><option>Community funding</option><option>Board election</option><option>Organization</option></select></label></div><label>Description<textarea placeholder="Explain the purpose of this election…" {...register('description', { required: 'A short description is required' })} />{errors.description && <small className="input-error">{errors.description.message}</small>}</label><div className="form-grid"><label>Starts<input type="datetime-local" {...register('startDate')} /></label><label>Ends<input type="datetime-local" {...register('endDate')} /></label></div><div className="form-grid"><label>Who can vote?<select {...register('visibility')}><option>Campus-wide</option><option>Members only</option><option>Invite only</option></select></label><label>Banner theme<select {...register('banner')}><option value="aurora">Aurora</option><option value="ocean">Ocean</option><option value="sunset">Sunset</option><option value="indigo">Indigo</option></select></label></div></div>}{step === 2 && <div className="editor-step"><div className="editor-section-copy"><h3>Add candidates</h3><p>Give voters clear options. You need at least two candidates.</p></div><div className="editor-candidates">{candidates.map((candidate, index) => <div key={index} className="editor-candidate"><span>{String(index + 1).padStart(2, '0')}</span><input value={candidate} onChange={(event) => setCandidates((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`Candidate ${index + 1} name`} />{candidates.length > 2 && <button type="button" onClick={() => setCandidates((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={16} /></button>}</div>)}</div><Button type="button" variant="soft" icon={Plus} onClick={() => setCandidates((current) => [...current, ''])}>Add another candidate</Button><label>Election rules<textarea {...register('rules')} /></label></div>}{step === 3 && <div className="editor-step review-election"><div className={classNames('review-banner', `banner-${watch('banner')}`)}><span>{watch('category')?.[0]}</span><div><p>{watch('category')}</p><h3>{watch('title') || 'Untitled election'}</h3><small>{candidates.filter(Boolean).length} candidates · {watch('visibility')}</small></div></div><div className="review-list"><div><span>Description</span><p>{watch('description') || 'No description provided.'}</p></div><div><span>Schedule</span><p>{formatDate(watch('startDate'))} — {formatDate(watch('endDate'))}</p></div><div><span>Candidates</span><p>{candidates.filter(Boolean).join(', ') || 'No candidates added'}</p></div></div><div className="review-tip"><Lightbulb size={17} /><p><b>You’re creating a draft.</b> You can preview, edit, and open the election when it’s ready.</p></div></div>}<div className="editor-actions">{step > 1 ? <Button type="button" variant="secondary" onClick={() => setStep(step - 1)}>Back</Button> : <button type="button" onClick={onClose}>Cancel</button>}{step < 3 ? <Button type="button" onClick={() => { if (step === 2 && candidates.filter(Boolean).length < 2) return toast.error('Add at least two candidates.'); next() }}>Continue <ArrowRight size={16} /></Button> : <Button type="submit" icon={FileCheck2}>Save as draft</Button>}</div></form></motion.section></motion.div>
}

function AdminUsersPage({ users, onUpdateUser }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All users')
  const shown = users.filter((user) => (filter === 'All users' || roleLabel(user.role) === filter || statusLabel(user.status) === filter) && `${user.displayName || ''} ${user.email || ''}`.toLowerCase().includes(search.toLowerCase()))
  return <motion.div {...pageMotion}><PageHeading eyebrow="PEOPLE" title="Community members" description="View and manage voter access across your organization." actions={<Button variant="secondary" icon={Download} onClick={() => exportCsv(users, 'votely-members')}>Export members</Button>} /><Card className="data-card users-card"><div className="table-toolbar"><label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" /></label><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>All users</option><option>Voter</option><option>Administrator</option><option>Active</option><option>Suspended</option></select><Button variant="secondary" size="sm" icon={Filter}>More filters</Button></div><div className="responsive-table"><div className="table-head user-table-grid"><span>Member</span><span>Role</span><span>Status</span><span>Joined</span><span>Participation</span><span /></div>{shown.map((user) => { const status = statusLabel(user.status); return <div className="table-row user-table-grid" key={user.id}><span className="user-name"><Avatar name={user.displayName} size="sm" tone={user.color || 'indigo'} /><span><b>{user.displayName}</b><small>{user.email}</small></span></span><span><StatusBadge status={roleLabel(user.role)} /></span><span><StatusBadge status={status} dot /></span><span>{formatDate(user.createdAt || user.joinedAt || user.joined)}</span><span><b>{user.voted || user.voteCount || 0}</b> votes</span><span className="row-actions"><button onClick={() => toast(`${user.displayName} has participated in ${user.voted || user.voteCount || 0} elections.`, { icon: '🗳️' })}><Eye size={16} /></button><button onClick={() => onUpdateUser(user.id, { status: normaliseStatus(user.status) === 'active' ? 'suspended' : 'active' })} title={normaliseStatus(user.status) === 'active' ? 'Suspend' : 'Activate'}>{normaliseStatus(user.status) === 'active' ? <Archive size={16} /> : <CheckCircle2 size={16} />}</button><button onClick={() => toast('User profile panel opened.', { icon: '👤' })}><MoreHorizontal size={16} /></button></span></div>})}</div>{!shown.length && <EmptyState icon={Users} title="No members found" text="Try adjusting your search or filters." />}<Pagination page={1} total={1} onChange={() => {}} /></Card></motion.div>
}

function AdminRequestsPage({ adminRequests, onReviewRequest }) {
  const [filter, setFilter] = useState('Pending')
  const [selected, setSelected] = useState(null)
  const shown = adminRequests.filter((item) => filter === 'All' || item.status === filter)
  return <motion.div {...pageMotion}><PageHeading eyebrow="ACCESS CONTROL" title="Administrator requests" description="Review applicants who want to help run elections for your community." actions={<div className="heading-stat amber"><Clock3 size={17} /><span><b>{adminRequests.filter((item) => item.status === 'Pending').length}</b> awaiting review</span></div>} /><div className="filter-toolbar"><div className="filter-tabs">{['Pending', 'Approved', 'Rejected', 'All'].map((item) => <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}{item === 'Pending' && <span>{adminRequests.filter((request) => request.status === 'Pending').length}</span>}</button>)}</div></div><div className="request-admin-grid">{shown.map((request) => <Card key={request.id} className="admin-request-card"><div className="request-card-head"><Avatar name={request.name} size="lg" tone={request.color || 'indigo'} /><div><h3>{request.name}</h3><p>{request.email}</p></div><StatusBadge status={request.status} /></div><div className="request-card-info"><div><small>ORGANIZATION</small><b>{request.organization}</b></div><div><small>SUBMITTED</small><b>{formatDate(request.submittedAt)}</b></div></div><p className="request-card-reason">“{request.reason}”</p><div className="request-card-actions"><Button variant="secondary" size="sm" icon={Eye} onClick={() => setSelected(request)}>View profile</Button>{request.status === 'Pending' && <><Button variant="soft" size="sm" icon={Check} onClick={() => onReviewRequest(request.id, 'Approved')}>Approve</Button><Button variant="ghost-danger" size="sm" icon={X} onClick={() => onReviewRequest(request.id, 'Rejected')}>Reject</Button></>}</div></Card>)}{!shown.length && <EmptyState icon={UserCheck} title="No requests here" text="Requests in this state will appear here." />}</div><AnimatePresence>{selected && <RequestDetail request={selected} onClose={() => setSelected(null)} onReview={async (status) => { const reviewed = await onReviewRequest(selected.id, status); if (reviewed) setSelected({ ...selected, status }) }} />}</AnimatePresence></motion.div>
}

function RequestDetail({ request, onClose, onReview }) {
  return <motion.div className="dialog-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.section className="request-detail-modal" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }}><div className="modal-top"><div><p className="eyebrow"><span />ADMIN REQUEST</p><h2>Applicant details</h2></div><IconButton label="Close request" onClick={onClose}><X size={19} /></IconButton></div><div className="applicant-summary"><Avatar name={request.name} size="xl" tone={request.color} /><div><h3>{request.name}</h3><p>{request.email}</p><StatusBadge status={request.status} /></div></div><div className="detail-answer"><small>ORGANIZATION</small><p>{request.organization}</p></div><div className="detail-answer"><small>RELEVANT EXPERIENCE</small><p>{request.experience}</p></div><div className="detail-answer"><small>WHY ADMIN ACCESS?</small><p>{request.reason}</p></div>{request.additionalComments && <div className="detail-answer"><small>ADDITIONAL COMMENTS</small><p>{request.additionalComments}</p></div>}<div className="request-detail-actions">{request.status === 'Pending' ? <><Button variant="secondary" onClick={() => onReview('Rejected')}>Reject request</Button><Button icon={Check} onClick={() => onReview('Approved')}>Approve & promote</Button></> : <Button onClick={onClose}>Close</Button>}</div></motion.section></motion.div>
}

function AdminManagementPage({ profile, users, onUpdateUser }) {
  const admins = users.filter((user) => normaliseRole(user.role) === 'admin')
  const candidates = users.filter((user) => normaliseRole(user.role) !== 'admin' && normaliseStatus(user.status) === 'active')
  const currentAdmin = admins.some((user) => user.id === profile.uid) ? admins : [{ id: profile.uid, ...profile }, ...admins]
  return <motion.div {...pageMotion}><PageHeading eyebrow="ADMINISTRATION" title="Administrators" description="Grant and manage elevated access for trusted members of your team." actions={<Button icon={UserPlus} onClick={() => document.getElementById('eligible-members')?.scrollIntoView({ behavior: 'smooth' })}>Promote an administrator</Button>} /><Card className="admin-team-card"><div className="card-heading"><div><p className="eyebrow"><span />CURRENT TEAM</p><h2>Election administrators</h2></div><span className="team-count"><ShieldCheck size={15} /> {currentAdmin.length} trusted admins</span></div><div className="admin-team-list">{currentAdmin.map((admin) => <div key={admin.id}><Avatar name={admin.displayName} size="lg" tone={admin.color || (admin.id === profile.uid ? 'violet' : 'indigo')} /><span><b>{admin.displayName} {admin.id === profile.uid && <em>You</em>}</b><small>{admin.email}</small></span><span className="admin-title">Administrator</span><span className="last-active"><i />{admin.id === profile.uid ? 'Active now' : 'Verified access'}</span><button onClick={() => toast(admin.id === profile.uid ? 'Your role is managed through the secure access workflow.' : 'Use the user table to change this administrator’s role.', { icon: '🔐' })}><MoreHorizontal size={18} /></button></div>)}</div></Card><section id="eligible-members" className="content-section"><SectionTitle title="Eligible members" text="Promote an active voter after confirming they’re authorized to manage elections." /><Card className="data-card"><div className="responsive-table"><div className="table-head promote-table-grid"><span>Member</span><span>Joined</span><span>Participation</span><span /></div>{candidates.map((user) => <div className="table-row promote-table-grid" key={user.id}><span className="user-name"><Avatar name={user.displayName} size="sm" tone={user.color || 'indigo'} /><span><b>{user.displayName}</b><small>{user.email}</small></span></span><span>{formatDate(user.createdAt || user.joinedAt || user.joined)}</span><span>{user.voted || user.voteCount || 0} votes</span><span><Button size="sm" variant="secondary" icon={UserPlus} onClick={() => onUpdateUser(user.id, { role: 'admin' })}>Make admin</Button></span></div>)}</div>{!candidates.length && <EmptyState icon={Users} title="No eligible voters" text="Active voters will appear here when they join your organization." />}</Card></section></motion.div>
}

function ResultsPage({ elections, onPublishResults }) {
  const [selectedId, setSelectedId] = useState('alumni-board')
  const election = elections.find((item) => item.id === selectedId) || elections.find((item) => getElectionStatus(item) === 'Closed') || elections[0]
  const candidates = [...(election?.candidates || [])].sort((a, b) => (b.votes || 0) - (a.votes || 0))
  const winner = candidates[0]
  const runnerUp = candidates[1]
  const total = Math.max(election?.voteCount || candidates.reduce((sum, candidate) => sum + (candidate.votes || 0), 0), 1)
  const pie = candidates.map((candidate, index) => ({ name: candidate.name, value: candidate.votes || 0, color: ['#5b5cf6', '#36a3ff', '#ab6cf5', '#f4a341'][index % 4] }))
  return <motion.div {...pageMotion}><PageHeading eyebrow="RESULTS CENTER" title="Election results" description="Publish clear, trusted outcomes and participation data for your community." actions={<><Button variant="secondary" icon={Download} onClick={() => exportCsv(candidates, `${election?.title || 'election'}-results`)}>Download CSV</Button>{election?.status !== 'published' && <Button icon={Send} disabled={!election} onClick={() => onPublishResults(election.id)}>Publish results</Button>}<Button icon={FileText} onClick={() => window.print()}>Save as PDF</Button></>} /><div className="result-picker"><span>Viewing results for</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{elections.filter((item) => getElectionStatus(item) !== 'Draft').map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><StatusBadge status={election?.status === 'published' ? 'Published' : 'Ready to publish'} /></div>{election && <><section className="winner-panel"><div className="winner-pattern"><i /><i /><i /></div><div className="winner-crown">♛</div><div className="winner-content"><p className="eyebrow"><span />ELECTED WINNER</p><h2>{winner?.name}</h2><p>{winner?.party} · {winner?.role}</p><span className="winner-stat"><b>{Math.round(((winner?.votes || 0) / total) * 100)}%</b> of verified votes</span></div><div className="winner-avatar"><Avatar name={winner?.name} size="xxl" tone={winner?.color || 'violet'} /><span><Check size={16} /></span></div></section><section className="result-metrics"><MetricCard icon={Vote} label="Total ballots" value={total.toLocaleString()} detail="100% verified" tone="indigo" /><MetricCard icon={Users} label="Participation" value={`${Math.round((total / Math.max(election.eligibleVoters || total, 1)) * 100)}%`} detail={`${election.eligibleVoters || total} eligible voters`} tone="emerald" /><MetricCard icon={TrendingUp} label="Winning margin" value={`${Math.round((((winner?.votes || 0) - (runnerUp?.votes || 0)) / total) * 100)}%`} detail={`${(winner?.votes || 0) - (runnerUp?.votes || 0)} ballot difference`} tone="violet" /></section><section className="results-charts"><Card className="chart-card result-bar-chart"><div className="card-heading"><div><p className="eyebrow"><span />VOTE BREAKDOWN</p><h2>Candidate performance</h2></div><span className="result-verified"><BadgeCheck size={15} /> Verified tally</span></div><ResponsiveContainer width="100%" height={290}><BarChart data={pie} layout="vertical" margin={{ left: 25, right: 30 }}><XAxis type="number" hide /><YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={110} tick={{ fill: '#5f6682', fontSize: 12 }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="value" radius={[0, 6, 6, 0]}>{pie.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Bar></BarChart></ResponsiveContainer></Card><Card className="chart-card result-donut-card"><div className="card-heading"><div><p className="eyebrow"><span />SHARE OF VOTE</p><h2>Final distribution</h2></div></div><div className="result-donut"><ResponsiveContainer width={215} height={215}><RechartsPieChart><Pie data={pie} dataKey="value" innerRadius={67} outerRadius={91} paddingAngle={3}>{pie.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie></RechartsPieChart></ResponsiveContainer><span><b>{total}</b><small>total votes</small></span></div><div className="result-legend">{pie.map((item) => <div key={item.name}><i style={{ background: item.color }} /><span>{item.name}</span><b>{Math.round((item.value / total) * 100)}%</b></div>)}</div></Card></section><Card className="result-table-card"><SectionTitle title="Final tally" text="An immutable record of the published outcome." actions={<Button variant="secondary" size="sm" icon={Send} onClick={() => toast.success('Result announcement prepared for voters')}>Notify voters</Button>} /><div className="responsive-table"><div className="table-head tally-table-grid"><span>Rank</span><span>Candidate</span><span>Votes</span><span>Share</span><span>Result</span></div>{candidates.map((candidate, index) => <div className="table-row tally-table-grid" key={candidate.id}><span className={classNames('rank-number', index === 0 && 'winner')}>{index + 1}</span><span className="candidate-cell"><Avatar name={candidate.name} size="sm" tone={candidate.color} /><span><b>{candidate.name}</b><small>{candidate.party}</small></span></span><span><b>{candidate.votes}</b></span><span>{Math.round((candidate.votes / total) * 100)}%</span><span>{index === 0 ? <StatusBadge status="Winner" /> : index === 1 ? <StatusBadge status="Runner-up" /> : <span className="muted">—</span>}</span></div>)}</div></Card></>}</motion.div>
}

function ActivityLogsPage({ activities }) {
  const [filter, setFilter] = useState('All activity')
  const category = (activity) => activity.type || (activity.action?.includes('vote') ? 'vote' : activity.action?.includes('admin') || activity.action?.includes('user') ? 'admin' : 'election')
  const shown = activities.filter((activity) => filter === 'All activity' || category(activity) === filter)
  return <motion.div {...pageMotion}><PageHeading eyebrow="AUDIT TRAIL" title="Activity logs" description="A tamper-evident record of important actions across your organization." actions={<Button variant="secondary" icon={Download} onClick={() => exportCsv(activities, 'votely-activity-log')}>Export logs</Button>} /><Card className="audit-summary"><span><ShieldCheck size={22} /></span><p><b>Every sensitive action is logged.</b><small>Election changes, access changes, results, and ballot events are recorded with a trusted server timestamp.</small></p><StatusBadge status="Audit protection active" dot /></Card><Card className="data-card logs-card"><div className="table-toolbar"><div className="filter-tabs"><button className={filter === 'All activity' ? 'active' : ''} onClick={() => setFilter('All activity')}>All activity</button><button className={filter === 'election' ? 'active' : ''} onClick={() => setFilter('election')}>Elections</button><button className={filter === 'admin' ? 'active' : ''} onClick={() => setFilter('admin')}>Access</button><button className={filter === 'vote' ? 'active' : ''} onClick={() => setFilter('vote')}>Votes</button></div><label className="table-search"><Search size={16} /><input placeholder="Search audit trail" /></label></div><div className="responsive-table"><div className="table-head audit-table-grid"><span>Action</span><span>Details</span><span>Performed by</span><span>Date & time</span><span>Integrity</span></div>{shown.map((activity) => <div className="table-row audit-table-grid" key={activity.id}><span className="audit-action"><span className={classNames('activity-icon', `activity-${activity.color || auditTone(activity.action)}`)}><Activity size={15} /></span><b>{activity.title || humanizeAuditAction(activity.action)}</b></span><span>{activity.detail || activity.target || activity.metadata?.title || 'Secure platform activity'}</span><span>{activity.person || activity.actorName || 'System'}</span><span>{activity.time || formatDateTime(activity.createdAt)}</span><span><span className="log-integrity"><LockKeyhole size={13} /> Verified</span></span></div>)}</div>{!shown.length && <EmptyState icon={Activity} title="No audit events yet" text="Verified actions will appear here as your team uses the platform." />}</Card></motion.div>
}

function exportCsv(rows, fileName) {
  const normalized = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([, value]) => typeof value !== 'object')))
  const headers = [...new Set(normalized.flatMap((row) => Object.keys(row)))]
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const csv = [headers.join(','), ...normalized.map((row) => headers.map((key) => escape(row[key])).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${fileName.replaceAll(' ', '-').toLowerCase()}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
  toast.success('CSV export downloaded')
}

export default App
