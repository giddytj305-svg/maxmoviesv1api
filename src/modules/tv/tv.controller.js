import { callCinemaxProcedure } from '../../providers/cinemax/client.js';
import { sendSuccess } from '../../utils/response.js';

export async function getLiveTvChannels(_req, res) {
  const data = await callCinemaxProcedure('liveTv.channels');
  return sendSuccess(res, data);
}

