import { Router } from 'express';
import { asyncHandler } from '../../utils/response.js';
import { getSportsChannels, getSportsHome } from './sports.controller.js';

const router = Router();

router.get('/home', asyncHandler(getSportsHome));
router.get('/channels', asyncHandler(getSportsChannels));

export default router;

