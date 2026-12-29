import type { ProjectGroup, ProjectRecord } from './projectsStore';

export type ExperienceLevel =
  | 'Student / Fresher'
  | '0–1 yrs'
  | '1–3 yrs'
  | '3–5 yrs'
  | '5+ yrs';

export const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  'Student / Fresher',
  '0–1 yrs',
  '1–3 yrs',
  '3–5 yrs',
  '5+ yrs',
];

export const QUALIFICATION_SUGGESTIONS = [
  'B.Tech CSE',
  'MCA',
  'BCA',
  'M.Sc Computer Science',
  'Self-taught',
] as const;

export interface ResumeMetadata {
  fileName: string;
  fileSizeBytes: number;
  fileType: string;
  uploadedAt: string;
  detectedSkills: string[];
  parseNote: string;
}

export interface UserProfile {
  qualification: string;
  experienceLevel: ExperienceLevel | '';
  bio: string;
  portfolioUrl: string;
  resume: ResumeMetadata | null;
  isComplete: boolean;
  skipped: boolean;
  updatedAt: string | null;
}

export interface OnboardingStore {
  profile: UserProfile;
  selectedTechStacks: string[];
}

export type AppRoute =
  | { kind: 'workspace' }
  | { kind: 'hub' }
  | { kind: 'onboarding_profile' }
  | { kind: 'onboarding_tech_stack' }
  | { kind: 'projects_feed' }
  | { kind: 'communications' }
  | { kind: 'project_details'; projectId: string };

const ONBOARDING_STORAGE_KEY = 'briefready.onboarding.v1';

export function createEmptyOnboardingStore(): OnboardingStore {
  return {
    profile: {
      qualification: '',
      experienceLevel: '',
      bio: '',
      portfolioUrl: '',
      resume: null,
      isComplete: false,
      skipped: false,
      updatedAt: null,
    },
    selectedTechStacks: [],
  };
}

export function loadOnboardingStore(): OnboardingStore {
  try {
    if (typeof window === 'undefined') return createEmptyOnboardingStore();
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return createEmptyOnboardingStore();
    const parsed = JSON.parse(raw) as Partial<OnboardingStore>;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
      return createEmptyOnboardingStore();
    }
    return {
      profile: {
        ...createEmptyOnboardingStore().profile,
        ...parsed.profile,
      },
      selectedTechStacks: Array.isArray(parsed.selectedTechStacks)
        ? parsed.selectedTechStacks
        : [],
    };
  } catch {
    return createEmptyOnboardingStore();
  }
}

export function saveOnboardingStore(store: OnboardingStore): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota / privacy failures.
  }
}

export function parseAppRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/onboarding/profile') return { kind: 'onboarding_profile' };
  if (clean === '/onboarding/tech-stack') {
    return { kind: 'onboarding_tech_stack' };
  }
  if (clean === '/projects') return { kind: 'projects_feed' };
  if (clean === '/communications') return { kind: 'communications' };

  const detailMatch = /^\/projects\/([^/?#]+)$/i.exec(clean);
  if (detailMatch && detailMatch[1]) {
    try {
      return {
        kind: 'project_details',
        projectId: decodeURIComponent(detailMatch[1]),
      };
    } catch {
      return { kind: 'project_details', projectId: detailMatch[1] };
    }
  }
  return { kind: 'workspace' };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Returns sorted unique techStack names across all projects in projectsStore.ts.
 */
export function collectUniqueTechStacks(
  projects: readonly ProjectRecord[],
): string[] {
  const set = new Set<string>();
  for (const project of projects) {
    for (const tech of project.techStack) {
      const trimmed = tech.trim();
      if (trimmed) set.add(trimmed);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export type ProjectFeedGroupFilter = 'all' | Extract<ProjectGroup, 'live' | 'enrolled' | 'upcoming'>;

/**
 * Strict filter: returns only projects whose `techStack` array matches at least
 * one selected stack (empty `selectedStacks` = Show All Stacks) and matches the
 * optional project group toggle.
 */
export function filterProjectsByCriteria(
  projects: readonly ProjectRecord[],
  criteria: {
    selectedStacks: readonly string[];
    group: ProjectFeedGroupFilter;
  },
): ProjectRecord[] {
  const normalizedSelected = new Set(
    criteria.selectedStacks.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );

  return projects.filter((project) => {
    if (criteria.group !== 'all' && project.group !== criteria.group) {
      return false;
    }
    if (normalizedSelected.size === 0) {
      return true;
    }
    return project.techStack.some((tech) =>
      normalizedSelected.has(tech.trim().toLowerCase()),
    );
  });
}

const SKILL_ALIASES: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'React', regex: /\breact(\.?js)?\b/i },
  { canonical: 'TypeScript', regex: /\b(typescript|\bts\b)\b/i },
  { canonical: 'Tailwind CSS', regex: /\btailwind(\s*css)?\b/i },
  { canonical: 'Figma', regex: /\bfigma\b/i },
  { canonical: 'Postgres', regex: /\b(postgres|postgresql)\b/i },
  { canonical: 'REST API', regex: /\brest\s*api\b/i },
  { canonical: 'Vite', regex: /\bvite\b/i },
  { canonical: 'Storybook', regex: /\bstorybook\b/i },
  { canonical: 'WCAG 2.1 AA', regex: /\bwcag(\s*2\.1)?\b/i },
];

/**
 * Deterministically detects stack keyword suggestions from plain-text resume
 * contents (or filename cues only when the uploaded file is binary).
 * Never invents qualifications or years of experience.
 */
export function detectSkillsFromResumeText(
  textContent: string | null,
  fileName: string,
  availableStacks: readonly string[],
): { detectedSkills: string[]; parseNote: string } {
  const source = textContent !== null ? `${fileName}\n${textContent}` : fileName;
  const found = new Set<string>();

  for (const alias of SKILL_ALIASES) {
    if (alias.regex.test(source)) {
      found.add(alias.canonical);
    }
  }

  for (const stack of availableStacks) {
    const escaped = stack.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(source)) {
      found.add(stack);
    }
  }

  const detectedSkills = Array.from(found).sort((a, b) => a.localeCompare(b));
  const parseNote =
    textContent !== null
      ? detectedSkills.length > 0
        ? `Detected ${detectedSkills.length} tech keyword(s) from plain-text resume.`
        : 'Plain-text resume read cleanly; no matching stack keywords detected.'
      : detectedSkills.length > 0
        ? `Binary resume attached — detected ${detectedSkills.length} cue(s) from filename only. Fill qualification & experience manually.`
        : 'Binary resume attached — metadata saved. Fill qualification & experience manually (no unverified details invented).';

  return { detectedSkills, parseNote };
}
