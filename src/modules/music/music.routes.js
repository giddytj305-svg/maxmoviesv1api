import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import { searchMusic } from './music.controller.js';

const router = Router();

router.route('/search').get(asyncHandler(searchMusic)).all(methodNotAllowed(['GET']));

export default router;
