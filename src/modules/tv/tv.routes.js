import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import { getLiveTvChannels } from './tv.controller.js';

const router = Router();

router.route('/channels').get(asyncHandler(getLiveTvChannels)).all(methodNotAllowed(['GET']));

export default router;
