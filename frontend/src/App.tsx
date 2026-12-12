import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Frame } from './components/Frame';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { EventsPage } from './pages/EventsPage';
import { BookingsPage } from './pages/BookingsPage';
import { AdminPage } from './pages/AdminPage';
import { useAuth } from './context/AuthContext';

function LandingRedirect() { const { user } = useAuth(); return <Navigate to={user ? '/events' : '/login'} replace/>; }
function NotFound() { return <div className="empty-state route-empty"><span className="empty-icon">404</span><h1>That page wandered off.</h1><p>Let's get you back to the good stuff.</p><a className="button button-primary" href="/events">Explore events</a></div>; }

export default function App() {
  return <BrowserRouter><AuthProvider><Routes><Route path="/" element={<LandingRedirect/>}/><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/><Route element={<ProtectedRoute/>}><Route element={<Frame/>}><Route path="/events" element={<EventsPage/>}/><Route path="/bookings" element={<BookingsPage/>}/><Route path="/admin" element={<ProtectedRoute role="ADMIN"/>}><Route index element={<AdminPage/>}/></Route></Route></Route><Route path="*" element={<NotFound/>}/></Routes></AuthProvider></BrowserRouter>;
}
