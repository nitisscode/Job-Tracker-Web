import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useTheme } from '../theme/ThemeContext'

export function Layout() {
  const { user, logout } = useAuth()
  const { resolved, setPreference } = useTheme()

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="brand">JobTracker</div>
          <nav>
            <NavLink to="/">Dashboard</NavLink>
            <NavLink to="/jobs">Jobs</NavLink>
            <NavLink to="/profile">Profile</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
        </div>
        <div className="sidebar-footer">
          <p className="user-email" title={user?.email}>
            {user?.email}
          </p>
          <div className="sidebar-actions">
            <button
              type="button"
              className="ghost"
              onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
            >
              {resolved === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            <button type="button" className="ghost" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
