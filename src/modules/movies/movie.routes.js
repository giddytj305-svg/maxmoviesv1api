import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import {
  getDownloads,
  getEpisodeSources,
  getHome,
  getLegacyPlay,
  getMovieDetails,
  getSources,
  getSubtitles,
  getTrending,
  searchMovies,
} from './movie.controller.js';

const router = Router();

router.route('/home').get(asyncHandler(getHome)).all(methodNotAllowed(['GET']));
router.route('/trending').get(asyncHandler(getTrending)).all(methodNotAllowed(['GET']));
router.route('/search').get(asyncHandler(searchMovies)).all(methodNotAllowed(['GET']));
router.route('/detail').get(asyncHandler(getMovieDetails)).all(methodNotAllowed(['GET']));
router.route('/details/:id').get(asyncHandler(getMovieDetails)).all(methodNotAllowed(['GET']));
router.route('/sources').get(asyncHandler(getSources)).all(methodNotAllowed(['GET']));
router.route('/episodes').get(asyncHandler(getEpisodeSources)).all(methodNotAllowed(['GET']));
router.route('/downloads').get(asyncHandler(getDownloads)).all(methodNotAllowed(['GET']));
router.route('/subtitles').get(asyncHandler(getSubtitles)).all(methodNotAllowed(['GET']));
router.route('/play').get(asyncHandler(getLegacyPlay)).all(methodNotAllowed(['GET']));

export default router;
