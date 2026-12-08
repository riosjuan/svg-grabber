import { describe, expect, it } from 'vitest';
import { sanitizeFilename } from './filename';

describe('sanitizeFilename', () => {
  it('replaces reserved characters and whitespace with dashes', () => {
    expect(sanitizeFilename('a/b:c *d?')).toBe('a-b-c-d');
  });

  it('trims leading and trailing dashes and dots', () => {
    expect(sanitizeFilename('..-name-.')).toBe('name');
  });

  it('caps the length at 80 characters', () => {
    expect(sanitizeFilename('x'.repeat(100))).toHaveLength(80);
  });

  it('returns the fallback for empty or unusable input', () => {
    expect(sanitizeFilename('')).toBe('svg');
    expect(sanitizeFilename('///', 'fallback')).toBe('fallback');
  });
});
