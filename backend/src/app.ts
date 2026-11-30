import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error.middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { communityRouter } from './routes/community.routes.js';
import { facilityRouter } from './routes/facility.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { memberRouter } from './routes/member.routes.js';
import { commentRouter, postRouter } from './routes/post.routes.js';
import { referenceRouter } from './routes/reference.routes.js';

export const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/members', memberRouter);
app.use('/api/communities', communityRouter);
app.use('/api/facilities', facilityRouter);
app.use('/api/posts', postRouter);
app.use('/api/comments', commentRouter);
app.use('/api', referenceRouter);
app.use((_request, response) => {
  response.status(404).json({ status: 'error', message: 'Route not found' });
});
app.use(errorHandler);
