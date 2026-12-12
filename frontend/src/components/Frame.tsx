import { CalendarDays, Compass, LogOut, Ticket, WandSparkles } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Frame() {
  const { user, logout } = useAuth(); const navigate = useNavigate();
  const leave = () => { logout(); navigate('/login'); };
  return <div className="app-shell">
    <header className="topbar"><NavLink className="brand" to="/events"><span className="brand-mark"><WandSparkles size={20} /></span><span>evently<span className="brand-dot">.</span></span></NavLink>
      <nav className="main-nav" aria-label="Main navigation"><NavLink to="/events"><Compass size={16} /> Explore</NavLink><NavLink to="/bookings"><Ticket size={16} /> My tickets</NavLink>{user?.role === 'ADMIN' && <NavLink to="/admin"><CalendarDays size={16} /> Manage events</NavLink>}</nav>
      <div className="account-area"><div className="avatar" aria-hidden="true">{user?.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div><div className="account-copy"><strong>{user?.name}</strong><span>{user?.role === 'ADMIN' ? 'Event organizer' : 'Event explorer'}</span></div><button className="icon-button" onClick={leave} aria-label="Log out" title="Log out"><LogOut size={18} /></button></div>
    </header><main className="page-content"><Outlet /></main><footer className="footer"><span>Made for moments that stay with you.</span><span>© 2026 Evently</span></footer>
  </div>;
}
