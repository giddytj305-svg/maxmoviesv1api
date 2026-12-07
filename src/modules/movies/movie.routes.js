import { Router } from 'express';
import { asyncHandler } from '../../utils/response.js';
import {
  getMovieDetails,
  getMovieHome,
  getMoviePlay,
  searchMovies,
} from './movie.controller.js';

const router = Router();

router.get('/search', asyncHandler(searchMovies));
router.get('/details/:id', asyncHandler(getMovieDetails));
router.get('/play', asyncHandler(getMoviePlay));
router.get('/home', asyncHandler(getMovieHome));

export default router;

