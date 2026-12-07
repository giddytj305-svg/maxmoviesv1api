import axios from 'axios';
import env from '../../config/env.js';
import { AppError } from '../../utils/response.js';

const SESSION_TTL_MS = 15 * 60 * 1000;
const AUTH_ENDPOINT = '/wefeed-h5api-bff/subject/search-suggest';

let cachedSession = null;
let pendingAuthPromise = null;

/**
 * Extracts the `token` cookie value from a Set-Cookie header array or string.
 * @param {string|string[]|undefined} setCookieHeader
 * @returns {string|null}
 */
function extractTokenCookie(setCookieHeader) {
  if (!setCookieHeader) return null;

  const cookies = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const cookieStr of cookies) {
    if (typeof cookieStr !== 'string') continue;
    const match = cookieStr.match(/(?:^|;\s*)token=([^;]+)/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * Performs an authentication handshake against MovieBox BFF and captures session headers.
 * @returns {Promise<{ Authorization: string, 'x-user': string, Cookie: string }>}
 */
async function authenticateMovieBox() {
  try {
    const response = await axios.post(
      `${env.movieboxBffUrl}${AUTH_ENDPOINT}`,
      {
        keyword: 'test',
        page: 1,
        perPage: 20,
        subjectType: 0,
      },
      {
        timeout: env.upstreamTimeoutMs,
        signal: AbortSignal.timeout(env.upstreamTimeoutMs),
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: env.movieboxLegacyUrl,
          Referer: `${env.movieboxLegacyUrl}/`,
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      }
    );

    const rawXUser = response.headers['x-user'];
    if (!rawXUser || typeof rawXUser !== 'string') {
      throw new AppError('MovieBox authentication failed: missing session metadata', 502);
    }

    let parsedUser;
    try {
      parsedUser = JSON.parse(rawXUser);
    } catch {
      throw new AppError('MovieBox authentication failed: malformed session metadata', 502);
    }

    if (!parsedUser || typeof parsedUser.token !== 'string' || !parsedUser.token.trim()) {
      throw new AppError('MovieBox authentication failed: missing session token', 502);
    }

    const cookieToken = extractTokenCookie(response.headers['set-cookie']);
    if (!cookieToken) {
      throw new AppError('MovieBox authentication failed: missing session cookie', 502);
    }

    const authHeaders = {
      Authorization: `Bearer ${parsedUser.token}`,
      'x-user': rawXUser,
      Cookie: `token=${cookieToken}`,
    };

    cachedSession = {
      headers: authHeaders,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };

    return authHeaders;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err?.code === 'ECONNABORTED' || err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      throw new AppError('MovieBox authentication request timed out', 504);
    }
    throw new AppError('Unable to authenticate with MovieBox upstream service', 502);
  }
}

/**
 * Returns cached MovieBox BFF authentication headers or acquires a new session.
 * Concurrent calls share a single in-flight Promise lock.
 * @param {boolean} [forceRefresh=false]
 * @returns {Promise<{ Authorization: string, 'x-user': string, Cookie: string }>}
 */
export async function getMovieBoxAuthHeaders(forceRefresh = false) {
  if (!forceRefresh && cachedSession && Date.now() < cachedSession.expiresAt) {
    return cachedSession.headers;
  }

  if (forceRefresh) {
    cachedSession = null;
  }

  if (pendingAuthPromise) {
    return pendingAuthPromise;
  }

  pendingAuthPromise = authenticateMovieBox().finally(() => {
    pendingAuthPromise = null;
  });

  return pendingAuthPromise;
}

/**
 * Clears the cached MovieBox session.
 */
export function clearMovieBoxSession() {
  cachedSession = null;
}

