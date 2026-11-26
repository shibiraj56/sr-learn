import { Router } from 'express';
import { loginSchema } from '@sr-learn/shared';
import { authenticate } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { loginHandler, logoutHandler, meHandler } from './auth.controller.js';

const router = Router();

router.post('/login', authRateLimiter, validateBody(loginSchema), loginHandler);
router.post('/logout', logoutHandler);
router.get('/me', authenticate, meHandler);

export const authRouter = router;
