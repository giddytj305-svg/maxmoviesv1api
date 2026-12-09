# MaxMovies API

**Developer:** Max  
**Runtime:** Node.js v18+ (ES Modules)  
**Framework:** Express.js  
**Deployment:** Vercel Serverless Functions (`vercel.json` -> `/api/index.js`)  
**Primary Provider:** Cinemax (`https://cinemax-tria-jmbmav4k.manus.space`)

---

## Base URLs

- **Local Development:** `http://localhost:3000/api`
- **Production (Vercel):** `https://YOUR-PROJECT-NAME.vercel.app/api`
- **Backwards-Compatible v1 Prefix:** `/api/v1` (also active)

---

## Project Structure

```text
maxxmoviesapi/
├── api/
│   └── index.js                         # Vercel Serverless entry point & local dev listener
├── src/
│   ├── app.js                           # Express app setup, /api & /api/v1 route mounting
│   ├── config/
│   │   └── env.js                       # Environment variable validation & defaults
│   ├── middleware/
│   │   └── errorHandler.js              # 404 handler & sanitized global error catcher
│   ├── providers/
│   │   ├── cinemax/
│   │   │   └── client.js                # Native fetch tRPC GET client (URLSearchParams + SuperJSON)
│   │   └── moviebox/
│   │       ├── auth.js                  # Legacy BFF session/cookie manager (preserved fallback)
│   │       └── service.js               # Legacy BFF API calls (preserved fallback)
│   ├── services/
│   │   └── moviebox.service.js          # Cinemax-backed movie/series, playback, download & subtitle services
│   ├── modules/
│   │   ├── movies/                      # movie.routes.js, movie.controller.js
│   │   ├── tv/                          # tv.routes.js, tv.controller.js
│   │   ├── sports/                      # sports.routes.js, sports.controller.js
│   │   ├── music/                       # music.routes.js, music.controller.js
│   │   ├── novels/                      # novels.routes.js, novels.controller.js
│   │   ├── proxy/                       # proxy.routes.js, proxy.controller.js
│   │   └── news/                        # news.routes.js, news.controller.js
│   └── utils/
│       ├── cache.js                     # Bounded TTL in-memory cache for metadata only
│       └── response.js                  # Standard envelopes, AppError, methodNotAllowed, validators
├── .env.example
├── .gitignore
├── package.json
├── vercel.json
└── README.md
```

---

## Standard JSON Response Format

### Success Response

```json
{
  "code": 200,
  "success": true,
  "developer": "Max",
  "data": {}
}
```

### Error Response

```json
{
  "code": 400,
  "success": false,
  "developer": "Max",
  "message": "Missing or empty required parameter: query"
}
```

### HTTP Status Codes

| Code | Description |
| --- | --- |
| `200` | Request succeeded |
| `400` | Validation error (missing, empty, or invalid query/path parameter) |
| `404` | Resource or route not found (e.g., invalid title ID or unavailable season/episode) |
| `405` | Unsupported HTTP method (e.g., `POST` on a `GET`-only route) |
| `429` | Rate limit exceeded (`100` requests per `15` minutes per IP) |
| `500` | Unexpected internal error (sanitized, no stack traces) |
| `502` | Upstream provider failure or malformed upstream response |
| `504` | Upstream provider request timed out (`12000 ms`) |

---

## Environment Variables

Copy `.env.example` to `.env` for local development:

```env
PORT=3000
MOVIEBOX_LEGACY_URL=https://h5.aoneroom.com
MOVIEBOX_BFF_URL=https://h5-api.aoneroom.com
CINEMAX_URL=https://cinemax-tria-jmbmav4k.manus.space
```

All variables have validated defaults in `src/config/env.js` for zero-config Vercel deployment.

---

## API Endpoints

### 1. System Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | API metadata & endpoint map |
| `GET` | `/api` | API metadata & endpoint map |
| `GET` | `/api/v1` | API metadata & endpoint map |
| `GET` | `/api/health` | Health check (`{ status: "healthy" }`) |
| `GET` | `/api/v1/health` | Health check (`{ status: "healthy" }`) |

```bash
curl "http://localhost:3000/api/health"
```

---

### 2. Movies & Series

#### Homepage (`GET /api/home`)
Fetches hero banners and curated homepage sections (`moviebox.home`).

```bash
curl "http://localhost:3000/api/home"
```

```json
{
  "code": 200,
  "success": true,
  "developer": "Max",
  "data": {
    "hero": [
      {
        "id": "6345447110997328152",
        "title": "Maxton Hall: The World Between Us S3",
        "cover": "https://pbcdnw.aoneroom.com/image/...",
        "year": "2024",
        "rating": "7.5",
        "isSeries": true,
        "hasResource": true
      }
    ],
    "sections": []
  }
}
```

#### Trending (`GET /api/trending`)
Fetches trending movies and TV series (`moviebox.trending`).

| Query Param | Type | Required | Default |
| --- | --- | --- | --- |
| `page` | integer (`>= 1`) | No | `1` |
| `perPage` | integer (`1..100`) | No | `20` |

```bash
curl "http://localhost:3000/api/trending?page=1&perPage=20"
```

#### Search (`GET /api/search`)
Searches movies and TV series (`moviebox.search`).

| Query Param | Type | Required | Default |
| --- | --- | --- | --- |
| `query` (or `keyword`) | non-empty string | Yes | — |
| `page` | integer (`>= 1`) | No | `1` |
| `perPage` | integer (`1..100`) | No | `20` |

```bash
curl "http://localhost:3000/api/search?query=Avengers&page=1&perPage=20"
```

#### Movie / Series Detail (`GET /api/detail`)
Fetches complete metadata, `detailPath`, cast, genres, trailer, seasons, and related titles (`moviebox.detail`).

| Query Param | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | string | Yes | Movie or series `id` |

Also available via `GET /api/v1/movies/details/:id`.

```bash
curl "http://localhost:3000/api/detail?id=5608459269503862552"
curl "http://localhost:3000/api/detail?id=3089349649006742360"
```

---

### 3. Streaming (Playback & Media Proxy)

Playback URLs are always fetched fresh from `moviebox.playback` and are never permanently cached. Stream and subtitle URLs in `/api/sources`, `/api/episodes`, and `/api/subtitles` are returned as `/api/proxy?url=...` paths to bypass browser CORS/CORB restrictions while supporting HTTP `Range` (`206 Partial Content`) seeking.

#### Media Proxy (`GET /api/proxy`)

Streams remote media and subtitles directly to the client using Node.js streams (no full-file buffering), forwards `Range` headers, enforces SSRF protections (rejects local/private IPs), and spoofs MovieBox `Referer`/`Origin` headers.

| Query Param | Type | Required | Description |
| --- | --- | --- | --- |
| `url` | encoded HTTP(S) URL | Yes | Upstream media or subtitle URL |

```bash
curl -H "Range: bytes=0-1023" "http://localhost:3000/api/proxy?url=ENCODED_MEDIA_URL"
```

#### Movie Playback Sources (`GET /api/sources`)

| Query Param | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | string | Yes | Movie `id` |
| `season` | integer (`>= 0`) | Optional | Required (`>= 1`) if passing a series ID |
| `episode` | integer (`>= 0`) | Optional | Required (`>= 1`) if passing a series ID |

```bash
curl "http://localhost:3000/api/sources?id=5608459269503862552"
```

```json
{
  "code": 200,
  "success": true,
  "developer": "Max",
  "data": {
    "id": "5608459269503862552",
    "title": "AVENGERS",
    "detailPath": "avengers-QExqQyMNiG6",
    "isSeries": false,
    "season": 0,
    "episode": 0,
    "streams": [
      {
        "id": "7013019403290036840",
        "url": "/api/proxy?url=https%3A%2F%2Fbcdnxw.hakunaymatata.com%2F...",
        "label": "360p",
        "format": "MP4",
        "resolution": 360,
        "size": 324412330,
        "downloadable": true
      },
      {
        "id": "3770427671583279720",
        "url": "/api/proxy?url=https%3A%2F%2Fbcdnxw.hakunaymatata.com%2F...",
        "label": "480p",
        "format": "MP4",
        "resolution": 480,
        "size": 450318103,
        "downloadable": true
      }
    ],
    "subtitles": []
  }
}
```

#### Series Episode Playback (`GET /api/episodes`)

| Query Param | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | string | Yes | Series `id` |
| `season` | integer (`>= 1`) | Yes | Season number |
| `episode` | integer (`>= 1`) | Yes | Episode number |

```bash
curl "http://localhost:3000/api/episodes?id=3089349649006742360&season=1&episode=1"
```

---

### 4. Downloads (`GET /api/downloads`)

Resolves permitted direct download options dynamically from fresh `moviebox.playback` stream data (after resolving `detailPath` and validating `seasons` via `moviebox.detail`). Manifest-only (`m3u8`, `mpd`, `hls`, `dash`) or DRM/restricted streams are excluded from `downloads`.

| Query Param | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | string | Yes | Movie or series `id` |
| `season` | integer (`>= 1`) | Series only | Required for TV series |
| `episode` | integer (`>= 1`) | Series only | Required for TV series |

```bash
# Movie download options
curl "http://localhost:3000/api/downloads?id=5608459269503862552"

# Series episode download options
curl "http://localhost:3000/api/downloads?id=3089349649006742360&season=1&episode=1"
```

```json
{
  "code": 200,
  "success": true,
  "developer": "Max",
  "data": {
    "id": "5608459269503862552",
    "title": "AVENGERS",
    "isSeries": false,
    "season": 0,
    "episode": 0,
    "downloadPermitted": true,
    "downloads": [
      {
        "id": "7013019403290036840",
        "quality": "360p",
        "format": "mp4",
        "resolution": "360p",
        "url": "https://bcdnxw.hakunaymatata.com/resource/...mp4?sign=...&t=...",
        "size": 324412330
      },
      {
        "id": "3770427671583279720",
        "quality": "480p",
        "format": "mp4",
        "resolution": "480p",
        "url": "https://bcdnxw.hakunaymatata.com/resource/...mp4?sign=...&t=...",
        "size": 450318103
      }
    ],
    "subtitles": []
  }
}
```

---

### 5. Subtitles (`GET /api/subtitles`)

Returns subtitle tracks returned by `moviebox.playback` (with in-flight deduplication so concurrent requests share a single upstream call).

| Query Param | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | string | Yes | Movie or series `id` |
| `season` | integer (`>= 1`) | Series only | Required for TV series |
| `episode` | integer (`>= 1`) | Series only | Required for TV series |

```bash
curl "http://localhost:3000/api/subtitles?id=5608459269503862552"
curl "http://localhost:3000/api/subtitles?id=3089349649006742360&season=1&episode=1"
```

---

### 6. Additional Content (Cinemax)

All routes are available under both `/api/*` and `/api/v1/*`:

| Method | Path | Procedure | Query Params |
| --- | --- | --- | --- |
| `GET` | `/api/tv/channels` | `liveTv.channels` | — |
| `GET` | `/api/sports/home` | `sports.home` | — |
| `GET` | `/api/sports/channels` | `sports.channels` | `link` (required) |
| `GET` | `/api/music/search` | `music.search` | `keyword` (required), `page` (default `1`) |
| `GET` | `/api/novels/search` | `novels.search` | `keyword` (required) |
| `GET` | `/api/novels/chapters` | `novels.chapters` | `novelId` (required) |
| `GET` | `/api/novels/chapter` | `novels.chapter` | `fileUrl` (required) |
| `GET` | `/api/news` | `news.list` | — |

```bash
curl "http://localhost:3000/api/tv/channels"
curl "http://localhost:3000/api/sports/home"
curl "http://localhost:3000/api/music/search?keyword=adele&page=1"
curl "http://localhost:3000/api/novels/search?keyword=dragon"
curl "http://localhost:3000/api/news"
```

---

## Local Development & Vercel Deployment

### Local Development

```bash
npm install
npm run dev
```

### Vercel Deployment

This repository deploys to Vercel as a **single Serverless Function** (`/api/index.js`) via `vercel.json`:

```json
{
  "version": 2,
  "rewrites": [{ "source": "/(.*)", "destination": "/api/index.js" }]
}
```

1. Push the repository to GitHub or run `vercel`.
2. Optional environment variables can be set in Vercel Project Settings (`CINEMAX_URL`, `MOVIEBOX_BFF_URL`, `MOVIEBOX_LEGACY_URL`).
3. Deploy — all `/api/*` and `/api/v1/*` routes resolve through `api/index.js`.
