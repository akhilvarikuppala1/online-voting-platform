export const formatRelativeDate = (date) => {
  const target = new Date(date)
  const now = new Date()
  const diff = Math.max(0, target - now)
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  if (days > 0) return `${days}d ${hours}h left`
  if (hours > 0) return `${hours}h left`
  return 'Closing soon'
}

export const demoProfiles = {
  voter: {
    uid: 'demo-voter',
    displayName: 'Alex Morgan',
    email: 'alex.morgan@northstar.edu',
    photoURL: '',
    phone: '+1 (415) 555-0148',
    address: 'San Francisco, California',
    bio: 'Computer science student and community volunteer passionate about transparent decision-making.',
    role: 'voter',
    status: 'active',
    joinedAt: '2025-09-14T10:30:00.000Z',
    biometricEnabled: true,
    notifications: { electionUpdates: true, results: true, weeklyDigest: false },
  },
  admin: {
    uid: 'demo-admin',
    displayName: 'Maya Chen',
    email: 'maya.chen@northstar.edu',
    photoURL: '',
    phone: '+1 (415) 555-0198',
    address: 'San Francisco, California',
    bio: 'Director of student engagement and election administrator.',
    role: 'admin',
    status: 'active',
    joinedAt: '2024-07-02T10:30:00.000Z',
    biometricEnabled: true,
    notifications: { electionUpdates: true, results: true, weeklyDigest: true },
  },
}

export const demoElections = [
  {
    id: 'student-council-2026',
    title: 'Student Council President',
    description: 'Choose the next student leader to represent our campus community for the 2026–27 year.',
    category: 'Student government',
    creatorName: 'Maya Chen',
    creatorAvatar: 'MC',
    startDate: '2026-07-15T09:00:00.000Z',
    endDate: '2026-07-24T20:00:00.000Z',
    status: 'open',
    visibility: 'Campus-wide',
    voteCount: 842,
    eligibleVoters: 1240,
    banner: 'aurora',
    rules: ['One secure vote per verified student', 'Voting is anonymous and irreversible', 'Results publish after the ballot closes'],
    candidates: [
      { id: 'jordan-lee', name: 'Jordan Lee', initials: 'JL', party: 'Forward Together', role: 'Junior · Economics', description: 'Building a more connected, sustainable campus.', manifesto: 'Access, belonging, and practical action for every student.', color: 'blue', votes: 426 },
      { id: 'samira-patel', name: 'Samira Patel', initials: 'SP', party: 'Student First', role: 'Junior · Public Policy', description: 'A stronger voice for wellness, affordability, and opportunity.', manifesto: 'An inclusive campus designed around student needs.', color: 'violet', votes: 416 },
    ],
  },
  {
    id: 'innovation-fund',
    title: 'Innovation Fund Priorities',
    description: 'Help choose which student-led initiative receives the next round of community funding.',
    category: 'Community funding',
    creatorName: 'Innovation Office',
    creatorAvatar: 'IO',
    startDate: '2026-07-18T08:00:00.000Z',
    endDate: '2026-07-28T18:00:00.000Z',
    status: 'open',
    visibility: 'Members only',
    voteCount: 392,
    eligibleVoters: 720,
    banner: 'ocean',
    rules: ['Select the project you believe creates the greatest impact', 'One verified ballot per member'],
    candidates: [
      { id: 'green-lab', name: 'The Green Lab', initials: 'GL', party: 'Climate collective', role: 'Student initiative', description: 'A hands-on space for circular design and climate research.', manifesto: 'Turn campus waste into student-powered solutions.', color: 'emerald', votes: 172 },
      { id: 'access-lab', name: 'Access Lab', initials: 'AL', party: 'Open campus', role: 'Student initiative', description: 'Tools and programs that make campus more accessible for all.', manifesto: 'Make belonging visible in every learning space.', color: 'rose', votes: 133 },
      { id: 'maker-mobile', name: 'Maker Mobile', initials: 'MM', party: 'Build together', role: 'Student initiative', description: 'A mobile fabrication studio for local schools and nonprofits.', manifesto: 'Put creative tools in more hands.', color: 'amber', votes: 87 },
    ],
  },
  {
    id: 'wellness-board',
    title: 'Wellness Advisory Board',
    description: 'Elect two representatives who will help shape campus health and wellbeing programs.',
    category: 'Board election',
    creatorName: 'Campus Life',
    creatorAvatar: 'CL',
    startDate: '2026-07-10T09:00:00.000Z',
    endDate: '2026-07-21T17:00:00.000Z',
    status: 'open',
    visibility: 'Campus-wide',
    voteCount: 614,
    eligibleVoters: 1240,
    banner: 'sunset',
    rules: ['Choose one candidate', 'Elected representatives serve one academic year'],
    candidates: [
      { id: 'avery-nelson', name: 'Avery Nelson', initials: 'AN', party: 'Wellness works', role: 'Senior · Psychology', description: 'Peer support and healthy routines that meet students where they are.', manifesto: 'Care should be easy to find and safe to ask for.', color: 'rose', votes: 244 },
      { id: 'noah-williams', name: 'Noah Williams', initials: 'NW', party: 'Thrive now', role: 'Sophomore · Biology', description: 'Better mental health resources and recreation for every schedule.', manifesto: 'A campus that helps us thrive, not just cope.', color: 'orange', votes: 221 },
      { id: 'mia-garcia', name: 'Mia Garcia', initials: 'MG', party: 'Care collective', role: 'Junior · Nursing', description: 'Expanding the conversation around preventive care and connection.', manifesto: 'Small changes can make care feel human.', color: 'blue', votes: 149 },
    ],
  },
  {
    id: 'alumni-board',
    title: 'Alumni Board Representative',
    description: 'A finished election for the graduating class representative.',
    category: 'Alumni',
    creatorName: 'Alumni Office',
    creatorAvatar: 'AO',
    startDate: '2026-06-02T09:00:00.000Z',
    endDate: '2026-06-14T18:00:00.000Z',
    status: 'closed',
    visibility: 'Graduating class',
    voteCount: 486,
    eligibleVoters: 610,
    banner: 'indigo',
    rules: ['One verified ballot per graduating student'],
    candidates: [
      { id: 'camille-ross', name: 'Camille Ross', initials: 'CR', party: 'Next chapter', role: 'Senior · Design', description: 'Connecting new graduates with lifelong opportunities.', manifesto: 'A stronger bridge from campus to career.', color: 'violet', votes: 276 },
      { id: 'theo-barnes', name: 'Theo Barnes', initials: 'TB', party: 'Always Northstar', role: 'Senior · Finance', description: 'A practical alumni network built around mentorship.', manifesto: 'Relationships that last beyond graduation.', color: 'blue', votes: 210 },
    ],
  },
]

export const demoVotes = [
  {
    id: 'alumni-board_demo-voter',
    electionId: 'alumni-board',
    candidateId: 'camille-ross',
    candidateName: 'Camille Ross',
    votedAt: '2026-06-11T14:42:00.000Z',
    resultStatus: 'Published',
  },
  {
    id: 'sustainability_demo-voter',
    electionId: 'sustainability-committee',
    electionTitle: 'Sustainability Committee',
    candidateId: 'recycle-first',
    candidateName: 'Recycle First',
    votedAt: '2026-05-22T10:16:00.000Z',
    resultStatus: 'Published',
  },
]

export const demoUsers = [
  { id: 'u-001', displayName: 'Alex Morgan', email: 'alex.morgan@northstar.edu', initials: 'AM', role: 'Voter', status: 'Active', joined: 'Sep 14, 2025', voted: 2, color: 'blue' },
  { id: 'u-002', displayName: 'Jordan Lee', email: 'jordan.lee@northstar.edu', initials: 'JL', role: 'Voter', status: 'Active', joined: 'Aug 28, 2025', voted: 1, color: 'violet' },
  { id: 'u-003', displayName: 'Priya Shah', email: 'priya.shah@northstar.edu', initials: 'PS', role: 'Administrator', status: 'Active', joined: 'Jul 10, 2024', voted: 4, color: 'rose' },
  { id: 'u-004', displayName: 'Mateo Cruz', email: 'mateo.cruz@northstar.edu', initials: 'MC', role: 'Voter', status: 'Suspended', joined: 'Oct 07, 2025', voted: 0, color: 'amber' },
  { id: 'u-005', displayName: 'Sofia Kim', email: 'sofia.kim@northstar.edu', initials: 'SK', role: 'Voter', status: 'Active', joined: 'Jan 18, 2026', voted: 3, color: 'emerald' },
  { id: 'u-006', displayName: 'Evan Brooks', email: 'evan.brooks@northstar.edu', initials: 'EB', role: 'Voter', status: 'Active', joined: 'Feb 03, 2026', voted: 1, color: 'orange' },
]

export const demoAdminRequests = [
  { id: 'r-001', name: 'Sofia Kim', email: 'sofia.kim@northstar.edu', initials: 'SK', color: 'emerald', organization: 'Student Accessibility Coalition', experience: 'Coordinated two campus-wide surveys and served as accessibility liaison.', reason: 'I want to help run accessible, well-documented elections for student organizations.', additionalComments: 'Available to support evening and weekend election windows.', submittedAt: 'July 18, 2026', status: 'Pending' },
  { id: 'r-002', name: 'Evan Brooks', email: 'evan.brooks@northstar.edu', initials: 'EB', color: 'blue', organization: 'Graduate Student Association', experience: 'Treasurer and election committee volunteer for two years.', reason: 'Our association would like a trained voting administrator.', additionalComments: '', submittedAt: 'July 17, 2026', status: 'Pending' },
  { id: 'r-003', name: 'Iris Santos', email: 'iris.santos@northstar.edu', initials: 'IS', color: 'violet', organization: 'Community Outreach', experience: 'Student leader and peer mentor.', reason: 'Support transparent club elections.', additionalComments: '', submittedAt: 'July 10, 2026', status: 'Approved' },
  { id: 'r-004', name: 'Daniel Park', email: 'daniel.park@northstar.edu', initials: 'DP', color: 'rose', organization: 'Entrepreneurship Society', experience: 'Event organizer.', reason: 'Help with our board election.', additionalComments: '', submittedAt: 'July 03, 2026', status: 'Rejected' },
]

export const demoActivity = [
  { id: 1, type: 'vote', title: 'Ballot submitted', detail: 'Innovation Fund Priorities', person: 'Alex Morgan', time: '12 min ago', color: 'emerald' },
  { id: 2, type: 'election', title: 'Election published', detail: 'Wellness Advisory Board', person: 'Maya Chen', time: '48 min ago', color: 'violet' },
  { id: 3, type: 'request', title: 'Admin request received', detail: 'Sofia Kim · Accessibility Coalition', person: 'Sofia Kim', time: '2 hr ago', color: 'blue' },
  { id: 4, type: 'result', title: 'Results declared', detail: 'Alumni Board Representative', person: 'Priya Shah', time: 'Yesterday', color: 'amber' },
  { id: 5, type: 'admin', title: 'Administrator promoted', detail: 'Iris Santos', person: 'Maya Chen', time: 'Yesterday', color: 'rose' },
]

export const voteTrend = [
  { name: 'Mon', votes: 48, users: 14 },
  { name: 'Tue', votes: 74, users: 22 },
  { name: 'Wed', votes: 121, users: 31 },
  { name: 'Thu', votes: 158, users: 38 },
  { name: 'Fri', votes: 142, users: 27 },
  { name: 'Sat', votes: 188, users: 43 },
  { name: 'Sun', votes: 224, users: 36 },
]

export const participationData = [
  { name: 'Voted', value: 842, color: '#5b5cf6' },
  { name: 'Not yet', value: 398, color: '#e9eaf5' },
]

export const statusData = [
  { name: 'Open', value: 3, fill: '#20b486' },
  { name: 'Closed', value: 6, fill: '#8187a8' },
  { name: 'Draft', value: 2, fill: '#f5ad42' },
]
