import 'dotenv/config';

/**
 * Validates and normalizes an HTTP/HTTPS URL environment variable.
 * @param {string} name - Environment variable name.
 * @param {string|undefined} value - Provided value.
 * @param {string} fallback - Default value if omitted.
 * @returns {string} Normalized base URL without trailing slash.
 */
function validateUrl(name, value, fallback) {
  const raw = (value || fallback || '').trim();
  if (!raw) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid URL for environment variable ${name}: "${raw}"`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Environment variable ${name} must use http or https protocol`);
  }

  return parsed.toString().replace(/\/+$/, '');
}

/**
 * Validates and parses the server port.
 * @param {string|undefined} value - Raw PORT environment variable.
 * @returns {number} Valid port number.
 */
function validatePort(value) {
  const raw = value ?? '3000';
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT environment variable: "${raw}"`);
  }
  return port;
}

const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: validatePort(process.env.PORT),
  movieboxLegacyUrl: validateUrl(
    'MOVIEBOX_LEGACY_URL',
    process.env.MOVIEBOX_LEGACY_URL,
    'https://h5.aoneroom.com'
  ),
  movieboxBffUrl: validateUrl(
    'MOVIEBOX_BFF_URL',
    process.env.MOVIEBOX_BFF_URL,
    'https://h5-api.aoneroom.com'
  ),
  cinemaxUrl: validateUrl(
    'CINEMAX_URL',
    process.env.CINEMAX_URL,
    'https://cinemax-tria-jmbmav4k.manus.space'
  ),
  upstreamTimeoutMs: 15000,
});

export default env;

