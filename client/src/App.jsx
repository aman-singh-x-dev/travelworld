import { useEffect } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CompareProvider } from './context/CompareContext';
import { ThemeProvider } from './context/ThemeContext';
import HealthBanner from './components/HealthBanner';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CompareModal from './components/CompareModal';
import AdminLayout from './components/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Tours from './pages/Tours';
import TourDetails from './pages/TourDetails';
import Bookings from './pages/Bookings';
import Profile from './pages/Profile';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminPortal from './pages/AdminPortal';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell() {
  const location = useLocation();
  const isAdminArea = location.pathname.startsWith('/admin');

  if (isAdminArea) {
    return (
      <>
        <HealthBanner />
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <AdminLayout>
                  <AdminPortal />
                </AdminLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/tours"
            element={<Navigate to="/admin?tab=tours" replace />}
          />
          <Route path="/admin/login" element={<Navigate to="/login" replace />} />
          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <HealthBanner />
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tours" element={<Tours />} />
          <Route path="/tours/:id" element={<TourDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute>
                <Bookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={
              <div className="mx-auto max-w-2xl px-5 py-20 text-center">
                <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  404 · PAGE NOT FOUND
                </p>
                <h1 className="mt-2 font-editorial text-[34px] font-normal text-[var(--ink-primary)]">
                  This route is off the map
                </h1>
                <p className="mt-2 text-[15px] text-[var(--ink-secondary)]">
                  The page you requested does not exist or has moved.
                </p>
                <Link
                  to="/tours"
                  className="mt-6 inline-block rounded bg-[var(--accent-primary)] px-5 py-2.5 text-[14px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)]"
                >
                  Explore departures
                </Link>
              </div>
            }
          />
        </Routes>
      </main>
      <Footer />
      <CompareModal />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CompareProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppShell />
          </BrowserRouter>
        </CompareProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
