import {
  getHomeFeed,
  getSubjectDetails,
  getSubjectPlay,
  searchSubjects,
} from '../../providers/moviebox/service.js';
import {
  parseIntParam,
  requireStringParam,
  sendSuccess,
} from '../../utils/response.js';

export async function searchMovies(req, res) {
  const keyword = requireStringParam(req.query.keyword, 'keyword');
  const page = parseIntParam(req.query.page, 1, 'page', 1);
  const perPage = parseIntParam(req.query.perPage, 20, 'perPage', 1, 100);
  const subjectType = parseIntParam(req.query.subjectType, 0, 'subjectType', 0);

  const data = await searchSubjects({ keyword, page, perPage, subjectType });
  return sendSuccess(res, data);
}

export async function getMovieDetails(req, res) {
  const subjectId = requireStringParam(req.params.id, 'id');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : undefined;

  const data = await getSubjectDetails({ subjectId, detailPath });
  return sendSuccess(res, data);
}

export async function getMoviePlay(req, res) {
  const subjectId = requireStringParam(req.query.subjectId, 'subjectId');
  const detailPath = typeof req.query.detailPath === 'string' ? req.query.detailPath.trim() : undefined;
  const season = parseIntParam(req.query.season, 0, 'season', 0);
  const episode = parseIntParam(req.query.episode, 0, 'episode', 0);

  const data = await getSubjectPlay({ subjectId, detailPath, season, episode });
  return sendSuccess(res, data);
}

export async function getMovieHome(_req, res) {
  const data = await getHomeFeed();
  return sendSuccess(res, data);
}

