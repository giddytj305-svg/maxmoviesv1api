import { Router } from 'express';
import { asyncHandler, methodNotAllowed } from '../../utils/response.js';
import { proxyMedia } from './proxy.controller.js';

const router = Router();

router
  .route('/')
  .get(asyncHandler(proxyMedia))
  .head(asyncHandler(proxyMedia))
  .all(methodNotAllowed(['GET', 'HEAD']));

export default router;

