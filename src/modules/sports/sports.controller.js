import { callCinemaxProcedure } from '../../providers/cinemax/client.js';
import { requireStringParam, sendSuccess } from '../../utils/response.js';

export async function getSportsHome(_req, res) {
  const data = await callCinemaxProcedure('sports.home');
  return sendSuccess(res, data);
}

export async function getSportsChannels(req, res) {
  const link = requireStringParam(req.query.link, 'link');
  const data = await callCinemaxProcedure('sports.channels', { link });
  return sendSuccess(res, data);
}

