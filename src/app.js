import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import movieRoutes from './modules/movies/movie.routes.js';
import musicRoutes from './modules/music/music.routes.js';
import newsRoutes from './modules/news/news.routes.js';
import novelsRoutes from './modules/novels/novels.routes.js';
import proxyRoutes from './modules/proxy/proxy.routes.js';
import sportsRoutes from './modules/sports/sports.routes.js';
import tvRoutes from './modules/tv/tv.routes.js';
import { methodNotAllowed, sendSuccess } from './utils/response.js';

const app = express();

// Trust Vercel / reverse-proxy X-Forwarded-For headers for accurate per-IP rate limiting
app.set('trust proxy', 1);

const corsOptions = {
  origin: '*',
  methods: ['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Range',
    'Cache-Control',
    'Pragma',
  ],
  exposedHeaders: [
    'Content-Length',
    'Content-Range',
    'Accept-Ranges',
    'Content-Type',
    'Allow',
    'RateLimit-Limit',
    'RateLimit-Remaining',
    'RateLimit-Reset',
  ],
  maxAge: 86400,
  optionsSuccessStatus: 204,
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    code: 429,
    success: false,
    developer: 'Max',
    message: 'Too many requests. Please try again in 15 minutes.',
  },
});

app.disable('x-powered-by');

// Support Chrome Private Network Access preflights when testing from HTTPS/local frontends
app.use((req, res, next) => {
  if (req.headers['access-control-request-private-network'] === 'true') {
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  next();
});

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Throttle API requests globally to protect upstream providers and Vercel quota
app.use('/api', apiLimiter);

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
    proxy: '/api/proxy',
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

// Media streaming proxy & primary /api routes
app.use('/api/proxy', proxyRoutes);
app.use('/api', movieRoutes);
app.use('/api/tv', tvRoutes);
app.use('/api/sports', sportsRoutes);
app.use('/api/music', musicRoutes);
app.use('/api/novels', novelsRoutes);
app.use('/api/news', newsRoutes);

// Preserved /api/v1 routes for backwards compatibility
app.use('/api/v1/proxy', proxyRoutes);
app.use('/api/v1/movies', movieRoutes);
app.use('/api/v1/tv', tvRoutes);
app.use('/api/v1/sports', sportsRoutes);
app.use('/api/v1/music', musicRoutes);
app.use('/api/v1/novels', novelsRoutes);
app.use('/api/v1/news', newsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
