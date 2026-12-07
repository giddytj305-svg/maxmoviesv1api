import { Router } from 'express';
import { asyncHandler } from '../../utils/response.js';
import {
  getNovelChapterContent,
  getNovelChapters,
  searchNovels,
} from './novels.controller.js';

const router = Router();

router.get('/search', asyncHandler(searchNovels));
router.get('/chapters', asyncHandler(getNovelChapters));
router.get('/chapter', asyncHandler(getNovelChapterContent));

export default router;

