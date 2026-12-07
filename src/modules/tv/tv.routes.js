import { Router } from 'express';
import { asyncHandler } from '../../utils/response.js';
import { getLiveTvChannels } from './tv.controller.js';

const router = Router();

router.get('/channels', asyncHandler(getLiveTvChannels));

export default router;

