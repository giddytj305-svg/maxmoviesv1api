import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import {
  getNovelChapterContent,
  getNovelChapters,
  searchNovels,
} from './novels.controller.js';

const router = Router();

router.route('/search').get(asyncHandler(searchNovels)).all(methodNotAllowed(['GET']));
router.route('/chapters').get(asyncHandler(getNovelChapters)).all(methodNotAllowed(['GET']));
router.route('/chapter').get(asyncHandler(getNovelChapterContent)).all(methodNotAllowed(['GET']));

export default router;
