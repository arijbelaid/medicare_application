import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet } from 'react-router-dom';
import { HeartPulse, LogOut, Menu, X, Search } from 'lucide-react';
import { useAuth } from '../auth.jsx';

const profile = { to: '/profile', label: 'Mon compte' };
const NAV = {
  patient: [{ to: '/medecins', label: 'Trouver un médecin', icon: Search }, { to: '/rendez-vous', label: 'Mes rendez-vous' }, { to: '/traitements', label: 'Mes traitements' }, { to: '/assistant', label: 'Assistant' }, profile],
  doctor: [{ to: '/rendez-vous', label: 'Rendez-vous' }, { to: '/creneaux', label: 'Mes créneaux' }, { to: '/patients', label: 'Patients' }, { to: '/traitements', label: 'Prescriptions' }, profile],
  admin: [{ to: '/admin', label: 'Gestion des comptes' }, { to: '/admin/rendez-vous', label: 'Rendez-vous et stats' }, profile]
};
const ROLE = { patient: 'Patient', doctor: 'Médecin', admin: 'Administrateur' };

export default function Layout() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="home">
      <header className="home-nav">
        <div className="home-nav-in">
          <Link className="brand home-brand" to="/"><HeartPulse size={26} /><span>Medi<em>Care</em></span></Link>
          <button className="home-burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
          <nav className={'home-links' + (menu ? ' open' : '')}>
            {NAV[user.role].map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end onClick={() => setMenu(false)} title={label} aria-label={label} className={({ isActive }) => 'home-link' + (isActive ? ' active' : '')}>{Icon ? <Icon size={20} /> : label}</NavLink>
            ))}
            <span className="who">{user.name} ({ROLE[user.role]})</span>
            <button className="btn ghost" onClick={logout}><LogOut size={17} />Se déconnecter</button>
          </nav>
        </div>
      </header>
      <main className="main app-main"><Outlet /></main>
    </div>
  );
}
