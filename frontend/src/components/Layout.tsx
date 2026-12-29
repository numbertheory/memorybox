import { Link, NavLink, Outlet } from 'react-router-dom';
import { Images, Moon, Search, Sun, Upload } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function Layout() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Images size={17} />
            </span>
            <span>MemoryBox</span>
          </Link>

          <nav className="nav-group" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Images size={16} />
              <span>Recent</span>
            </NavLink>
            <NavLink to="/search" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Search size={16} />
              <span>Search</span>
            </NavLink>
            <NavLink to="/upload" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Upload size={16} />
              <span>Upload</span>
            </NavLink>
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </nav>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
