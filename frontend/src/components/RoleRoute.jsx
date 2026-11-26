import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Shows a friendly "Access denied" page to roles that cannot use a page. Like ProtectedRoute,
// this is for the user's benefit only: the API checks the role again on every request.
export default function RoleRoute({ roles }) {
  const { user } = useAuth();

  if (!user || !roles.includes(user.role)) {
    return (
      <div className="page">
        <h1>Access denied</h1>
        <p>Your account does not have access to this page.</p>
        <Link to="/gigs" className="btn">
          Back to gigs
        </Link>
      </div>
    );
  }
  return <Outlet />;
}
