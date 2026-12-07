import { callCinemaxProcedure } from '../../providers/cinemax/client.js';
import { sendSuccess } from '../../utils/response.js';

export async function getNewsList(_req, res) {
  const data = await callCinemaxProcedure('news.list');
  return sendSuccess(res, data);
}

