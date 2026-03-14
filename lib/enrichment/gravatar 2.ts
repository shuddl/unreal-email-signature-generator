import { createHash } from 'crypto';

export function md5Hash(input: string): string {
  return createHash('md5').update(input).digest('hex');
}

export function getGravatarUrl(email: string, size = 200): string {
  const normalized = email.trim().toLowerCase();
  const hash = md5Hash(normalized);
  return `https://gravatar.com/avatar/${hash}?s=${size}&d=404`;
}
