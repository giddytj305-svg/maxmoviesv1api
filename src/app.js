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
import { sendSuccess } from './utils/response.js';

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
  providers: {
    moviesAndSeries: 'MovieBox',
    liveTvSportsMusicNovelsNews: 'Cinemax',
  },
  endpoints: {
    root: '/api/v1',
    health: '/api/v1/health',
    movies: '/api/v1/movies',
    tv: '/api/v1/tv',
    sports: '/api/v1/sports',
    music: '/api/v1/music',
    novels: '/api/v1/novels',
    news: '/api/v1/news',
  },
  timestamp: new Date().toISOString(),
});

app.get('/', (_req, res) => sendSuccess(res, getSystemMetadata()));
app.get('/api/v1', (_req, res) => sendSuccess(res, getSystemMetadata()));
app.get('/api/v1/health', (_req, res) =>
  sendSuccess(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
  })
);

app.use('/api/v1/movies', movieRoutes);
app.use('/api/v1/tv', tvRoutes);
app.use('/api/v1/sports', sportsRoutes);
app.use('/api/v1/music', musicRoutes);
app.use('/api/v1/novels', novelsRoutes);
app.use('/api/v1/news', newsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;

