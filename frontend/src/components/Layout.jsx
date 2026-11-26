import { Outlet } from 'react-router-dom';
import NavBar from './NavBar.jsx';

// The frame every page shares: navigation bar on top, the current page in the middle.
export default function Layout() {
  return (
    <div className="app">
      <NavBar />
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">HustleHub+ | INSY7314 POE</footer>
    </div>
  );
}
