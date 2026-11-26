import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import {
  assignmentDetailAnalyticsHandler,
  assignmentListAnalyticsHandler,
  assignmentOverviewHandler,
  batchAnalyticsDetailHandler,
  batchAnalyticsListHandler,
  centralDashboardHandler,
  completionCertificateAnalyticsHandler,
  courseAnalyticsDetailHandler,
  courseAnalyticsListHandler,
  dashboardInternshipsHandler,
  dashboardLearningHandler,
  projectDetailAnalyticsHandler,
  projectListAnalyticsHandler,
  projectOverviewHandler,
  quizDetailAnalyticsHandler,
  quizListAnalyticsHandler,
  quizOverviewHandler,
  studentAssignmentAnalyticsHandler,
  studentPerformanceDetailHandler,
  studentPerformanceListHandler,
  studentProjectAnalyticsHandler,
  studentQuizAnalyticsHandler,
  studentVideoProgressHandler,
  trackAnalyticsDetailHandler,
  trackAnalyticsListHandler,
  videoLessonDetailHandler,
  videoLessonsHandler,
  videoOverviewHandler,
} from './analytics.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/video/overview', videoOverviewHandler);
router.get('/video/lessons', videoLessonsHandler);
router.get('/video/lessons/:id', videoLessonDetailHandler);
router.get('/video/students/:studentId', studentVideoProgressHandler);

router.get('/quizzes/overview', quizOverviewHandler);
router.get('/quizzes', quizListAnalyticsHandler);
router.get('/quizzes/students/:studentId', studentQuizAnalyticsHandler);
router.get('/quizzes/:id', quizDetailAnalyticsHandler);

router.get('/assignments/overview', assignmentOverviewHandler);
router.get('/assignments', assignmentListAnalyticsHandler);
router.get('/assignments/students/:studentId', studentAssignmentAnalyticsHandler);
router.get('/assignments/:id', assignmentDetailAnalyticsHandler);

router.get('/projects/overview', projectOverviewHandler);
router.get('/projects', projectListAnalyticsHandler);
router.get('/projects/students/:studentId', studentProjectAnalyticsHandler);
router.get('/projects/:id', projectDetailAnalyticsHandler);

router.get('/dashboard', centralDashboardHandler);
router.get('/dashboard/internships', dashboardInternshipsHandler);
router.get('/dashboard/learning', dashboardLearningHandler);
router.get('/students', studentPerformanceListHandler);
router.get('/students/:studentId', studentPerformanceDetailHandler);
router.get('/tracks', trackAnalyticsListHandler);
router.get('/tracks/:trackId', trackAnalyticsDetailHandler);
router.get('/batches', batchAnalyticsListHandler);
router.get('/batches/:batchId', batchAnalyticsDetailHandler);
router.get('/courses', courseAnalyticsListHandler);
router.get('/courses/:courseId', courseAnalyticsDetailHandler);
router.get('/completions', completionCertificateAnalyticsHandler);

export const analyticsRouter = router;
