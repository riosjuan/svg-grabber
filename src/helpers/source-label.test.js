import { describe, expect, it } from 'vitest';
import { getSourceLabelFromUrl } from './source-label';

describe('getSourceLabelFromUrl', () => {
  it('returns the host without www', () => {
    expect(getSourceLabelFromUrl('https://www.example.com/a/b')).toBe('example.com');
  });

  it('returns the fallback for a missing URL', () => {
    expect(getSourceLabelFromUrl('', 'fallback')).toBe('fallback');
  });
});
