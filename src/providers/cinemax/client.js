import axios from 'axios';
import env from '../../config/env.js';
import { AppError } from '../../utils/response.js';

/**
 * Calls a Cinemax tRPC query procedure via HTTP GET and unwraps `result.data.json`.
 * @param {string} procedure - tRPC procedure name (e.g., "liveTv.channels").
 * @param {Record<string, *>} [input] - Optional input payload to JSON-stringify and URL-encode.
 * @returns {Promise<*>}
 */
export async function callCinemaxProcedure(procedure, input) {
  if (!procedure || typeof procedure !== 'string') {
    throw new AppError('Invalid Cinemax procedure name', 500);
  }

  const encodedProcedure = encodeURIComponent(procedure);
  let url = `${env.cinemaxUrl}/api/trpc/${encodedProcedure}`;

  if (input !== undefined && input !== null) {
    const payload =
      typeof input === 'object' && 'json' in input ? input : { json: input };
    const serialized = encodeURIComponent(JSON.stringify(payload));
    url += `?input=${serialized}`;
  }

  try {
    const response = await axios.get(url, {
      timeout: env.upstreamTimeoutMs,
      signal: AbortSignal.timeout(env.upstreamTimeoutMs),
      headers: {
        Accept: 'application/json',
      },
    });

    const trpcPayload = response.data;
    if (trpcPayload?.error) {
      throw new AppError('Cinemax upstream returned a procedure error', 502);
    }

    if (trpcPayload?.result?.data && 'json' in trpcPayload.result.data) {
      return trpcPayload.result.data.json;
    }

    if (trpcPayload?.result && 'data' in trpcPayload.result) {
      return trpcPayload.result.data;
    }

    throw new AppError('Unexpected response structure from Cinemax upstream', 502);
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }

    if (err?.code === 'ECONNABORTED' || err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      throw new AppError('Cinemax upstream request timed out', 504);
    }

    throw new AppError('Failed to fetch data from Cinemax upstream service', 502);
  }
}

