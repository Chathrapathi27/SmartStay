import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import Layout from './components/Layout';
import { Loading, EmptyState } from './components/Feedback';
import { PropertyEditor } from './components/PropertyForm';
import Home from './pages/Home';
import SearchPage from './pages/SearchPage';
import OwnerDashboard from './pages/OwnerDashboard';
import PropertyDetails from './pages/PropertyDetails';
import ProfilePage from './pages/ProfilePage';
import RoommatesPage from './pages/RoommatesPage';
import Login from './pages/Login';
import Register from './pages/Register';
import Messages from "./pages/Messages";
import { FavoritesProvider } from './context/FavoritesContext';
import FavoritesPage from './pages/FavoritesPage';
import RoommateMatchesPage from './pages/RoommateMatchesPage';
import './App.css';

function Protected({ owner = false, children }) {
  const auth = useAuth();
  const location = useLocation();
  if (!auth.ready) return <Loading />;
  if (!auth.isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  if (owner && auth.user.role !== 'OWNER') return <EmptyState title="An owner account is required" />;
  return children;
}
function Dashboard() {
  const { user } = useAuth();
  return <Navigate to={user.role === 'OWNER' ? '/owner' : '/search'} replace />;
}
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FavoritesProvider>
          <Routes>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />

            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="search" element={<SearchPage />} />
              <Route path="properties/:id" element={<PropertyDetails />} />

              <Route
                path="dashboard"
                element={<Protected><Dashboard /></Protected>}
              />

              <Route
                path="owner"
                element={<Protected owner><OwnerDashboard /></Protected>}
              />

              <Route
                path="owner/properties/new"
                element={<Protected owner><PropertyEditor /></Protected>}
              />

              <Route
                path="owner/properties/:id/edit"
                element={<Protected owner><PropertyEditor /></Protected>}
              />

              {/* Existing roommate browsing page */}
              <Route
                path="roommates"
                element={<Protected><RoommatesPage /></Protected>}
              />

              {/* New roommate matching page */}
              <Route
                path="roommate-matches"
                element={<Protected><RoommateMatchesPage /></Protected>}
              />

              {/* New favorites page */}
              <Route
                path="favorites"
                element={<Protected><FavoritesPage /></Protected>}
              />

              <Route
                path="messages"
                element={<Protected><Messages /></Protected>}
              />

              <Route
                path="profile"
                element={<Protected><ProfilePage /></Protected>}
              />

              <Route
                path="*"
                element={<EmptyState title="Page not found" />}
              />
            </Route>
          </Routes>
        </FavoritesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}