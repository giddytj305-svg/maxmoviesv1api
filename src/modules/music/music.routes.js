import { Router } from 'express';
import { asyncHandler } from '../../utils/response.js';
import { searchMusic } from './music.controller.js';

const router = Router();

router.get('/search', asyncHandler(searchMusic));

export default router;

