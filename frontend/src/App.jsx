import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './pages/Layout.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Admin from './pages/Admin.jsx';
import Patients from './pages/Patients.jsx';
import Profile from './pages/Profile.jsx';
import Search from './pages/Search.jsx';
import Appointments from './pages/Appointments.jsx';
import Schedule from './pages/Schedule.jsx';
import AdminAppointments from './pages/AdminAppointments.jsx';
import Treatments from './pages/Treatments.jsx';
import Chat from './pages/Chat.jsx';

const home = { patient: '/profile', doctor: '/profile', admin: '/admin' };

function Guard({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={home[user.role]} replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to={home[user.role]} replace /> : <Home />} />
      <Route path="/login" element={user ? <Navigate to={home[user.role]} replace /> : <Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<Layout />}>
        <Route path="/admin/rendez-vous" element={<Guard roles={['admin']}><AdminAppointments /></Guard>} />
        <Route path="/traitements" element={<Guard roles={['patient', 'doctor']}><Treatments /></Guard>} />
        <Route path="/assistant" element={<Guard roles={['patient']}><Chat /></Guard>} />
        <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
        <Route path="/patients" element={<Guard roles={['doctor']}><Patients /></Guard>} />
        <Route path="/medecins" element={<Guard roles={['patient']}><Search /></Guard>} />
        <Route path="/rendez-vous" element={<Guard roles={['patient', 'doctor']}><Appointments /></Guard>} />
        <Route path="/creneaux" element={<Guard roles={['doctor']}><Schedule /></Guard>} />
        <Route path="/profile" element={<Guard roles={['patient', 'doctor', 'admin']}><Profile /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
