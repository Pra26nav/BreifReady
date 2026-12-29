import { describe, expect, it } from 'vitest';
import { SEED_PROJECTS } from '../src/lib/projectsStore';
import {
  collectUniqueTechStacks,
  detectSkillsFromResumeText,
  filterProjectsByCriteria,
  formatFileSize,
  parseAppRoute,
} from '../src/lib/onboardingStore';

describe('onboardingStore', () => {
  it('parses all onboarding, projects feed, and detail routes cleanly', () => {
    expect(parseAppRoute('/')).toEqual({ kind: 'workspace' });
    expect(parseAppRoute('/onboarding/profile')).toEqual({
      kind: 'onboarding_profile',
    });
    expect(parseAppRoute('/onboarding/tech-stack')).toEqual({
      kind: 'onboarding_tech_stack',
    });
    expect(parseAppRoute('/projects')).toEqual({ kind: 'projects_feed' });
    expect(parseAppRoute('/projects/northside-clinic-intake')).toEqual({
      kind: 'project_details',
      projectId: 'northside-clinic-intake',
    });
  });

  it('collects unique sorted tech stacks across all seeded projects', () => {
    const stacks = collectUniqueTechStacks(SEED_PROJECTS);
    expect(stacks).toContain('React');
    expect(stacks).toContain('TypeScript');
    expect(stacks).toContain('Figma');
    expect(stacks).toContain('Postgres');
    expect(new Set(stacks).size).toBe(stacks.length);
  });

  it('filters projects strictly by selected tech stacks and group', () => {
    const all = filterProjectsByCriteria(SEED_PROJECTS, {
      selectedStacks: [],
      group: 'all',
    });
    expect(all.length).toBe(SEED_PROJECTS.length);

    const reactLive = filterProjectsByCriteria(SEED_PROJECTS, {
      selectedStacks: ['React'],
      group: 'live',
    });
    expect(reactLive.length).toBeGreaterThanOrEqual(2);
    expect(
      reactLive.every(
        (p) => p.group === 'live' && p.techStack.includes('React'),
      ),
    ).toBe(true);

    const empty = filterProjectsByCriteria(SEED_PROJECTS, {
      selectedStacks: ['Storybook'],
      group: 'upcoming',
    });
    expect(empty).toEqual([]);
  });

  it('detects skills from plain-text resumes and stays honest on binary resumes', () => {
    const stacks = collectUniqueTechStacks(SEED_PROJECTS);
    const plain = detectSkillsFromResumeText(
      'Built accessible React, TypeScript, and PostgreSQL apps with Tailwind CSS.',
      'resume.txt',
      stacks,
    );
    expect(plain.detectedSkills).toContain('React');
    expect(plain.detectedSkills).toContain('TypeScript');
    expect(plain.detectedSkills).toContain('Postgres');
    expect(plain.detectedSkills).toContain('Tailwind CSS');

    const binary = detectSkillsFromResumeText(null, 'alex-cv.pdf', stacks);
    expect(binary.detectedSkills).toEqual([]);
    expect(binary.parseNote).toMatch(/manual/i);

    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
  });
});
