import { describe, expect, it } from 'vitest';
import {
  deriveDisplayName,
  getGatedActionCopy,
  USER_ROLE_OPTIONS,
} from '../src/lib/auth';

describe('auth helpers', () => {
  it('derives clean display names from email addresses', () => {
    expect(deriveDisplayName('dr.elena_vance@northside.org')).toBe('Dr Elena Vance');
    expect(deriveDisplayName('maya-patel@example.com')).toBe('Maya Patel');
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
