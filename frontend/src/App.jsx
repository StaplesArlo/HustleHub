import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RoleRoute from './components/RoleRoute.jsx';
import Admin from './pages/Admin.jsx';
import BookGig from './pages/BookGig.jsx';
import Bookings from './pages/Bookings.jsx';
import GigDetailPage from './pages/GigDetailPage.jsx';
import GigFormPage from './pages/GigFormPage.jsx';
import GigListPage from './pages/GigListPage.jsx';
import IncomePage from './pages/IncomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyGigsPage from './pages/MyGigsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import Register from './pages/Register.jsx';
import TransactionsPage from './pages/TransactionsPage.jsx';

// Every page of the app, the URL it lives at, and who may open it.
// ProtectedRoute: must be logged in. RoleRoute: must also have one of the listed roles.
// Pages: Register and Admin (Arlo), the gig pages (Atlegang), BookGig and Bookings (Khumo),
// Income and Payments (Leago). Log in is the shared LoginPage.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/gigs" replace />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<Register />} />

        <Route element={<ProtectedRoute />}>
          <Route path="gigs" element={<GigListPage />} />
          <Route path="gigs/:id" element={<GigDetailPage />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="transactions" element={<TransactionsPage />} />

          <Route element={<RoleRoute roles={['client']} />}>
            <Route path="gigs/:gigId/book" element={<BookGig />} />
          </Route>

          <Route element={<RoleRoute roles={['freelancer']} />}>
            <Route path="freelancer/gigs" element={<MyGigsPage />} />
            <Route path="freelancer/gigs/new" element={<GigFormPage />} />
            <Route path="freelancer/gigs/:id/edit" element={<GigFormPage />} />
            <Route path="freelancer/income" element={<IncomePage />} />
          </Route>

          <Route element={<RoleRoute roles={['admin']} />}>
            <Route path="admin/users" element={<Admin />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
