import { callCinemaxProcedure } from '../../providers/cinemax/client.js';
import {
  parseIntParam,
  requireStringParam,
  sendSuccess,
} from '../../utils/response.js';

export async function searchMusic(req, res) {
  const keyword = requireStringParam(req.query.keyword, 'keyword');
  const page = parseIntParam(req.query.page, 1, 'page', 1);

  const data = await callCinemaxProcedure('music.search', { keyword, page });
  return sendSuccess(res, data);
}

