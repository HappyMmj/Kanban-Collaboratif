const placeholderSecrets = new Set([
  'votre_cle_secrete_jwt',
  'replace_with_a_long_random_secret',
  'secret',
  'changeme',
]);

export function getClientOrigin() {
  const configuredUrl = process.env.CLIENT_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173');
  if (!configuredUrl) throw new Error('CLIENT_URL doit être défini en production.');

  let parsed;
  try {
    parsed = new URL(configuredUrl);
  } catch {
    throw new Error('CLIENT_URL doit être une URL valide.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('CLIENT_URL doit utiliser HTTP ou HTTPS et ne contenir aucun identifiant.');
  }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('CLIENT_URL doit utiliser HTTPS en production.');
  }
  return parsed.origin;
}

export function assertSecurityConfig() {
  const secret = process.env.JWT_SECRET || '';
  if (Buffer.byteLength(secret, 'utf8') < 32 || placeholderSecrets.has(secret.toLowerCase())) {
    throw new Error('JWT_SECRET doit être une valeur privée et aléatoire d’au moins 32 octets. Génère-la avec `openssl rand -base64 48` puis configure backend/.env.');
  }
  const origin = getClientOrigin();
  return { clientOrigin: origin };
}
