export const PROFILE = {
  name: 'Sumit Patel',
  role: 'Computer Science student and web developer',
  university: 'Lovely Professional University',
  location: 'Phagwara, Punjab',
  hometown: 'Bhopal, Madhya Pradesh',
  cgpa: '9.62',
  degree: 'B.Tech in Computer Science and Engineering',
  degreeRange: 'Aug 2025 – May 2029',
  email: 'sumit.patel10a@gmail.com',
  githubUsername: 'sumit-p2005',
  githubUrl: 'https://github.com/sumit-p2005',
  linkedinUrl: 'https://www.linkedin.com/in/sumit-patel-79a28937a/',
  portrait: '/sumit.png',
} as const;

export const CAMPUS_CONNECT = {
  title: 'Campus Connect LPU',
  url: 'https://lpucampusconnect.in/',
  role: 'Co-developer',
  collaborator: 'Rajvansh Mishra',
  summary:
    'A student-built platform with notes, mid-term and end-term papers, and PYQs for all four years, organised by subject code. Includes Google sign-in, search, roadmaps, and mess menu.',
  publicStatsNote:
    'Numbers below are from the public homepage snapshot captured in Dec 2026.',
  features: [
    {
      id: 'home',
      title: 'All four years in one place',
      description:
        'Pick your year or search a subject code like CSE306 to jump straight to shared notes, exam papers, and PYQs.',
      route: 'https://lpucampusconnect.in/',
      screenshot: '/screenshots/campus-connect-desktop.png',
      mobileScreenshot: '/screenshots/campus-connect-mobile.png',
      isPublic: true,
      label: 'Campus Connect homepage',
    },
    {
      id: 'library',
      title: 'Study library by subject code',
      description:
        'Sort materials by year, subject code, or type — notes, mid-term papers, end-term papers, and PYQs — ready to read or download.',
      route: 'https://lpucampusconnect.in/library',
      screenshot: '/screenshots/campus-connect-library.png',
      mobileScreenshot: '/screenshots/campus-connect-library.png',
      isPublic: true,
      label: 'Campus Connect study library',
    },
    {
      id: 'subjects',
      title: 'Subjects directory & search',
      description:
        'Browse courses like CSE111, CSE326, CHE110, and ECE131 with clear tags showing what papers and notes exist for each.',
      route: 'https://lpucampusconnect.in/subjects',
      screenshot: '/screenshots/campus-connect-subjects.png',
      mobileScreenshot: '/screenshots/campus-connect-subjects.png',
      isPublic: true,
      label: 'Campus Connect subjects directory',
    },
    {
      id: 'auth',
      title: 'Google sign-in, roadmaps & mess menu',
      description:
        'Students sign in with Google to open personal study roadmaps, the daily mess menu, and saved materials.',
      route: 'https://lpucampusconnect.in/roadmaps',
      screenshot: '/screenshots/campus-connect-signin.png',
      mobileScreenshot: null,
      isPublic: false,
      label: 'Google sign-in screen',
      lockedSlots: [
        'Student dashboard (after sign-in)',
        'Study roadmaps (after sign-in)',
        'Hostel mess menu (after sign-in)',
      ],
    },
  ],
} as const;

export interface ProjectItem {
  id: string;
  title: string;
  period: string;
  kind: string;
  summary: string;
  highlights: string[];
  stack: string[];
  linkLabel: string;
  linkUrl: string;
  accent: 'blue' | 'teal' | 'amber';
}

export const MORE_PROJECTS: ProjectItem[] = [
  {
    id: 'lpu-auto-connect',
    title: 'LPU Auto Connect',
    period: 'Aug 2026',
    kind: 'Android app & MV3 extension',
    summary:
      'Automates LPU Wi-Fi captive-portal login across Android devices and Chromium browsers.',
    highlights: [
      'Background Wi-Fi detection and push notifications',
      'Secure credential storage and WebView automation',
      'Wi-Fi-specific network routing for reliable authentication',
      'Signed, shareable Android APK and Manifest V3 browser extension',
    ],
    stack: ['Android', 'WebView', 'Manifest V3', 'JavaScript'],
    linkLabel: 'Open Google Drive folder',
    linkUrl: 'https://drive.google.com/drive/folders/12X_CcFmokVFNXI3X-uU8Q3MJdIqWFX5a',
    accent: 'blue',
  },
  {
    id: 'waterwise-ai',
    title: 'WaterWise-AI',
    period: 'Mar – Apr 2026',
    kind: 'Full-stack web app & ML model',
    summary:
      'Water Quality Index (WQI) prediction and analysis platform powered by a dataset-driven KNN model.',
    highlights: [
      'Combines PHP, MySQL, JavaScript, and a KNN prediction model',
      'Interactive dashboards and live maps for trend visualization',
      'AI-based water quality recommendations',
      'Responsive 3D interface with dark and light mode support',
    ],
    stack: ['PHP', 'MySQL', 'JavaScript', 'KNN Model'],
    linkLabel: 'View on GitHub',
    linkUrl: 'https://github.com/sumit-p2005/waterwise-ai',
    accent: 'teal',
  },
  {
    id: 'aetherweb-ai',
    title: 'AetherWeb AI',
    period: 'Dec 2025 – Jan 2026',
    kind: '3D web platform',
    summary:
      'A 3D animated AI-powered web development platform built with reusable components and smooth motion.',
    highlights: [
      'Built with React, Tailwind CSS, Framer Motion, and Three.js',
      'Responsive, interactive UI/UX with reusable component architecture',
      'Glassmorphism surfaces showcasing AI-driven web solutions',
    ],
    stack: ['React', 'Tailwind CSS', 'Framer Motion', 'Three.js'],
    linkLabel: 'View on GitHub',
    linkUrl: 'https://github.com/sumit-p2005/aetherweb-ai',
    accent: 'amber',
  },
];

export interface SkillGroup {
  category: string;
  items: string[];
}

export const SKILL_GROUPS: SkillGroup[] = [
  { category: 'Languages', items: ['C', 'C++', 'Python', 'Java (basic)', 'SQL'] },
  { category: 'Web', items: ['HTML', 'CSS', 'JavaScript'] },
  { category: 'Databases', items: ['PostgreSQL', 'MongoDB'] },
  { category: 'Tools & AI', items: ['Git', 'GitHub', 'VS Code', 'Antigravity', 'Claude Code'] },
];

export const ALL_SKILLS: string[] = SKILL_GROUPS.flatMap((g) => g.items);

export const ACHIEVEMENTS = [
  {
    id: 'promptwars',
    target: 1000,
    prefix: 'Top ',
    suffix: '',
    headline: 'of 50,000+ participants (top 2%)',
    detail: 'Hack2Skill × Google for Developers Virtual PromptWars',
    note: 'Completed as one of 2,500 certified participants',
  },
  {
    id: 'dsa',
    target: 50,
    prefix: '',
    suffix: '+',
    headline: 'problems solved',
    detail: 'LeetCode and HackerRank',
    note: 'Practising consistently since Jan 2026',
  },
] as const;

export const EDUCATION = [
  {
    hash: '962btech',
    branch: 'HEAD -> main',
    degree: 'B.Tech in Computer Science and Engineering',
    school: 'Lovely Professional University',
    location: 'Phagwara, Punjab',
    period: 'Aug 2025 – May 2029',
    score: 'CGPA 9.62',
  },
  {
    hash: '826xii24',
    branch: 'origin/xii',
    degree: 'Class XII (Senior Secondary)',
    school: 'Shri L S Memorial H S School',
    location: 'Bhopal, Madhya Pradesh',
    period: '2023 – 2024',
    score: '82.6%',
  },
  {
    hash: '854x2022',
    branch: 'init',
    degree: 'Class X (Secondary)',
    school: "People's Public School",
    location: 'Bhopal, Madhya Pradesh',
    period: '2021 – 2022',
    score: '85.4%',
  },
] as const;

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  status: 'Completed' | 'Pursuing';
  url?: string;
}

export const CERTIFICATES: CertificateItem[] = [
  {
    id: 'python-tp',
    title: 'Python Programming',
    issuer: 'Tutorials Point',
    status: 'Completed',
    url: 'https://drive.google.com/file/d/1IiwZANj3anfqw14MWM3IEcvIHpNbSUGV/view',
  },
  {
    id: 'intro-ai',
    title: 'Introduction to AI',
    issuer: 'Infosys Springboard',
    status: 'Completed',
    url: 'https://drive.google.com/file/d/1YhEVye9_1lR0tNB9aHhFdiNKZOWUY--6/view',
  },
  {
    id: 'cpp-infosys',
    title: 'C++ Programming',
    issuer: 'Infosys Springboard',
    status: 'Completed',
    url: 'https://drive.google.com/file/d/17gUJnRdKE8Fzdw2-iN1CpGtkx8xXMnay/view',
  },
  {
    id: 'adv-java',
    title: 'Advanced Java',
    issuer: 'GeeksforGeeks',
    status: 'Pursuing',
  },
];

/* Fallback repo records strictly from verified facts in the prompt (zero invented stats) */
export const FALLBACK_REPOS = [
  {
    id: 1,
    name: 'waterwise-ai',
    description:
      'Water quality prediction with PHP, MySQL, JavaScript, and a KNN model; dashboards, live maps, 3D UI.',
    html_url: 'https://github.com/sumit-p2005/waterwise-ai',
    language: 'PHP / JS',
    updated_at: '2026-04-01T00:00:00Z',
    stargazers_count: null as number | null,
    forks_count: null as number | null,
  },
  {
    id: 2,
    name: 'aetherweb-ai',
    description:
      '3D animated AI web development platform built with React, Tailwind CSS, Framer Motion, and Three.js.',
    html_url: 'https://github.com/sumit-p2005/aetherweb-ai',
    language: 'JavaScript',
    updated_at: '2026-01-01T00:00:00Z',
    stargazers_count: null as number | null,
    forks_count: null as number | null,
  },
];

export const NAV_ITEMS = [
  { id: 'about', label: 'About' },
  { id: 'campus-connect', label: 'Campus Connect' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'github', label: 'GitHub' },
  { id: 'education', label: 'Education' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'contact', label: 'Contact' },
] as const;

/* Skill characters used by the Hero portrait canvas compiler */
export const PORTRAIT_GLYPHS = 'C++PyJSSQLHTMLCSSGitDB01{}<>/=';
