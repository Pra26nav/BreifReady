import { describe, expect, it } from 'vitest';
import { TO_BE_CONFIRMED } from '@briefready/analyzer';
import {
  SEED_PROJECTS,
  buildProjectPath,
  formatAgreementAsMarkdown,
  formatAgreementAsPlainText,
  formatInr,
  getProjectById,
  getProjectGroupLabel,
  moveProjectToGroup,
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

  it('formats INR amounts and keeps unset agreement fields strictly "To be confirmed"', () => {
    expect(formatInr(150000)).toBe('₹1,50,000');
    expect(formatInr(45000)).toBe('₹45,000');
    expect(formatInr(null)).toBe(TO_BE_CONFIRMED);

    const northside = getProjectById('northside-clinic-intake')!;
    const milestoneSum = northside.agreement.milestones.reduce(
      (sum, m) => sum + (m.amountInr ?? 0),
      0,
    );
    expect(milestoneSum).toBe(northside.agreement.totalFeeInr);
    expect(northside.agreement.paymentMethod).toBe('Bank Transfer');

    const startup = getProjectById('startup-marketing-site')!;
    expect(startup.agreement.totalFeeInr).toBeNull();
    expect(startup.agreement.clientAddress).toBe(TO_BE_CONFIRMED);
    expect(startup.agreement.freelancerAddress).toBe(TO_BE_CONFIRMED);
    expect(startup.agreement.paymentDays).toBeNull();

    const md = formatAgreementAsMarkdown(northside);
    const txt = formatAgreementAsPlainText(northside);
    for (const heading of [
      'FREELANCE SERVICE AGREEMENT & SCOPE OF WORK',
      '1. Project Overview & Scope of Work',
      '2. Timeline & Milestones',
      '3. Compensation & Payment Terms',
      '4. Intellectual Property (IP) Rights',
      '5. Confidentiality & Non-Disclosure',
      '6. Independent Contractor Status',
      '7. Termination',
      'Accepted and Agreed',
      'review with qualified counsel before signing',
    ]) {
      expect(md).toContain(heading);
      expect(txt).toContain(heading);
    }
    expect(md).toContain('₹1,50,000');
    expect(formatAgreementAsMarkdown(startup)).toContain(TO_BE_CONFIRMED);
  });

  it('seeds History (completed) and Watchlist (upcoming) projects and moves between lifecycle groups', () => {
    const history = SEED_PROJECTS.filter((p) => p.group === 'completed');
    const watchlist = SEED_PROJECTS.filter((p) => p.group === 'upcoming');

    expect(history.length).toBeGreaterThanOrEqual(2);
    expect(watchlist.length).toBeGreaterThanOrEqual(2);
    expect(getProjectGroupLabel('completed')).toBe('History');
    expect(getProjectGroupLabel('upcoming')).toBe('Watchlist');

    const civic = getProjectById('civic-helpdesk-audit')!;
    expect(civic.budget).toBe(TO_BE_CONFIRMED);
    expect(civic.completedAt).toBe('2026-10-04');

    const lumen = getProjectById('lumen-pricing-redesign')!;
    expect(lumen.targetStart).toBe(TO_BE_CONFIRMED);
    expect(lumen.deadline).toBe(TO_BE_CONFIRMED);

    const movedToWatchlist = moveProjectToGroup(
      getProjectById('northside-clinic-intake')!,
      'upcoming',
    );
    expect(movedToWatchlist.group).toBe('upcoming');
    expect(movedToWatchlist.status).toBe('Upcoming');
    expect(movedToWatchlist.targetStart).toBe(TO_BE_CONFIRMED);

    const movedToHistory = moveProjectToGroup(movedToWatchlist, 'completed');
    expect(movedToHistory.group).toBe('completed');
    expect(movedToHistory.status).toBe('Completed');
    expect(movedToHistory.completedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const movedBackLive = moveProjectToGroup(movedToHistory, 'live');
    expect(movedBackLive.group).toBe('live');
    expect(movedBackLive.status).toBe('Active');
  });
});
