export const LINKS = {
  instagram: 'https://www.instagram.com/blayyyyyk/',
  github: 'https://github.com/blayyyyyk/',
  linkedin: 'https://www.linkedin.com/in/blake-moody-2626ba11b/',
  email: 'mailto:blake@mpsych.org',
};

// Sections in page order. Each is composed after a spread in POSUTĀ POSTER and carries that spread's
// page numbers as its folios.
export const SECTIONS = [
  { id: 'about', title: 'About', folio: [200, 201] },
  { id: 'publications', title: 'Publications', folio: [366, 367] },
  { id: 'experience', title: 'Experience', folio: [240, 241] },
  { id: 'projects', title: 'Projects', folio: [46, 47] },
  { id: 'music', title: 'Music', folio: [206, 207] },
  { id: 'manga-anime', title: 'Manga / Anime', nav: 'Manga/Anime', folio: [278, 279] },
  { id: 'photos', title: 'Photos', folio: [230, 231] },
] as const;

export type SectionInfo = (typeof SECTIONS)[number];

export const ABOUT = [
  {
    title: 'Overview',
    text: 'I build web-native machine learning systems and research tooling for spatial reasoning, embodied agents, and geometric representations — with a bias toward fast, reproducible experiments and clean system design.',
  },
  {
    title: 'Background',
    text: 'I am a recent computer science graduate from the University of Massachusetts Boston. During my time there, I was an undergraduate researcher at the Machine Psychology Lab, a lab that combines biomedical technology with artificial intelligence.',
  },
  {
    title: 'Hobbies',
    text: 'In my spare time I practice photography with my Sony A7 iii, collect manga and vinyl records, sketch pictures of my dog, and teach myself Japanese. I enjoy travelling to other countries and playing video games.',
  },
];

export type ExperienceIconName = 'waypoints' | 'scan-search' | 'brain-circuit' | 'compass' | 'database';

export interface ExperienceItem {
  id: string;
  index: string;
  role: string;
  organization: string;
  location: string;
  period: string;
  icon: ExperienceIconName;
  highlights: string[];
}

export const EXPERIENCE: ExperienceItem[] = [
  {
    id: 'engramme-ai-residency-fellow',
    index: '01',
    role: 'AI Residency Fellow',
    organization: 'Engramme',
    location: 'San Francisco, CA',
    period: '6.2026 – 12.2026',
    icon: 'waypoints',
    highlights: [
      'Labelled training data and benchmarking pipeline for Entity Resolution models. Created new ER model which improves performance by 45%.',
    ],
  },
  {
    id: 'inia-biosciences-research-intern',
    index: '02',
    role: 'Research Intern',
    organization: 'Inia Biosciences',
    location: 'Boston, MA',
    period: '1.2026 – 5.2026',
    icon: 'scan-search',
    highlights: [
      'Evaluated UNet and semantic segmentation models for segmentation of spleens from MRI data.',
      'Finetuned the SAM3 model using data augmentation techniques to segment spleen MRI data, achieving a +20% accuracy increase in spleen abnormality detection.',
    ],
  },
  {
    id: 'northeastern-visiting-researcher',
    index: '03',
    role: 'Visiting Researcher',
    organization: 'Northeastern University',
    location: 'Boston, MA',
    period: '1.2026 – Present',
    icon: 'brain-circuit',
    highlights: [
      'Modernized a 25+ year old C codebase for graphing brain electrodes onto scalp.',
      'Engineered GPU-accelerated mesh analysis tools using PyTorch, slashing compute time from 10 minutes to 20 seconds.',
    ],
  },
  {
    id: 'umb-undergraduate-researcher',
    index: '04',
    role: 'Undergraduate Researcher',
    organization: 'University of Massachusetts – Boston',
    location: 'Boston, MA',
    period: '9.2024 – 5.2026',
    icon: 'compass',
    highlights: ['Researching contour-based representations in self-driving RL environments.'],
  },
  {
    id: 'mfs-swe-ds-intern',
    index: '05',
    role: 'Software Engineer / Data Science Intern',
    organization: 'MFS Investment Management',
    location: 'Boston, MA',
    period: '1.2025 – 8.2025',
    icon: 'database',
    highlights: [
      'Deployed DBT pipelines to transition legacy on-site Oracle databases to highly scalable cloud architectures (Snowflake, ADLS) to support large-scale downstream modeling and optimization tasks.',
      'Collaborated within a 100+ person cross-functional engineering organization, consistently delivering robust code and meeting project milestones through bi-weekly Agile/SCRUM sprints.',
    ],
  },
];

export interface Publication {
  Title?: string;
  Authors?: string;
  Link?: string;
  Date?: string;
  Journal?: string;
  Abstract?: string;
}

export interface PhotoMeta {
  width: number | null;
  height: number | null;
  rotation: number | null;
  date: string | null;
  cameraMake: string | null;
  cameraModel: string | null;
  lens: string | null;
  aperture: number | null;
  exposureTime: number | null;
  isoSpeed: number | null;
  focalLength: number | null;
  exposureMode: string | null;
  whiteBalance: string | null;
  exposureBias: number | null;
  meteringMode: string | null;
  flashUsed: boolean | null;
  maxApertureValue: number | null;
  colorSpace: string | null;
}

export interface Photo {
  id: string;
  title: string | null;
  description: string | null;
  fileExtension: string | null;
  fileSize: string | null;
  original: string;
  meta: PhotoMeta;
}

export interface GitHubProject {
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  language: string | null;
  stars: number;
  pushedAt: string;
  topics: string[];
  branch: string;
}

export interface GitHubActivity {
  id: string;
  repo: string;
  date: string;
  action: string;
  detail: string | null;
  url: string;
}

export interface ContributionCalendar {
  totalContributions: number;
  weeks: { contributionDays: { date: string; contributionCount: number; contributionLevel: string }[] }[];
}

export interface SiteContent {
  publications: Publication[];
  photos: Photo[];
  projects: GitHubProject[];
  activity: GitHubActivity[];
  calendar: ContributionCalendar | null;
  syncedAt?: string;
}

// Filled by the Next.js page from the server's live data (Sheets, Drive, GitHub) before the site boots.
export const content: SiteContent = { publications: [], photos: [], projects: [], activity: [], calendar: null };

export function setContent(next: Partial<SiteContent>): void {
  Object.assign(content, next);
}
