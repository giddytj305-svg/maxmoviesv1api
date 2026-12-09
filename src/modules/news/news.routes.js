import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import { getNewsList } from './news.controller.js';

const router = Router();

router.route('/').get(asyncHandler(getNewsList)).all(methodNotAllowed(['GET']));

export default router;
