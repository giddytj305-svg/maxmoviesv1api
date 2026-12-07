import axios from 'axios';
import env from '../../config/env.js';
import { AppError } from '../../utils/response.js';
import { clearMovieBoxSession, getMovieBoxAuthHeaders } from './auth.js';

const DEFAULT_BROWSER_HEADERS = {
  Accept: 'application/json',
  Origin: env.movieboxLegacyUrl,
  Referer: `${env.movieboxLegacyUrl}/`,
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

/**
 * Executes an authenticated request against the MovieBox BFF.
 * Automatically refreshes the session once if upstream rejects with 401/403.
 * @param {import('axios').AxiosRequestConfig} config
 * @param {boolean} [retried=false]
 * @returns {Promise<*>}
 */
async function bffRequest(config, retried = false) {
  const authHeaders = await getMovieBoxAuthHeaders(retried);

  try {
    const response = await axios({
      baseURL: env.movieboxBffUrl,
      timeout: env.upstreamTimeoutMs,
      signal: AbortSignal.timeout(env.upstreamTimeoutMs),
      ...config,
      headers: {
        ...DEFAULT_BROWSER_HEADERS,
        ...config.headers,
        ...authHeaders,
      },
    });

    const payload = response.data;
    if (payload && typeof payload === 'object' && 'code' in payload && payload.code !== 0 && payload.code !== 200) {
      throw new AppError(payload.message || 'MovieBox upstream returned an error', 502);
    }

    return payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload;
  } catch (err) {
    const status = err?.response?.status;
    if (!retried && (status === 401 || status === 403)) {
      clearMovieBoxSession();
      return bffRequest(config, true);
    }

    if (err instanceof AppError) {
      throw err;
    }

    if (err?.code === 'ECONNABORTED' || err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      throw new AppError('MovieBox upstream request timed out', 504);
    }

    throw new AppError('Failed to fetch data from MovieBox upstream service', 502);
  }
}

/**
 * Searches movies and TV series on MovieBox.
 * @param {{ keyword: string, page?: number, perPage?: number, subjectType?: number }} params
 * @returns {Promise<{ pager: *, items: Array }>}
 */
export async function searchSubjects({ keyword, page = 1, perPage = 20, subjectType = 0 }) {
  const data = await bffRequest({
    method: 'POST',
    url: '/wefeed-h5api-bff/subject/search',
    headers: { 'Content-Type': 'application/json' },
    data: {
      keyword,
      page,
      perPage,
      subjectType,
    },
  });

  return {
    pager: data?.pager ?? null,
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

/**
 * Fetches movie or series details from MovieBox.
 * @param {{ subjectId: string, detailPath?: string }} params
 * @returns {Promise<*>}
 */
export async function getSubjectDetails({ subjectId, detailPath }) {
  const params = { subjectId };
  if (detailPath) {
    params.detailPath = detailPath;
  }

  return bffRequest({
    method: 'GET',
    url: '/wefeed-h5api-bff/detail',
    params,
  });
}

/**
 * Fetches playback streams/sources from MovieBox.
 * @param {{ subjectId: string, detailPath?: string, season?: number, episode?: number }} params
 * @returns {Promise<*>}
 */
export async function getSubjectPlay({ subjectId, detailPath, season = 0, episode = 0 }) {
  const params = {
    subjectId,
    season,
    episode,
  };
  if (detailPath) {
    params.detailPath = detailPath;
  }

  return bffRequest({
    method: 'GET',
    url: '/wefeed-h5api-bff/subject/play',
    params,
  });
}

/**
 * Fetches MovieBox homepage feed.
 * @returns {Promise<*>}
 */
export async function getHomeFeed() {
  return bffRequest({
    method: 'GET',
    url: '/wefeed-h5api-bff/home',
    params: { host: 'moviebox.ph' },
  });
}

