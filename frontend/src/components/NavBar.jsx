import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Shows only the links that make sense for the logged-in user's role. Hiding a link is not
// security on its own: the API still checks the role on every request.
export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        HustleHub+
      </Link>
      {user ? (
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/gigs">Gigs</NavLink>
          {user.role === 'freelancer' && <NavLink to="/freelancer/gigs">My gigs</NavLink>}
          <NavLink to="/bookings">Bookings</NavLink>
          <NavLink to="/transactions">Payments</NavLink>
          {user.role === 'freelancer' && <NavLink to="/freelancer/income">Income and tax</NavLink>}
          {user.role === 'admin' && <NavLink to="/admin/users">Users</NavLink>}
          <span className="nav-user">
            {user.username} ({user.role})
          </span>
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      ) : (
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/login">Log in</NavLink>
          <NavLink to="/register">Register</NavLink>
        </nav>
      )}
    </header>
  );
}
