import { Link, NavLink, Outlet } from 'react-router-dom';
import { Images, Moon, Search, Settings, Sun, Upload } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

export function Layout() {
  const { activeTheme, toggleLightDark } = useSettings();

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
            <NavLink to="/settings" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Settings size={16} />
              <span>Settings</span>
            </NavLink>
            <button
              type="button"
              className="theme-toggle"
              onClick={() => void toggleLightDark()}
              aria-label={`Switch to ${activeTheme.mode === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${activeTheme.mode === 'light' ? 'dark' : 'light'} theme (current: ${activeTheme.name})`}
            >
              {activeTheme.mode === 'light' ? <Moon size={16} /> : <Sun size={16} />}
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
