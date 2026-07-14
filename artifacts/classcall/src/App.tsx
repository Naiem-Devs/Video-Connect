import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter, Redirect } from 'wouter';
import { AuthProvider } from '@/hooks/use-auth';
import { ProtectedRoute, AuthRoute } from '@/components/protected-route';
import { Layout } from '@/components/layout';

// Pages
import Login from '@/pages/login';
import Register from '@/pages/register';
import ForgotPassword from '@/pages/forgot-password';
import ResetPassword from '@/pages/reset-password';
import Dashboard from '@/pages/dashboard';
import Profile from '@/pages/profile';
import AdminPanel from '@/pages/admin';
import SectionDetail from '@/pages/sections/[id]';
import ClassSetup from '@/pages/classes/[id]/setup';
import ClassRoom from '@/pages/classes/[id]/room';
import RecordingPlayback from '@/pages/classes/[id]/recording';

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/">
        <Redirect to="/login" />
      </Route>
      
      {/* Auth Routes (unauthenticated only) */}
      <Route path="/login">
        <AuthRoute component={Login} />
      </Route>
      <Route path="/register">
        <AuthRoute component={Register} />
      </Route>
      <Route path="/forgot-password">
        <AuthRoute component={ForgotPassword} />
      </Route>
      <Route path="/reset-password">
        <AuthRoute component={ResetPassword} />
      </Route>

      {/* Protected App Routes */}
      <Route path="/dashboard">
        <ProtectedRoute component={() => <Layout><Dashboard /></Layout>} allowedRoles={['teacher', 'student']} />
      </Route>
      <Route path="/profile">
        <ProtectedRoute component={() => <Layout><Profile /></Layout>} />
      </Route>
      <Route path="/admin">
        <ProtectedRoute component={() => <Layout><AdminPanel /></Layout>} allowedRoles={['admin', 'super_admin']} />
      </Route>
      <Route path="/sections/:id">
        <ProtectedRoute component={() => <Layout><SectionDetail /></Layout>} allowedRoles={['teacher', 'student']} />
      </Route>
      <Route path="/classes/:id/setup">
        <ProtectedRoute component={() => <Layout><ClassSetup /></Layout>} allowedRoles={['teacher']} />
      </Route>
      <Route path="/classes/:id/recording">
        <ProtectedRoute component={() => <Layout><RecordingPlayback /></Layout>} allowedRoles={['teacher', 'student']} />
      </Route>
      
      {/* Room takes full screen, no layout wrapper */}
      <Route path="/classes/:id/room">
        <ProtectedRoute component={ClassRoom} allowedRoles={['teacher', 'student']} />
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
