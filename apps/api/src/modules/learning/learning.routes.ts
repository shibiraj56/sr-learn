import { Router } from 'express';
import {
  createMilestoneSubmissionSchema,
  saveAttemptAnswersSchema,
  syncLessonProgressSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { sensitiveActionLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import { submissionUploadMiddleware } from '../../services/storage.service.js';
import {
  authorizeAssignmentUploadsHandler,
  completeAssignmentUploadsHandler,
  completeLessonHandler,
  downloadStudentCertificateHandler,
  downloadStudentFileHandler,
  getLessonProgressHandler,
  getStudentAssignmentDetailHandler,
  getStudentAttemptHandler,
  getStudentAttemptResultHandler,
  getStudentCertificateHandler,
  getStudentCompletionHandler,
  getStudentProjectByAssignmentHandler,
  getStudentProjectDetailHandler,
  getStudentQuizDetailHandler,
  getStudentSubmissionHandler,
  initLessonProgressHandler,
  listStudentAssignmentsHandler,
  listStudentAssignmentSubmissionsHandler,
  listStudentCertificatesHandler,
  listStudentProjectsHandler,
  listStudentProjectSubmissionsHandler,
  listStudentQuizzesHandler,
  myCourseHandler,
  saveStudentAttemptAnswersHandler,
  startQuizAttemptHandler,
  studentLessonHandler,
  studentModuleHandler,
  submitStudentAssignmentHandler,
  submitStudentAttemptHandler,
  submitStudentMilestoneHandler,
  syncLessonProgressHandler,
} from './learning.controller.js';

const router = Router();

router.use(authenticate, requireRole('STUDENT'));

router.get('/my-course', myCourseHandler);
router.get('/modules/:id', studentModuleHandler);
router.get('/lessons/:id', studentLessonHandler);
router.get('/lessons/:id/progress', getLessonProgressHandler);
router.post('/lessons/:id/progress', initLessonProgressHandler);
router.post('/lessons/:id/complete', completeLessonHandler);
router.patch(
  '/lessons/:id/progress',
  validateBody(syncLessonProgressSchema),
  syncLessonProgressHandler,
);

router.get('/quizzes', listStudentQuizzesHandler);
router.get('/quizzes/:id', getStudentQuizDetailHandler);
router.post('/quizzes/:id/attempts', startQuizAttemptHandler);
router.get('/attempts/:attemptId', getStudentAttemptHandler);
router.patch(
  '/attempts/:attemptId/answers',
  validateBody(saveAttemptAnswersSchema),
  saveStudentAttemptAnswersHandler,
);
router.post('/attempts/:attemptId/submit', submitStudentAttemptHandler);
router.get('/attempts/:attemptId/result', getStudentAttemptResultHandler);

router.get('/assignments', listStudentAssignmentsHandler);
router.get('/assignments/:id', getStudentAssignmentDetailHandler);
router.post(
  '/assignments/:id/uploads/authorize',
  sensitiveActionLimiter,
  authorizeAssignmentUploadsHandler,
);
router.post('/assignments/:id/uploads/complete', completeAssignmentUploadsHandler);
router.post(
  '/assignments/:id/submissions',
  submissionUploadMiddleware,
  submitStudentAssignmentHandler,
);
router.get('/assignments/:id/submissions', listStudentAssignmentSubmissionsHandler);
router.get('/submissions/:submissionId', getStudentSubmissionHandler);
router.get('/files/:fileId', downloadStudentFileHandler);

router.get('/projects', listStudentProjectsHandler);
router.get('/projects/assignments/:assignmentId', getStudentProjectByAssignmentHandler);
router.get('/projects/assignments/:assignmentId/submissions', listStudentProjectSubmissionsHandler);
router.post(
  '/projects/milestones/:milestoneId/submissions',
  validateBody(createMilestoneSubmissionSchema),
  submitStudentMilestoneHandler,
);
router.get('/projects/:id', getStudentProjectDetailHandler);

router.get('/completion', getStudentCompletionHandler);
router.get('/certificates', listStudentCertificatesHandler);
router.get('/certificates/:id', getStudentCertificateHandler);
router.get('/certificates/:id/download', downloadStudentCertificateHandler);

export const learningRouter = router;
