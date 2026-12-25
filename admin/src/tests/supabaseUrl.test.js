import { describe, expect, it } from 'vitest';
import { normalizeSupabaseUrl } from '../lib/supabaseClient';

describe('normalizeSupabaseUrl regression guard (PGRST125)', () => {
  it('strips /rest/v1/ and /auth/v1/ suffixes to bare origin', () => {
    expect(normalizeSupabaseUrl('https://crnlpxdteybsqguhjrxt.supabase.co/rest/v1/')).toBe(
      'https://crnlpxdteybsqguhjrxt.supabase.co'
    );
    expect(normalizeSupabaseUrl('https://crnlpxdteybsqguhjrxt.supabase.co/auth/v1/')).toBe(
      'https://crnlpxdteybsqguhjrxt.supabase.co'
    );
    expect(normalizeSupabaseUrl('  https://crnlpxdteybsqguhjrxt.supabase.co/  ')).toBe(
      'https://crnlpxdteybsqguhjrxt.supabase.co'
    );
    expect(normalizeSupabaseUrl('')).toBe('');
  });
});
