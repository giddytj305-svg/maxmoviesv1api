import { callCinemaxProcedure } from '../providers/cinemax/client.js';
import * as legacyMovieBox from '../providers/moviebox/service.js';
import { metadataCache } from '../utils/cache.js';
import { AppError } from '../utils/response.js';

const HOME_TTL_MS = 5 * 60 * 1000;
const TRENDING_TTL_MS = 5 * 60 * 1000;
const SEARCH_TTL_MS = 3 * 60 * 1000;
const DETAIL_TTL_MS = 10 * 60 * 1000;

const DIRECT_DOWNLOAD_FORMATS = new Set(['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v']);
const MANIFEST_FORMATS = new Set(['hls', 'dash', 'm3u8', 'mpd']);

const inFlightPlayback = new Map();

/**
 * Checks whether an AppError represents an upstream outage suitable for fallback.
 * @param {*} err
 * @returns {boolean}
 */
function isUpstreamOutage(err) {
  return err instanceof AppError && (err.statusCode === 502 || err.statusCode === 504);
}

/**
 * Determines whether a stream returned by MovieBox playback is permitted for direct download.
 * @param {Record<string, *>} stream
 * @param {Record<string, *>} detail
 * @returns {boolean}
 */
export function isDownloadPermitted(stream, detail) {
  if (!stream || typeof stream.url !== 'string' || !stream.url.trim()) {
    return false;
  }

  if (detail?.hasResource === false) {
    return false;
  }

  if (
    stream.drm === true ||
    stream.vipLocked === true ||
    stream.limited === true ||
    stream.downloadable === false ||
    stream.allowDownload === false
  ) {
    return false;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(stream.url);
  } catch {
    return false;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return false;
  }

  const pathname = parsedUrl.pathname.toLowerCase();
  if (pathname.endsWith('.m3u8') || pathname.endsWith('.mpd')) {
    return false;
  }

  const format = typeof stream.format === 'string' ? stream.format.trim().toLowerCase() : '';
  if (format && MANIFEST_FORMATS.has(format)) {
    return false;
  }

  if (format) {
    return DIRECT_DOWNLOAD_FORMATS.has(format);
  }

  return /\.(mp4|mkv|webm|mov|avi|m4v)$/i.test(pathname);
}

/**
 * Formats a stream object into a permitted download entry.
 * @param {Record<string, *>} stream
 */
function formatDownloadOption(stream) {
  const resolutionLabel =
    stream.label ||
    (typeof stream.resolution === 'number' ? `${stream.resolution}p` : String(stream.resolution || ''));

  return {
    ...(stream.id ? { id: stream.id } : {}),
    quality: resolutionLabel || 'unknown',
    format: typeof stream.format === 'string' ? stream.format.toLowerCase() : 'mp4',
    resolution: resolutionLabel || 'unknown',
    url: stream.url,
    size: typeof stream.size === 'number' ? stream.size : null,
  };
}

/**
 * Fetches homepage feed from Cinemax (`moviebox.home`) with short metadata caching.
 * Falls back to legacy MovieBox BFF only if Cinemax has a 502/504 outage.
 */
export async function getHome() {
  const cacheKey = 'moviebox:home';
  const cached = metadataCache.get(cacheKey);
  if (cached) return cached;

  try {
    const data = await callCinemaxProcedure('moviebox.home');
    metadataCache.set(cacheKey, data, HOME_TTL_MS);
    return data;
  } catch (err) {
    if (!isUpstreamOutage(err)) throw err;
    console.warn('[MovieBoxService] Cinemax moviebox.home failed, attempting legacy fallback');
    return legacyMovieBox.getHomeFeed();
  }
}

/**
 * Fetches trending titles from Cinemax (`moviebox.trending`) with pagination.
 * @param {{ page?: number, perPage?: number }} params
 */
export async function getTrending({ page = 1, perPage = 20 }) {
  const cacheKey = `moviebox:trending:${page}:${perPage}`;
  const cached = metadataCache.get(cacheKey);
  if (cached) return cached;

  const data = await callCinemaxProcedure('moviebox.trending', { page, perPage });
  metadataCache.set(cacheKey, data, TRENDING_TTL_MS);
  return data;
}

/**
 * Searches movies and series on Cinemax (`moviebox.search`).
 * @param {{ keyword: string, page?: number, perPage?: number }} params
 */
export async function searchCatalog({ keyword, page = 1, perPage = 20 }) {
  const cacheKey = `moviebox:search:${keyword.toLowerCase()}:${page}:${perPage}`;
  const cached = metadataCache.get(cacheKey);
  if (cached) return cached;

  try {
    const data = await callCinemaxProcedure('moviebox.search', { keyword, page, perPage });
    metadataCache.set(cacheKey, data, SEARCH_TTL_MS);
    return data;
  } catch (err) {
    if (!isUpstreamOutage(err)) throw err;
    console.warn('[MovieBoxService] Cinemax moviebox.search failed, attempting legacy fallback');
    return legacyMovieBox.searchSubjects({ keyword, page, perPage });
  }
}

/**
 * Fetches full movie or series details from Cinemax (`moviebox.detail`).
 * @param {string} subjectId
 */
export async function getDetail(subjectId) {
  const cacheKey = `moviebox:detail:${subjectId}`;
  const cached = metadataCache.get(cacheKey);
  if (cached) return cached;

  try {
    const data = await callCinemaxProcedure('moviebox.detail', { subjectId });
    if (!data || typeof data !== 'object' || (!data.id && !data.subjectId && !data.title)) {
      throw new AppError('Title not found.', 404);
    }
    metadataCache.set(cacheKey, data, DETAIL_TTL_MS);
    return data;
  } catch (err) {
    if (!isUpstreamOutage(err)) throw err;
    console.warn(`[MovieBoxService] Cinemax moviebox.detail(${subjectId}) failed, attempting legacy fallback`);
    return legacyMovieBox.getSubjectDetails({ subjectId });
  }
}

/**
 * Fetches fresh playback streams and subtitles from Cinemax (`moviebox.playback`).
 * Deduplicates simultaneous identical in-flight calls without persisting signed URLs.
 * @param {{ subjectId: string, detailPath: string, season: number, episode: number }} params
 */
export async function getPlayback({ subjectId, detailPath, season, episode }) {
  const inflightKey = `${subjectId}:${detailPath}:${season}:${episode}`;
  if (inFlightPlayback.has(inflightKey)) {
    return inFlightPlayback.get(inflightKey);
  }

  const promise = callCinemaxProcedure('moviebox.playback', {
    subjectId,
    detailPath,
    season,
    episode,
  })
    .then((data) => ({
      streams: Array.isArray(data?.streams) ? data.streams : [],
      subtitles: Array.isArray(data?.subtitles) ? data.subtitles : [],
    }))
    .finally(() => {
      inFlightPlayback.delete(inflightKey);
    });

  inFlightPlayback.set(inflightKey, promise);
  return promise;
}

/**
 * Validates season/episode against title type and detail.seasons metadata, then fetches playback.
 * Uses cached detail or optional caller-supplied detailPath fast-path to avoid extra latency.
 * @param {{ id: string, detailPath?: string, season?: number, episode?: number, requireSeries?: boolean }} params
 */
async function resolvePlaybackContext({ id, detailPath: suppliedDetailPath, season, episode, requireSeries = false }) {
  const cachedDetail = metadataCache.get(`moviebox:detail:${id}`);

  if (!cachedDetail && suppliedDetailPath) {
    const isSeries = requireSeries || (season !== undefined && season > 0);
    const targetSeason = isSeries ? season : 0;
    const targetEpisode = isSeries ? episode : 0;

    if (isSeries && (targetSeason === undefined || targetEpisode === undefined || targetSeason < 1 || targetEpisode < 1)) {
      throw new AppError(
        'Series requests require valid positive integer season and episode parameters.',
        400
      );
    }

    const playback = await getPlayback({
      subjectId: id,
      detailPath: suppliedDetailPath,
      season: targetSeason,
      episode: targetEpisode,
    });

    return {
      id,
      title: '',
      detailPath: suppliedDetailPath,
      isSeries,
      season: targetSeason,
      episode: targetEpisode,
      detail: { id, detailPath: suppliedDetailPath, isSeries, hasResource: true },
      playback,
    };
  }

  const detail = cachedDetail || (await getDetail(id));
  const subjectId = detail.id || detail.subjectId || id;
  const detailPath = suppliedDetailPath || detail.detailPath;

  if (!detailPath || typeof detailPath !== 'string') {
    throw new AppError('Upstream detail metadata did not provide a valid detailPath.', 502);
  }

  const isSeries = Boolean(detail.isSeries);

  if (requireSeries && !isSeries) {
    throw new AppError('Requested ID belongs to a movie, not a series. Use /api/sources instead.', 400);
  }

  let targetSeason = 0;
  let targetEpisode = 0;

  if (isSeries) {
    if (season === undefined || episode === undefined) {
      throw new AppError(
        'Series requests require valid positive integer season and episode parameters.',
        400
      );
    }

    targetSeason = season;
    targetEpisode = episode;

    const seasons = Array.isArray(detail.seasons) ? detail.seasons : [];
    if (seasons.length > 0) {
      const seasonMeta = seasons.find((s) => Number(s.season) === targetSeason);
      if (!seasonMeta) {
        throw new AppError(`Season ${targetSeason} is not available for "${detail.title || subjectId}".`, 404);
      }
      if (typeof seasonMeta.maxEpisode === 'number' && seasonMeta.maxEpisode > 0 && targetEpisode > seasonMeta.maxEpisode) {
        throw new AppError(
          `Episode ${targetEpisode} is not available in season ${targetSeason} (max episode: ${seasonMeta.maxEpisode}).`,
          404
        );
      }
    }
  } else if ((season !== undefined && season > 0) || (episode !== undefined && episode > 0)) {
    throw new AppError('Season and episode parameters are only applicable to TV series.', 400);
  }

  const playback = await getPlayback({
    subjectId,
    detailPath,
    season: targetSeason,
    episode: targetEpisode,
  });

  return {
    id: subjectId,
    title: detail.title || '',
    detailPath,
    isSeries,
    season: targetSeason,
    episode: targetEpisode,
    detail,
    playback,
  };
}

/**
 * Resolves playable streams and subtitles for a movie (or series if season & episode supplied).
 */
export async function resolveSources({ id, detailPath, season, episode }) {
  const ctx = await resolvePlaybackContext({ id, detailPath, season, episode, requireSeries: false });

  if (ctx.playback.streams.length === 0) {
    throw new AppError('No playable streams are available for this title.', 404);
  }

  return {
    id: ctx.id,
    title: ctx.title,
    detailPath: ctx.detailPath,
    isSeries: ctx.isSeries,
    season: ctx.season,
    episode: ctx.episode,
    streams: ctx.playback.streams.map((stream) => ({
      ...stream,
      downloadable: isDownloadPermitted(stream, ctx.detail),
    })),
    subtitles: ctx.playback.subtitles,
  };
}

/**
 * Resolves playable streams and subtitles for a specific series episode.
 */
export async function resolveEpisode({ id, detailPath, season, episode }) {
  const ctx = await resolvePlaybackContext({ id, detailPath, season, episode, requireSeries: true });

  if (ctx.playback.streams.length === 0) {
    throw new AppError(
      `No playable streams are available for season ${ctx.season} episode ${ctx.episode}.`,
      404
    );
  }

  return {
    id: ctx.id,
    title: ctx.title,
    detailPath: ctx.detailPath,
    isSeries: true,
    season: ctx.season,
    episode: ctx.episode,
    streams: ctx.playback.streams.map((stream) => ({
      ...stream,
      downloadable: isDownloadPermitted(stream, ctx.detail),
    })),
    subtitles: ctx.playback.subtitles,
  };
}

/**
 * Resolves permitted download options dynamically from verified playback streams.
 */
export async function resolveDownloads({ id, detailPath, season, episode }) {
  const ctx = await resolvePlaybackContext({ id, detailPath, season, episode, requireSeries: false });

  if (ctx.playback.streams.length === 0) {
    throw new AppError('No media streams are available for this title.', 404);
  }

  const downloads = ctx.playback.streams
    .filter((stream) => isDownloadPermitted(stream, ctx.detail))
    .map(formatDownloadOption);

  return {
    id: ctx.id,
    title: ctx.title,
    isSeries: ctx.isSeries,
    season: ctx.season,
    episode: ctx.episode,
    downloadPermitted: downloads.length > 0,
    ...(downloads.length === 0
      ? { message: 'No authorized direct download options are available for this title.' }
      : {}),
    downloads,
    subtitles: ctx.playback.subtitles,
  };
}

/**
 * Resolves subtitle tracks for a movie or series episode.
 */
export async function resolveSubtitles({ id, detailPath, season, episode }) {
  const ctx = await resolvePlaybackContext({ id, detailPath, season, episode, requireSeries: false });

  return {
    id: ctx.id,
    title: ctx.title,
    isSeries: ctx.isSeries,
    season: ctx.season,
    episode: ctx.episode,
    count: ctx.playback.subtitles.length,
    subtitles: ctx.playback.subtitles,
  };
}

