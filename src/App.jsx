import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Loading } from './components/ui';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Receipt from './pages/Receipt';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';
import AdminHome from './pages/admin/Overview';
import Flats from './pages/admin/Flats';
import Tenants from './pages/admin/Tenants';
import Billing from './pages/admin/Billing';
import AdminMaintenance from './pages/admin/Maintenance';
import Notices from './pages/admin/Notices';
import Money from './pages/admin/Money';
import TenantHome from './pages/tenant/Home';
import Bills from './pages/tenant/Bills';
import Requests from './pages/tenant/Requests';
import Documents from './pages/tenant/Documents';
import TenantNotices from './pages/tenant/Notices';

function Gate({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/tenant'} replace />;
  return children;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return <Navigate to={!user ? '/login' : user.role === 'admin' ? '/admin' : '/tenant'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/receipt/:id" element={<Gate><Receipt /></Gate>} />
      <Route path="/admin" element={<Gate role="admin"><Layout /></Gate>}>
        <Route index element={<AdminHome />} />
        <Route path="flats" element={<Flats />} />
        <Route path="tenants" element={<Tenants />} />
        <Route path="billing" element={<Billing />} />
        <Route path="maintenance" element={<AdminMaintenance />} />
        <Route path="notices" element={<Notices />} />
        <Route path="money" element={<Money />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="/tenant" element={<Gate role="tenant"><Layout /></Gate>}>
        <Route index element={<TenantHome />} />
        <Route path="bills" element={<Bills />} />
        <Route path="requests" element={<Requests />} />
        <Route path="documents" element={<Documents />} />
        <Route path="notices" element={<TenantNotices />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
