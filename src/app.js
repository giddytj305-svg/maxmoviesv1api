import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import movieRoutes from './modules/movies/movie.routes.js';
import musicRoutes from './modules/music/music.routes.js';
import newsRoutes from './modules/news/news.routes.js';
import novelsRoutes from './modules/novels/novels.routes.js';
import sportsRoutes from './modules/sports/sports.routes.js';
import tvRoutes from './modules/tv/tv.routes.js';
import { methodNotAllowed, sendSuccess } from './utils/response.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const getSystemMetadata = () => ({
  name: 'MaxMovies API',
  version: 'v1',
  status: 'operational',
  primaryProvider: 'Cinemax',
  endpoints: {
    health: '/api/health',
    home: '/api/home',
    trending: '/api/trending',
    search: '/api/search',
    detail: '/api/detail',
    sources: '/api/sources',
    episodes: '/api/episodes',
    downloads: '/api/downloads',
    subtitles: '/api/subtitles',
    tv: '/api/tv/channels',
    sports: '/api/sports/home',
    music: '/api/music/search',
    novels: '/api/novels/search',
    news: '/api/news',
    v1Base: '/api/v1',
  },
  timestamp: new Date().toISOString(),
});

const healthHandler = (_req, res) =>
  sendSuccess(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });

app.route('/').get((_req, res) => sendSuccess(res, getSystemMetadata())).all(methodNotAllowed(['GET']));
app.route('/api').get((_req, res) => sendSuccess(res, getSystemMetadata())).all(methodNotAllowed(['GET']));
app.route('/api/v1').get((_req, res) => sendSuccess(res, getSystemMetadata())).all(methodNotAllowed(['GET']));

app.route('/api/health').get(healthHandler).all(methodNotAllowed(['GET']));
app.route('/api/v1/health').get(healthHandler).all(methodNotAllowed(['GET']));

// Primary /api routes (movies, series, streaming, downloads, subtitles + additional content)
app.use('/api', movieRoutes);
app.use('/api/tv', tvRoutes);
app.use('/api/sports', sportsRoutes);
app.use('/api/music', musicRoutes);
app.use('/api/novels', novelsRoutes);
app.use('/api/news', newsRoutes);

// Preserved /api/v1 routes for backwards compatibility
app.use('/api/v1/movies', movieRoutes);
app.use('/api/v1/tv', tvRoutes);
app.use('/api/v1/sports', sportsRoutes);
app.use('/api/v1/music', musicRoutes);
app.use('/api/v1/novels', novelsRoutes);
app.use('/api/v1/news', newsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
