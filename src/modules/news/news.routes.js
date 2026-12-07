import { Router } from 'express';
import { asyncHandler } from '../../utils/response.js';
import { getNewsList } from './news.controller.js';

const router = Router();

router.get('/', asyncHandler(getNewsList));

export default router;

