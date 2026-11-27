import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { csrfOriginProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/appError.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { assignmentsRouter } from './modules/assignments/assignments.routes.js';
import { batchesRouter } from './modules/batches/batches.routes.js';
import {
  certificatesRouter,
  certificateTemplatesRouter,
  publicCertificatesRouter,
} from './modules/certificates/certificates.routes.js';
import { completionsRouter, requirementsRouter } from './modules/completions/completions.routes.js';
import { coursesRouter, lessonsRouter, modulesRouter } from './modules/courses/courses.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { learningRouter } from './modules/learning/learning.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';
import { quizzesRouter } from './modules/quizzes/quizzes.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { studentsRouter } from './modules/students/students.routes.js';
import { tasksRouter } from './modules/tasks/tasks.routes.js';
import { tracksRouter } from './modules/tracks/tracks.routes.js';

export function createApp() {
  const app = express();

  if (env.isProduction || process.env.VERCEL === '1') {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://www.youtube.com', 'https://s.ytimg.com'],
          frameSrc: [
            "'self'",
            'https://www.youtube.com',
            'https://www.youtube-nocookie.com',
            'https://drive.google.com',
          ],
          imgSrc: ["'self'", 'data:', 'https://i.ytimg.com', 'https://s.ytimg.com'],
          connectSrc: ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
        },
      },
    }),
  );
  const corsOptions: cors.CorsOptions = {
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, 'Origin not allowed by CORS', 'CORS_ORIGIN_DENIED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(csrfOriginProtection);

  // Prevent CDN/proxy or browser caching of authenticated and sensitive API responses.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  if (!env.isTest) {
    app.use((req, res, next) => {
      const startedAt = Date.now();
      res.on('finish', () => {
        console.log(
          JSON.stringify({
            level: 'info',
            event: 'HTTP_REQUEST',
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            durationMs: Date.now() - startedAt,
            timestamp: new Date().toISOString(),
          }),
        );
      });
      next();
    });
  }

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'ok',
        service: 'sr-learn-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: 'degraded',
        service: 'sr-learn-api',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/students', studentsRouter);
  app.use('/api/tracks', tracksRouter);
  app.use('/api/assignments', assignmentsRouter);
  app.use('/api/batches', batchesRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/modules', modulesRouter);
  app.use('/api/lessons', lessonsRouter);
  app.use('/api/quizzes', quizzesRouter);
  app.use('/api/tasks', tasksRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/completions', completionsRouter);
  app.use('/api/completion-requirements', requirementsRouter);
  app.use('/api/certificate-templates', certificateTemplatesRouter);
  app.use('/api/certificates', certificatesRouter);
  app.use('/api/public/certificates', publicCertificatesRouter);
  app.use('/api/learning', learningRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/dashboard', dashboardRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
