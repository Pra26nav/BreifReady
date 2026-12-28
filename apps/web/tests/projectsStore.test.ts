import { describe, expect, it } from 'vitest';
import { TO_BE_CONFIRMED } from '@briefready/analyzer';
import {
  SEED_PROJECTS,
  buildProjectPath,
  getProjectById,
  normalizeGroundedValue,
  parseProjectIdFromPath,
} from '../src/lib/projectsStore';

describe('projectsStore', () => {
  it('populates both live and enrolled projects including Northside Clinic', () => {
    const live = SEED_PROJECTS.filter((p) => p.group === 'live');
    const enrolled = SEED_PROJECTS.filter((p) => p.group === 'enrolled');

    expect(live.length).toBeGreaterThanOrEqual(3);
    expect(enrolled.length).toBeGreaterThanOrEqual(3);

    const northside = getProjectById('northside-clinic-intake');
    expect(northside).not.toBeNull();
    expect(northside?.name).toBe('Northside Clinic Patient Intake Portal');
    expect(northside?.group).toBe('live');
    expect(northside?.preset).toBe('design_sprint');
    expect(northside?.revision).toBe('REV 1.0');
    // Unset budget/deadline/techStack must never be fabricated.
    expect(northside?.budget).toBe(TO_BE_CONFIRMED);
    expect(northside?.deadline).toBe(TO_BE_CONFIRMED);
    expect(northside?.techStack).toEqual([]);
  });

  it('defaults empty or missing metadata strictly to "To be confirmed"', () => {
    expect(normalizeGroundedValue('')).toBe(TO_BE_CONFIRMED);
    expect(normalizeGroundedValue('   ')).toBe(TO_BE_CONFIRMED);
    expect(normalizeGroundedValue(null)).toBe(TO_BE_CONFIRMED);
    expect(normalizeGroundedValue(undefined)).toBe(TO_BE_CONFIRMED);
    expect(normalizeGroundedValue('$18,000')).toBe('$18,000');
  });

  it('builds and parses /projects/:projectId routes safely', () => {
    const path = buildProjectPath('northside-clinic-intake');
    expect(path).toBe('/projects/northside-clinic-intake');
    expect(parseProjectIdFromPath(path)).toBe('northside-clinic-intake');
    expect(parseProjectIdFromPath('/projects/my%20project/')).toBe('my project');
    expect(parseProjectIdFromPath('/')).toBeNull();
    expect(parseProjectIdFromPath('/unknown/route')).toBeNull();
    expect(getProjectById('non-existent-id')).toBeNull();
  });
});
