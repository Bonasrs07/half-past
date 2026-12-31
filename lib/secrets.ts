const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';

/** A code like K7QM-2FXA-9TRB. Whoever has it can cancel the booking, so it must be hard to guess. */
export function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const letters = Array.from(bytes, (byte) => LETTERS[byte % LETTERS.length]).join('');
  return letters.match(/.{4}/g)!.join('-');
}

/** Codes and keys are stored only as fingerprints, so a leaked table opens nothing. */
export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
