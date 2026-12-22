import { randomInt } from 'node:crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateReferenceCode() {
  const characters = Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]);
  return `CV-${characters.slice(0, 4).join('')}-${characters.slice(4).join('')}`;
}

export function isValidReferenceCode(value) {
  return typeof value === 'string'
    && /^CV-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/i.test(value);
}
