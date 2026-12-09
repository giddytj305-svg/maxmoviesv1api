import * as movieboxService from '../../services/moviebox.service.js';
import {
  AppError,
  parseIntParam,
  requireStringParam,
  sendSuccess,
} from '../../utils/response.js';

/**
 * Parses an optional integer query param; returns undefined if omitted.
 */
function parseOptionalIntParam(value, name, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  return parseIntParam(value, min, name, min, max);
}

export async function getHome(_req, res) {
  const data = await movieboxService.getHome();
  return sendSuccess(res, data);
}

export async function getTrending(req, res) {
  const page = parseIntParam(req.query.page, 1, 'page', 1);
  const perPage = parseIntParam(req.query.perPage, 20, 'perPage', 1, 100);
  const data = await movieboxService.getTrending({ page, perPage });
  return sendSuccess(res, data);
}

export async function searchMovies(req, res) {
  const rawQuery = req.query.query ?? req.query.keyword;
  const keyword = requireStringParam(rawQuery, req.query.keyword !== undefined ? 'keyword' : 'query');
  const page = parseIntParam(req.query.page, 1, 'page', 1);
  const perPage = parseIntParam(req.query.perPage, 20, 'perPage', 1, 100);

  const data = await movieboxService.searchCatalog({ keyword, page, perPage });
  return sendSuccess(res, data);
}

export async function getMovieDetails(req, res) {
  const id = requireStringParam(req.params.id ?? req.query.id, 'id');
  const data = await movieboxService.getDetail(id);
  return sendSuccess(res, data);
}

function toProxyUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return rawUrl;
  return `/api/proxy?url=${encodeURIComponent(rawUrl)}`;
}

function rewritePlaybackUrls(data) {
  return {
    ...data,
    streams: Array.isArray(data.streams)
      ? data.streams.map((stream) => ({
          ...stream,
          url: toProxyUrl(stream.url),
        }))
      : [],
    subtitles: Array.isArray(data.subtitles)
      ? data.subtitles.map((sub) => ({
          ...sub,
          url: toProxyUrl(sub.url),
        }))
      : [],
  };
}

export async function getSources(req, res) {
  const id = requireStringParam(req.query.id ?? req.query.subjectId, 'id');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : undefined;
  const season = parseOptionalIntParam(req.query.season, 'season', 0);
  const episode = parseOptionalIntParam(req.query.episode, 'episode', 0);

  if ((season !== undefined && episode === undefined) || (episode !== undefined && season === undefined)) {
    throw new AppError('Both season and episode must be provided together.', 400);
  }

  const data = await movieboxService.resolveSources({ id, detailPath, season, episode });
  return sendSuccess(res, rewritePlaybackUrls(data));
}

export async function getEpisodeSources(req, res) {
  const id = requireStringParam(req.query.id ?? req.query.subjectId, 'id');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : undefined;
  if (req.query.season === undefined || req.query.season === '') {
    throw new AppError('Missing or empty required parameter: season', 400);
  }
  if (req.query.episode === undefined || req.query.episode === '') {
    throw new AppError('Missing or empty required parameter: episode', 400);
  }

  const season = parseIntParam(req.query.season, 1, 'season', 1);
  const episode = parseIntParam(req.query.episode, 1, 'episode', 1);

  const data = await movieboxService.resolveEpisode({ id, detailPath, season, episode });
  return sendSuccess(res, rewritePlaybackUrls(data));
}

export async function getDownloads(req, res) {
  const id = requireStringParam(req.query.id ?? req.query.subjectId, 'id');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : undefined;
  const season = parseOptionalIntParam(req.query.season, 'season', 0);
  const episode = parseOptionalIntParam(req.query.episode, 'episode', 0);

  if ((season !== undefined && episode === undefined) || (episode !== undefined && season === undefined)) {
    throw new AppError('Both season and episode must be provided together.', 400);
  }

  const data = await movieboxService.resolveDownloads({ id, detailPath, season, episode });
  return sendSuccess(res, data);
}

export async function getSubtitles(req, res) {
  const id = requireStringParam(req.query.id ?? req.query.subjectId, 'id');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : undefined;
  const season = parseOptionalIntParam(req.query.season, 'season', 0);
  const episode = parseOptionalIntParam(req.query.episode, 'episode', 0);

  if ((season !== undefined && episode === undefined) || (episode !== undefined && season === undefined)) {
    throw new AppError('Both season and episode must be provided together.', 400);
  }

  const data = await movieboxService.resolveSubtitles({ id, detailPath, season, episode });
  return sendSuccess(res, {
    ...data,
    subtitles: Array.isArray(data.subtitles)
      ? data.subtitles.map((sub) => ({
          ...sub,
          url: toProxyUrl(sub.url),
        }))
      : [],
  });
}

export async function getLegacyPlay(req, res) {
  const subjectId = requireStringParam(req.query.subjectId ?? req.query.id, 'subjectId');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : '';
  const season = parseIntParam(req.query.season, 0, 'season', 0);
  const episode = parseIntParam(req.query.episode, 0, 'episode', 0);

  if (detailPath) {
    const data = await movieboxService.getPlayback({ subjectId, detailPath, season, episode });
    return sendSuccess(res, data);
  }

  const data = await movieboxService.resolveSources({
    id: subjectId,
    season: season > 0 ? season : undefined,
    episode: episode > 0 ? episode : undefined,
  });
  return sendSuccess(res, data);
}
