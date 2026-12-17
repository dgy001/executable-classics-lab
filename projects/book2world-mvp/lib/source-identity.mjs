import { Converter } from 'opencc-js/t2cn';

const toSimplified = Converter({ from: 't', to: 'cn' });

// Only normalize catalogue matching; retain original spelling in the evidence.
export function normalizeSourceIdentity(value) {
  return toSimplified(String(value || '').normalize('NFKC'))
    .replace(/[《》〈〉\s·：:，,。]/g, '').toLowerCase();
}
