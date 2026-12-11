'use strict';
/* Static game content: text, snippets, reviews, pings, interview banks, scare definitions. */

const WHISPERS = [
  'come to the office',
  'behind you',
  'he cannot save you',
  'productivity is a lie',
  'i am in the walls',
  'look at me'
];

const CREEPY = [
  { from: '█████', text: 'I can see you typing.', good: 'Block sender', bad: 'Who is this?' },
  { from: 'unknown', text: 'Your front door is unlocked.', good: 'Block sender', bad: '…check the door' },
  { from: 'Dave (Eng Mgr)?', text: 'Behind you. Not Dave.', good: 'Report spam', bad: 'turn around' },
  { from: '█████', text: 'Nice ticket. Last one.', good: 'Block sender', bad: 'lol thanks' }
];

const SNIPPETS = [
  "const sum = (a, b) => a + b;",
  "if (user == null) return;",
  "for (let i = 0; i < n; i++) {",
  "npm run build && npm test",
  "git commit -m \"fix: typo\"",
  "SELECT * FROM jobs WHERE remote;",
  "await fetch('/api/tickets');",
  "export default function App() {",
  "return items.map(x => x * 2);",
  "docker compose up -d --build",
  "let ok = list.every(Boolean);",
  "console.log('shipping it');",
  "kubectl get pods -n prod",
  "git push origin main --force"
];

const REVIEWS = [
  {
    lines: [
      "function avg(a) {",
      "  let s = 0;",
      "  for (let i = 0; i <= a.length; i++)",
      "    s += a[i];",
      "  return s / a.length;",
      "}"
    ],
    bug: 2
  },
  {
    lines: [
      "app.post('/login', (req, res) => {",
      "  const q = `SELECT * FROM users WHERE name='${req.body.name}'`;",
      "  db.query(q, (err, rows) => {",
      "    res.json(rows);",
      "  });",
      "});"
    ],
    bug: 1
  },
  {
    lines: [
      "async function load() {",
      "  const r = fetch('/api/data');",
      "  const j = await r.json();",
      "  return j;",
      "}"
    ],
    bug: 1
  },
  {
    lines: [
      "if (user.role = 'admin') {",
      "  grantAccess();",
      "} else {",
      "  deny();",
      "}"
    ],
    bug: 0
  },
  {
    lines: [
      "let total = 0;",
      "items.forEach(async (i) => {",
      "  total += await price(i);",
      "});",
      "console.log(total);"
    ],
    bug: 4
  },
  {
    lines: [
      "const pw = 'hunter2';",
      "if (input === pw) {",
      "  login();",
      "}",
      "return;"
    ],
    bug: 0
  }
];

const PINGS = [
  { from: 'Dave (Eng Mgr)', text: 'Can you take a look at PR #412?', good: 'On it 👍', bad: 'per my last email' },
  { from: 'Priya (QA)', text: 'Staging is down again, any idea?', good: 'Checking logs now', bad: 'have you tried not breaking it' },
  { from: '#standup-bot', text: 'Reminder: update your ticket status.', good: 'Updated ✅', bad: '🙂' },
  { from: 'Karen (HR)', text: 'Quick sync about "workplace flexibility"?', good: 'Sure, 5 min', bad: 'Contract. Section 4.' },
  { from: 'Tom (Intern)', text: 'How do I revert a merge?', good: 'git revert -m 1 <sha>', bad: 'Pain. Just pain.' },
  { from: 'Dave (Eng Mgr)', text: 'Sprint demo in 10, are you ready?', good: 'Ready!', bad: 'define ready' },
  { from: 'Lee (Ops)', text: 'Prod alert: CPU 98%. Can you look?', good: 'On it, 2 min', bad: 'is it haunted?' },
  { from: 'Priya (QA)', text: 'Found 3 regressions in your branch.', good: 'Thanks, fixing', bad: 'works on my machine' }
];

const QS_SCREEN = [
  {
    q: 'Why are you looking to leave your current company?',
    o: ['Seeking growth and a remote-first culture', 'My employer summoned a demon', 'Mostly the money. All of it.']
  },
  {
    q: 'Tell me about a conflict with a coworker.',
    o: ['We aligned on goals and resolved it calmly', 'I do not have coworkers, I have summoners', 'I won. Next question.']
  },
  {
    q: 'Where do you see yourself in 5 years?',
    o: ['Leading a team shipping good products', 'Alive', 'Your job, honestly']
  },
  {
    q: 'Are you comfortable with async remote work?',
    o: ['Yes, I have years of experience', 'Define "comfortable"', 'Only if the lights stay on']
  },
  {
    q: 'What is your greatest weakness?',
    o: ['I over-polish; I now timebox it', 'Demons, mostly', 'Mondays']
  }
];

const QS_TECH = [
  { q: 'Time complexity of binary search?', o: ['O(log n)', 'O(n)', 'O(1)'] },
  { q: 'HTTP status for "resource created"?', o: ['201', '204', '302'] },
  { q: 'Which structure suits an LRU cache?', o: ['Hash map + doubly linked list', 'A stack', 'Binary heap only'] },
  { q: 'Undo last commit but keep the changes?', o: ['git reset --soft HEAD~1', 'git clean -fdx', 'git blame'] },
  { q: 'Smallest deployable unit in Kubernetes?', o: ['Pod', 'Node', 'Namespace'] },
  { q: 'The P in the CAP theorem stands for…', o: ['Partition tolerance', 'Performance', 'Persistence'] },
  { q: 'An idempotent request…', o: ['Has the same effect if repeated', 'Is always cached', 'Cannot fail'] },
  { q: 'What prevents SQL injection best?', o: ['Parameterized queries', 'Longer passwords', 'Minifying JS'] }
];

const COMPANIES = [
  'Globex Remote',
  'Initech Async',
  'Hooli Distributed',
  'Pied Piper WFH',
  'Soylent Cloud',
  'Wonka Digital',
  'Stark Remote Inc.',
  'Cyberdyne Home',
  'Vandelay Async'
];

const ROLES = [
  'Senior Backend Dev',
  'Full-Stack Engineer',
  'Platform Engineer',
  'Staff SWE',
  'DevOps (Remote-First)'
];

/* drain: productivity/s while active; ttl: seconds on screen; pen: penalty if it times out; from: first day it can appear */
const DEFS = {
  lights: { drain: 1.6, ttl: 14, from: 1, quip: ['The bulb dies. Something giggles.', 'Power flickers. A shape in the dark.'] },
  door: { drain: .8, ttl: 18, from: 1, quip: ['Doorbell. Nobody there. Again.', 'Three slow knocks. From inside the closet?'] },
  cat: { drain: .4, ttl: 9, pen: 8, from: 1, quip: ['Your mug slides off the desk. Slowly. Deliberately.', 'The cat stares at the corner. Then at you.'] },
  whisper: { drain: 1.2, ttl: 16, from: 1, quip: ['"…come to the office…" it breathes in your ear.', '"…hybrid is a lie…" a voice hisses.'] },
  face: { drain: 0, ttl: 3.4, pen: 14, from: 2, quip: ['A face presses against the monitor!'] },
  fake: { drain: .5, ttl: 14, from: 3, quip: ['A message from your "manager" arrives. Hm.'] },
  glitch: { drain: 1, ttl: 14, from: 4, quip: ['Your IDE starts speaking in tongues.'] }
};

const HR = [
  'Subject: Workplace Flexibility Update\n\nPer your contract we are legally unable to terminate you.\nPer our policy we have retained external resources to "encourage" attendance.\nThey start tonight.',
  'Subject: RE: RE: Where are you?\n\nWe noticed you are still alive. Congratulations.\nThe external resource has been upgraded to a "Senior Resource".\nPlease do not feed it.',
  'Subject: Calendar invite: 1:1 with Your Fears\n\nAttendance is mandatory.\nAnd now it can hijack your chat tools. Stay vigilant. Or come in.',
  'Subject: Productivity Optimization Initiative\n\nOur resource reports it can "smell the Jira boards". It is very motivated.\nIt now also corrupts developer tools. Synergy!',
  'Subject: Employee Wellness\n\nHave you considered Office Life? There is free fruit.\nThe resource says there is also a desk with your name on it.\nIt is carved. In the desk.',
  'Subject: FINAL NOTICE\n\nThe resource has been unusually calm. This is a bad sign.\nOur Legal team notes that "hunting" is not on the prohibited list. Technically.',
  'Subject: Last day before in-person mandate\n\nTomorrow the desk will be ready. So will it.\nSee you at 9:00.'
];

const DEATHS = [
  'Productivity hit zero. The loophole closes with a click. Your desk at the office is... fine. You are not at it.',
  'Your Jira board turned red. So did everything else. Contract: still valid. You: not.',
  'Zero output. The demon whispers "per my last email" and takes the rest of the day off.'
];

/* pipeline stage -> [label, tag class] */
const STAGE = {
  applied: ['Waiting for reply…', ''],
  screen: ['📞 Recruiter screen invite', 'hot'],
  techwait: ['Passed screen · scheduling technical…', ''],
  tech: ['🧠 Technical interview invite', 'hot'],
  offer: ['🎉 OFFER', 'win'],
  rejected: ['Rejected', 'dead'],
  ghosted: ['Ghosted', 'dead'],
  missed: ['Missed the call', 'dead'],
  failed: ['Failed interview', 'dead']
};
