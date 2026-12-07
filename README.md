# MaxMovies API (v1)

A modular, production-ready Express.js REST API powering the MaxMovies platform using a hybrid provider architecture:

- **MovieBox** (`https://h5-api.aoneroom.com`): Movies and TV Series (home feed, search, details, playback streams).
- **Cinemax** (`https://cinemax-tria-jmbmav4k.manus.space`): Live TV, Sports, Music, Novels, and News via tRPC.

---

## Project Structure

```text
maxmovies-api/
├── api/
│   └── index.js                 # Vercel Serverless Entry Point
├── src/
│   ├── app.js                   # Express App Configuration
│   ├── config/
│   │   └── env.js               # Environment Variable Validation
│   ├── providers/
│   │   ├── moviebox/
│   │   │   ├── auth.js          # BFF Session/Cookie Manager (15m cache + Promise lock)
│   │   │   └── service.js       # Direct MovieBox API Calls
│   │   └── cinemax/
│   │       └── client.js        # tRPC Client Engine
│   ├── modules/
│   │   ├── movies/              # movie.routes.js, movie.controller.js
│   │   ├── tv/                  # tv.routes.js, tv.controller.js
│   │   ├── sports/              # sports.routes.js, sports.controller.js
│   │   ├── music/               # music.routes.js, music.controller.js
│   │   ├── novels/              # novels.routes.js, novels.controller.js
│   │   └── news/                # news.routes.js, news.controller.js
│   ├── middleware/
│   │   └── errorHandler.js      # Global Error Catcher
│   └── utils/
│       └── response.js          # Standardized JSON Formatter & Validators
├── package.json
├── vercel.json
├── .env.example
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js **v18+** (uses ES Modules and `AbortSignal.timeout`)
- npm

### Installation

```bash
npm install
cp .env.example .env
```

### Local Development

```bash
npm run dev
```

Or run in standard mode:

```bash
npm start
```

The API will be available at `http://localhost:3000/api/v1`.

---

## Environment Variables

See `.env.example`:

```env
PORT=3000
MOVIEBOX_LEGACY_URL=https://h5.aoneroom.com
MOVIEBOX_BFF_URL=https://h5-api.aoneroom.com
CINEMAX_URL=https://cinemax-tria-jmbmav4k.manus.space
```

---

## Standard JSON Response Envelope

### Success

```json
{
  "developer": "Max",
  "success": true,
  "code": 200,
  "data": {}
}
```

### Error

```json
{
  "developer": "Max",
  "success": false,
  "code": 502,
  "message": "Meaningful error message",
  "data": null
}
```

---

## API Endpoints

### System

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1` | API system metadata |
| `GET` | `/api/v1/health` | Health check (`{ status: "healthy" }`) |

### Movies & Series (MovieBox)

| Method | Endpoint | Query / Path Params | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/movies/home` | — | Homepage feed |
| `GET` | `/api/v1/movies/search` | `keyword` (required), `page` (default `1`), `perPage` (default `20`), `subjectType` (default `0`) | Search movies & series (`pager` + `items`) |
| `GET` | `/api/v1/movies/details/:id` | `:id` (required), `detailPath` (optional) | Movie / series details |
| `GET` | `/api/v1/movies/play` | `subjectId` (required), `detailPath` (optional), `season` (default `0`), `episode` (default `0`) | Playback streams |

### Live TV, Sports, Music, Novels & News (Cinemax tRPC)

| Method | Endpoint | Query Params | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/tv/channels` | — | Live TV channels (`liveTv.channels`) |
| `GET` | `/api/v1/sports/home` | — | Sports home & events (`sports.home`) |
| `GET` | `/api/v1/sports/channels` | `link` (required) | Sports event channels (`sports.channels`) |
| `GET` | `/api/v1/music/search` | `keyword` (required), `page` (default `1`) | Search music (`music.search`) |
| `GET` | `/api/v1/novels/search` | `keyword` (required) | Search novels (`novels.search`) |
| `GET` | `/api/v1/novels/chapters` | `novelId` (required) | List novel chapters (`novels.chapters`) |
| `GET` | `/api/v1/novels/chapter` | `fileUrl` (required) | Read novel chapter content (`novels.chapter`) |
| `GET` | `/api/v1/news` | — | Latest news (`news.list`) |

---

## Vercel Deployment

The repository includes `vercel.json` and `api/index.js` configured for zero-config Vercel serverless deployment:

1. Push the project to GitHub/GitLab/Bitbucket or run `vercel`.
2. Optionally configure `MOVIEBOX_LEGACY_URL`, `MOVIEBOX_BFF_URL`, and `CINEMAX_URL` in Vercel Project Settings -> Environment Variables (defaults are already built into `src/config/env.js`).
3. Deploy — all routes rewrite to `/api/index.js`.

