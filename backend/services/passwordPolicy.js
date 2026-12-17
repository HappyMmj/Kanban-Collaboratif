const MIN_PASSWORD_LENGTH = 15;
const MAX_BCRYPT_BYTES = 72;

const COMMON_PASSWORDS = new Set([
  '123456789012345',
  '1234567890123456',
  '012345678901234',
  'qwertyuiopasdfg',
  'qwerty123456789',
  'password1234567',
  'passwordpassword',
  'letmeinletmein1',
  'welcome12345678',
  'kanbansync123456',
]);

export function validateNewPassword(password, { username, email }) {
  if (typeof password !== 'string') return 'Le mot de passe est obligatoire.';
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    return `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_BYTES) {
    return 'Avec bcrypt, le mot de passe ne peut pas dépasser 72 octets.';
  }

  const normalized = password.normalize('NFKC').toLowerCase();
  const emailName = typeof email === 'string' ? email.trim().toLowerCase().split('@')[0] : '';
  const normalizedUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const isRepeatedCharacter = /^(.)(?:\1)+$/u.test(normalized);
  const matchesAccountName = normalized === emailName || normalized === normalizedUsername;

  if (COMMON_PASSWORDS.has(normalized) || isRepeatedCharacter || matchesAccountName) {
    return 'Choisissez un mot de passe moins courant et différent de vos informations de compte.';
  }

  return null;
}
