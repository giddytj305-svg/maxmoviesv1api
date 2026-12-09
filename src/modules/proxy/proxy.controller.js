import net from 'node:net';
import axios from 'axios';
import env from '../../config/env.js';
import { AppError, requireStringParam } from '../../utils/response.js';

const BLOCKED_HOSTNAMES = new Set(['localhost', '0.0.0.0', '::1', 'metadata.google.internal']);

/**
 * Checks whether an IPv4/IPv6 address belongs to a private, loopback, or link-local range.
 * @param {string} host
 * @returns {boolean}
 */
function isPrivateOrLocalHost(host) {
  const normalized = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (BLOCKED_HOSTNAMES.has(normalized) || normalized.endsWith('.local')) {
    return true;
  }

  const ipVersion = net.isIP(normalized);
  if (ipVersion === 4) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  } else if (ipVersion === 6) {
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd')
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Normalizes and validates an upstream media/subtitle URL.
 * @param {string} rawUrl
 * @returns {string}
 */
function parseTargetUrl(rawUrl) {
  let candidate = rawUrl;
  if (!/^https?:\/\//i.test(candidate)) {
    try {
      candidate = decodeURIComponent(rawUrl);
    } catch {
      throw new AppError('Invalid URL encoding for parameter: url', 400);
    }
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new AppError('Invalid URL provided for parameter: url', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Proxy URL must use http or https protocol', 400);
  }

  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new AppError('Proxy target host is not permitted', 400);
  }

  return parsed.toString();
}

const EXTENSION_MIME_TYPES = {
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.mpd': 'application/dash+xml',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
};

/**
 * Resolves an accurate Content-Type for media and subtitle responses.
 * Uses the upstream Content-Type unless missing or generic octet-stream for a known extension.
 * @param {string|undefined} upstreamType
 * @param {string} targetUrl
 * @returns {string}
 */
function resolveContentType(upstreamType, targetUrl) {
  const normalized = typeof upstreamType === 'string' ? upstreamType.trim() : '';
  const isGeneric =
    !normalized ||
    normalized.toLowerCase().startsWith('application/octet-stream') ||
    normalized.toLowerCase().startsWith('binary/octet-stream');

  if (!isGeneric) {
    return normalized;
  }

  try {
    const { pathname } = new URL(targetUrl);
    const lowerPath = pathname.toLowerCase();
    for (const [ext, mime] of Object.entries(EXTENSION_MIME_TYPES)) {
      if (lowerPath.endsWith(ext)) {
        return mime;
      }
    }
  } catch {
    // Fall through to upstream or default
  }

  return normalized || 'video/mp4';
}

/**
 * Streams remote media or subtitle content directly to the client with CORS and Range support.
 */
export async function proxyMedia(req, res, next) {
  const rawUrl = requireStringParam(req.query.url, 'url');
  const targetUrl = parseTargetUrl(rawUrl);

  try {
    const requestHeaders = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Encoding': 'identity',
      Referer: `${env.movieboxLegacyUrl}/`,
      Origin: env.movieboxLegacyUrl,
    };

    if (req.headers.range) {
      requestHeaders.Range = req.headers.range;
    }

    const upstreamResponse = await axios({
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      url: targetUrl,
      responseType: 'stream',
      decompress: false,
      timeout: 15000,
      maxRedirects: 5,
      validateStatus: (status) => status >= 200 && status < 400,
      headers: requestHeaders,
    });

    const contentType = resolveContentType(upstreamResponse.headers['content-type'], targetUrl);
    const isTextOrManifest =
      /mpegurl|dash\+xml|^text\//i.test(contentType) && upstreamResponse.status !== 206;

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type, Accept, Origin');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Type', contentType);

    const passthroughHeaders = [
      ...(isTextOrManifest ? [] : ['content-length']),
      'content-range',
      'accept-ranges',
      'cache-control',
      'etag',
      'last-modified',
    ];
    for (const headerName of passthroughHeaders) {
      const value = upstreamResponse.headers[headerName];
      if (value !== undefined) {
        res.setHeader(headerName, value);
      }
    }

    const statusCode = upstreamResponse.status;
    if (statusCode === 206 && !upstreamResponse.headers['accept-ranges']) {
      res.setHeader('Accept-Ranges', 'bytes');
    }
    res.status(statusCode);

    if (req.method === 'HEAD') {
      upstreamResponse.data.destroy();
      return res.end();
    }

    const cleanupUpstream = () => {
      if (upstreamResponse.data && !upstreamResponse.data.destroyed) {
        upstreamResponse.data.destroy();
      }
    };

    res.on('close', cleanupUpstream);

    upstreamResponse.data.on('error', (streamErr) => {
      console.error('[Proxy Stream Error]', streamErr.message);
      if (!res.headersSent) {
        next(new AppError('Failed while streaming media from upstream', 502));
      } else if (!res.writableEnded) {
        res.end();
      }
    });

    upstreamResponse.data.pipe(res);
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }

    const upstreamStatus = err?.response?.status;
    console.error('[Proxy Error]', upstreamStatus || err?.code || '', err?.message || err);

    if (err?.code === 'ECONNABORTED' || err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      return next(new AppError('Media proxy upstream request timed out', 504));
    }

    if (upstreamStatus === 416) {
      return next(new AppError('Requested byte range is not satisfiable', 416));
    }

    if (upstreamStatus === 404) {
      return next(new AppError('Upstream media resource not found', 404));
    }

    return next(new AppError('Failed to proxy media', 502));
  }
}

