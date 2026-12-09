import env from '../../config/env.js';
import { AppError } from '../../utils/response.js';

/**
 * Builds a properly URL-encoded Cinemax tRPC GET URL using URL and URLSearchParams.
 * @param {string} procedure
 * @param {Record<string, *>} [input]
 * @returns {URL}
 */
export function buildCinemaxUrl(procedure, input) {
  const base = `${env.cinemaxUrl}/api/trpc/`;
  const url = new URL(encodeURIComponent(procedure), base);

  if (input !== undefined && input !== null) {
    const payload =
      typeof input === 'object' && 'json' in input ? input : { json: input };
    url.searchParams.set('input', JSON.stringify(payload));
  }

  return url;
}

/**
 * Extracts a safe error message from a tRPC error payload and maps not-found cases to 404.
 * @param {*} trpcPayload
 * @param {number} httpStatus
 * @param {string} procedure
 * @returns {AppError}
 */
function mapTrpcError(trpcPayload, httpStatus, procedure) {
  const rawMessage =
    trpcPayload?.error?.json?.message ||
    trpcPayload?.error?.message ||
    `Cinemax procedure ${procedure} failed`;

  const normalized = String(rawMessage).trim();

  if (
    /not found/i.test(normalized) ||
    /no video is available/i.test(normalized) ||
    /unavailable/i.test(normalized)
  ) {
    return new AppError(normalized, 404);
  }

  if (httpStatus === 400 || trpcPayload?.error?.data?.httpStatus === 400) {
    return new AppError(normalized, 400);
  }

  return new AppError(`Upstream Cinemax error: ${normalized}`, 502);
}

/**
 * Calls a Cinemax tRPC query procedure via native fetch HTTP GET and unwraps `result.data.json`.
 * @param {string} procedure - tRPC procedure name (e.g., "moviebox.search").
 * @param {Record<string, *>} [input] - Optional input payload wrapped as `{ json: input }`.
 * @returns {Promise<*>}
 */
export async function callCinemaxProcedure(procedure, input) {
  if (!procedure || typeof procedure !== 'string') {
    throw new AppError('Invalid Cinemax procedure name', 500);
  }

  const url = buildCinemaxUrl(procedure, input);

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(env.upstreamTimeoutMs),
      headers: {
        Accept: 'application/json',
      },
    });
  } catch (err) {
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      console.error(`[Cinemax] Timeout calling ${procedure}`);
      throw new AppError('Cinemax upstream request timed out', 504);
    }

    console.error(`[Cinemax] Network failure calling ${procedure}:`, err?.message || err);
    throw new AppError('Failed to reach Cinemax upstream service', 502);
  }

  let rawText;
  try {
    rawText = await response.text();
  } catch (err) {
    console.error(`[Cinemax] Failed reading response body for ${procedure}:`, err?.message || err);
    throw new AppError('Failed to read response from Cinemax upstream service', 502);
  }

  let trpcPayload;
  try {
    trpcPayload = JSON.parse(rawText);
  } catch {
    console.error(
      `[Cinemax] Non-JSON response (${response.status}) calling ${procedure}: ${rawText.slice(0, 200)}`
    );
    throw new AppError('Invalid JSON response from Cinemax upstream service', 502);
  }

  if (trpcPayload?.error) {
    const mapped = mapTrpcError(trpcPayload, response.status, procedure);
    console.error(
      `[Cinemax] Procedure ${procedure} error (HTTP ${response.status} -> ${mapped.statusCode}): ${mapped.message}`
    );
    throw mapped;
  }

  if (!response.ok) {
    console.error(`[Cinemax] HTTP ${response.status} calling ${procedure}`);
    throw new AppError(`Cinemax upstream returned HTTP ${response.status}`, 502);
  }

  if (trpcPayload?.result?.data && 'json' in trpcPayload.result.data) {
    return trpcPayload.result.data.json;
  }

  if (trpcPayload?.result && 'data' in trpcPayload.result) {
    return trpcPayload.result.data;
  }

  console.error(`[Cinemax] Unexpected payload structure for ${procedure}`);
  throw new AppError('Unexpected response structure from Cinemax upstream', 502);
}
