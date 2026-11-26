import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { analyticsQuerySchema, type ReportType } from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { generateReportCsv, generateReportPdfBuffer } from './reportExport.service.js';
import { buildReportData } from './reports.service.js';

function createReportHandler(reportType: ReportType) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filters = analyticsQuerySchema.parse(req.query);
      const reportData = await buildReportData(reportType, filters);

      if (filters.format === 'csv') {
        const csv = generateReportCsv(reportData);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="sr-learn-${reportType}-report.csv"`,
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(csv);
        return;
      }

      if (filters.format === 'pdf') {
        const pdf = await generateReportPdfBuffer(reportData);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="sr-learn-${reportType}-report.pdf"`,
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(pdf);
        return;
      }

      res.status(200).json({ report: reportData });
    } catch (err) {
      next(err);
    }
  };
}

const router = Router();
router.use(authenticate, requireRole('ADMIN'));

router.get('/students', createReportHandler('students'));
router.get('/batches', createReportHandler('batches'));
router.get('/tracks', createReportHandler('tracks'));
router.get('/courses', createReportHandler('courses'));
router.get('/quizzes', createReportHandler('quizzes'));
router.get('/assignments', createReportHandler('assignments'));
router.get('/projects', createReportHandler('projects'));
router.get('/completions', createReportHandler('completions'));
router.get('/certificates', createReportHandler('certificates'));

export const reportsRouter = router;
