import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import { getSportsChannels, getSportsHome } from './sports.controller.js';

const router = Router();

router.route('/home').get(asyncHandler(getSportsHome)).all(methodNotAllowed(['GET']));
router.route('/channels').get(asyncHandler(getSportsChannels)).all(methodNotAllowed(['GET']));

export default router;
