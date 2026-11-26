import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { PublicVerifyPage } from './pages/PublicVerifyPage';
import { AddStudentPage } from './pages/admin/AddStudentPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';
import { AssignmentAnalyticsPage } from './pages/admin/AssignmentAnalyticsPage';
import { AssignmentsPage } from './pages/admin/AssignmentsPage';
import { BatchesPage } from './pages/admin/BatchesPage';
import { CentralAnalyticsPage } from './pages/admin/CentralAnalyticsPage';
import { CertificateTemplatesPage } from './pages/admin/CertificateTemplatesPage';
import { CertificatesPage } from './pages/admin/CertificatesPage';
import { CompletionDetailPage } from './pages/admin/CompletionDetailPage';
import { CompletionsPage } from './pages/admin/CompletionsPage';
import { CourseDetailPage } from './pages/admin/CourseDetailPage';
import { CoursesPage } from './pages/admin/CoursesPage';
import { CreateCoursePage } from './pages/admin/CreateCoursePage';
import { CreateProjectPage } from './pages/admin/CreateProjectPage';
import { CreateQuizPage } from './pages/admin/CreateQuizPage';
import { CreateTaskPage } from './pages/admin/CreateTaskPage';
import { EditCoursePage } from './pages/admin/EditCoursePage';
import { LessonEditorPage } from './pages/admin/LessonEditorPage';
import { LessonPreviewPage } from './pages/admin/LessonPreviewPage';
import { ProjectAnalyticsPage } from './pages/admin/ProjectAnalyticsPage';
import { ProjectDetailPage } from './pages/admin/ProjectDetailPage';
import { ProjectReviewPage } from './pages/admin/ProjectReviewPage';
import { ProjectsPage } from './pages/admin/ProjectsPage';
import { QuizAnalyticsPage } from './pages/admin/QuizAnalyticsPage';
import { QuizDetailPage } from './pages/admin/QuizDetailPage';
import { QuizzesPage } from './pages/admin/QuizzesPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { StudentAnalyticsPage } from './pages/admin/StudentAnalyticsPage';
import { StudentDetailPage } from './pages/admin/StudentDetailPage';
import { StudentsPage } from './pages/admin/StudentsPage';
import { SubmissionReviewPage } from './pages/admin/SubmissionReviewPage';
import { TaskDetailPage } from './pages/admin/TaskDetailPage';
import { TasksPage } from './pages/admin/TasksPage';
import { TrackBatchAnalyticsPage } from './pages/admin/TrackBatchAnalyticsPage';
import { TrackDetailPage } from './pages/admin/TrackDetailPage';
import { TracksPage } from './pages/admin/TracksPage';
import { VideoAnalyticsPage } from './pages/admin/VideoAnalyticsPage';
import { LessonViewerPage } from './pages/student/LessonViewerPage';
import { ModuleDetailsPage } from './pages/student/ModuleDetailsPage';
import { MyCoursePage } from './pages/student/MyCoursePage';
import { MyInternshipPage } from './pages/student/MyInternshipPage';
import { QuizInstructionsPage } from './pages/student/QuizInstructionsPage';
import { QuizResultPage } from './pages/student/QuizResultPage';
import { QuizTakePage } from './pages/student/QuizTakePage';
import { StudentAssignmentDetailPage } from './pages/student/StudentAssignmentDetailPage';
import { StudentAssignmentsPage } from './pages/student/StudentAssignmentsPage';
import { StudentCertificatesPage } from './pages/student/StudentCertificatesPage';
import { StudentCompletionPage } from './pages/student/StudentCompletionPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';
import { StudentProjectDetailPage } from './pages/student/StudentProjectDetailPage';
import { StudentProjectsPage } from './pages/student/StudentProjectsPage';
import { StudentQuizzesPage } from './pages/student/StudentQuizzesPage';

function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return null;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/student'} replace />;
}

function AuthenticatedShell() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify/:verificationToken" element={<PublicVerifyPage />} />
          <Route path="/" element={<RootRedirect />} />

          {/* Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route element={<AuthenticatedShell />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/students" element={<StudentsPage />} />
              <Route path="/admin/students/new" element={<AddStudentPage />} />
              <Route path="/admin/students/:id" element={<StudentDetailPage />} />
              <Route path="/admin/tracks" element={<TracksPage />} />
              <Route path="/admin/tracks/:id" element={<TrackDetailPage />} />
              <Route path="/admin/assignments" element={<AssignmentsPage />} />
              <Route path="/admin/batches" element={<BatchesPage />} />
              <Route path="/admin/courses" element={<CoursesPage />} />
              <Route path="/admin/courses/new" element={<CreateCoursePage />} />
              <Route path="/admin/courses/:id" element={<CourseDetailPage />} />
              <Route path="/admin/courses/:id/edit" element={<EditCoursePage />} />
              <Route path="/admin/modules/:moduleId/lessons/new" element={<LessonEditorPage />} />
              <Route path="/admin/lessons/:id/edit" element={<LessonEditorPage />} />
              <Route path="/admin/lessons/:id/preview" element={<LessonPreviewPage />} />
              <Route path="/admin/analytics" element={<CentralAnalyticsPage />} />
              <Route path="/admin/analytics/students" element={<StudentAnalyticsPage />} />
              <Route
                path="/admin/analytics/students/:studentId"
                element={<StudentAnalyticsPage />}
              />
              <Route path="/admin/analytics/tracks-batches" element={<TrackBatchAnalyticsPage />} />
              <Route path="/admin/reports" element={<ReportsPage />} />
              <Route path="/admin/analytics/video" element={<VideoAnalyticsPage />} />
              <Route path="/admin/analytics/quizzes" element={<QuizAnalyticsPage />} />
              <Route path="/admin/analytics/assignments" element={<AssignmentAnalyticsPage />} />
              <Route path="/admin/analytics/projects" element={<ProjectAnalyticsPage />} />
              <Route path="/admin/projects" element={<ProjectsPage />} />
              <Route path="/admin/projects/new" element={<CreateProjectPage />} />
              <Route path="/admin/projects/:id" element={<ProjectDetailPage />} />
              <Route
                path="/admin/projects/submissions/:submissionId"
                element={<ProjectReviewPage />}
              />
              <Route path="/admin/completions" element={<CompletionsPage />} />
              <Route path="/admin/completions/:id" element={<CompletionDetailPage />} />
              <Route path="/admin/certificates" element={<CertificatesPage />} />
              <Route path="/admin/certificates/templates" element={<CertificateTemplatesPage />} />
              <Route path="/admin/tasks" element={<TasksPage />} />
              <Route path="/admin/tasks/new" element={<CreateTaskPage />} />
              <Route path="/admin/tasks/:id" element={<TaskDetailPage />} />
              <Route
                path="/admin/tasks/submissions/:submissionId"
                element={<SubmissionReviewPage />}
              />
              <Route path="/admin/quizzes" element={<QuizzesPage />} />
              <Route path="/admin/quizzes/new" element={<CreateQuizPage />} />
              <Route path="/admin/quizzes/:id" element={<QuizDetailPage />} />
              <Route path="/admin/profile" element={<AdminProfilePage />} />
              <Route
                path="/admin/modules"
                element={
                  <PlaceholderPage
                    title="Learning Modules"
                    description="Create and organize structured video lessons, readings, and track modules."
                  />
                }
              />
            </Route>
          </Route>

          {/* Student Routes */}
          <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
            <Route element={<AuthenticatedShell />}>
              <Route path="/student" element={<StudentDashboardPage />} />
              <Route path="/student/profile" element={<StudentProfilePage />} />
              <Route path="/student/internship" element={<MyInternshipPage />} />
              <Route path="/student/course" element={<MyCoursePage />} />
              <Route path="/student/modules/:id" element={<ModuleDetailsPage />} />
              <Route path="/student/lessons/:id" element={<LessonViewerPage />} />
              <Route path="/student/quizzes" element={<StudentQuizzesPage />} />
              <Route path="/student/quizzes/:id" element={<QuizInstructionsPage />} />
              <Route path="/student/attempts/:attemptId" element={<QuizTakePage />} />
              <Route path="/student/attempts/:attemptId/result" element={<QuizResultPage />} />
              <Route path="/student/assignments" element={<StudentAssignmentsPage />} />
              <Route path="/student/assignments/:id" element={<StudentAssignmentDetailPage />} />
              <Route path="/student/projects" element={<StudentProjectsPage />} />
              <Route path="/student/projects/:id" element={<StudentProjectDetailPage />} />
              <Route path="/student/completion" element={<StudentCompletionPage />} />
              <Route path="/student/certificates" element={<StudentCertificatesPage />} />
              <Route
                path="/student/modules"
                element={
                  <PlaceholderPage
                    title="Learning Modules"
                    description="Your track learning materials and video lessons will appear here."
                  />
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
