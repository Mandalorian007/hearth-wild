import { describe, expect, it } from 'vitest';
import { editionMark } from './edition';

describe('the edition mark', () => {
  it('prints the version and the short commit', () => {
    expect(
      editionMark({ version: '0.1.0', commit: '9e8653a4c0ffee1234567890abcdef1234567890' }),
    ).toBe('v0.1.0 · 9e8653a');
  });

  it('prints either part alone, and nothing when the build says nothing', () => {
    expect(editionMark({ version: 'v1.2' })).toBe('v1.2');
    expect(editionMark({ commit: 'ABCDEF1' })).toBe('abcdef1');
    expect(editionMark({})).toBe('');
    expect(editionMark({ version: '', commit: '', label: '' })).toBe('');
  });

  it('falls back to what the release label holds', () => {
    expect(editionMark({ label: 'v0.1.0' })).toBe('v0.1.0');
    expect(editionMark({ label: 'main-9e8653a4c0ffee1234567890abcdef1234567890' })).toBe('9e8653a');
    expect(editionMark({ version: '0.1.0', label: 'main-9e8653a4c0ffee' })).toBe(
      'v0.1.0 · 9e8653a',
    );
    expect(editionMark({ label: 'v0.2.0-9e8653a' })).toBe('v0.2.0 · 9e8653a');
  });

  it('never prints a branch name, free text or a bare number', () => {
    expect(editionMark({ label: 'alpha-1' })).toBe('');
    expect(editionMark({ label: 'feature/decade' })).toBe('');
    expect(editionMark({ label: 'build-20261212' })).toBe('');
    expect(editionMark({ commit: 'not a hash', version: 'next' })).toBe('');
  });
});
