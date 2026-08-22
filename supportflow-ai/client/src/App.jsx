import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute, RoleGate } from './components/ProtectedRoute';

// Layouts
import DashboardLayout from './layouts/DashboardLayout';

// Public pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ChooseRole from './pages/ChooseRole';

// Customer pages
import CustomerDashboard from './pages/customer/Dashboard';
import CreateTicket from './pages/customer/CreateTicket';
import CustomerTicketDetails from './pages/customer/TicketDetails';

// Agent pages
import AgentDashboard from './pages/agent/Dashboard';
import AgentTicketDetails from './pages/agent/AgentTicketDetails';

// Shared pages
import TicketList from './pages/TicketList';
import KnowledgeBase from './pages/KnowledgeBase';
import Analytics from './pages/Analytics';

function AppRoutes() {
  const { user } = useAuth();
  const isAgent = user?.role === 'agent' || user?.role === 'admin';

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route
        path="/choose-role"
        element={
          <RoleGate>
            <ChooseRole />
          </RoleGate>
        }
      />

      {/* Protected dashboard routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={isAgent ? <AgentDashboard /> : <CustomerDashboard />} />
      </Route>

      <Route
        path="/agent/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AgentDashboard />} />
      </Route>

      <Route
        path="/tickets"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<TicketList />} />
        <Route path="new" element={<CreateTicket />} />
        <Route path=":id" element={isAgent ? <AgentTicketDetails /> : <CustomerTicketDetails />} />
      </Route>

      <Route
        path="/knowledge"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<KnowledgeBase />} />
      </Route>

      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Analytics />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
