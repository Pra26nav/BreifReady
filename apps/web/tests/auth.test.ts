import { describe, expect, it } from 'vitest';
import {
  DEMO_USER_PROFILE,
  USER_ROLE_OPTIONS,
  createDemoAuthUser,
  deriveDisplayName,
  getGatedActionCopy,
  isValidAuthEmail,
} from '../src/lib/auth';

describe('auth helpers', () => {
  it('derives clean display names from email addresses', () => {
    expect(deriveDisplayName('dr.elena_vance@northside.org')).toBe('Dr Elena Vance');
    expect(deriveDisplayName('maya-patel@example.com')).toBe('Maya Patel');
  });

  it('creates the exact Demo User profile for Pranav Sharma / Acme Studio (Owner)', () => {
    const demo = createDemoAuthUser();
    expect(demo.displayName).toBe('Pranav Sharma');
    expect(demo.identifier).toBe('USR-PRANAV-046');
    expect(demo.email).toBe('24sharmap_2@rbunagpur.in');
    expect(demo.orgName).toBe('Acme Studio');
    expect(demo.orgRoleLabel).toBe('Owner');
    expect(demo.onboardingComplete).toBe(true);
    expect(DEMO_USER_PROFILE.orgId).toBe('org-acme');
  });

  it('accepts standard emails and the exact demo email 24sharmap_2@rbunagpur.in', () => {
    expect(isValidAuthEmail('24sharmap_2@rbunagpur.in')).toBe(true);
    expect(isValidAuthEmail('maya@acmestudio.example')).toBe(true);
    expect(isValidAuthEmail('')).toBe(false);
    expect(isValidAuthEmail('not-an-email')).toBe(false);
  });

  it('provides contextual messaging for every gated action', () => {
    expect(getGatedActionCopy('save_brief').title).toMatch(/save/i);
    expect(getGatedActionCopy('reingest').title).toMatch(/re-ingest/i);
    expect(getGatedActionCopy('share_export').title).toMatch(/share/i);
    expect(getGatedActionCopy('copy_markdown').title).toMatch(/share/i);
    expect(getGatedActionCopy('copy_plain_text').title).toMatch(/share/i);
  });

  it('maps every onboarding role option to a valid preset', () => {
    const valid = ['web_app', 'landing_page', 'design_sprint'];
    for (const opt of USER_ROLE_OPTIONS) {
      expect(valid).toContain(opt.suggestedPreset);
    }
  });
});
