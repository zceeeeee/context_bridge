import { NavLink } from 'react-router-dom'

const navItems = [
  { to: '/', label: 'Dashboard' },
  { to: '/library', label: 'Library' },
  { to: '/projects', label: 'Projects' },
  { to: '/memory', label: 'Memory' },
  { to: '/import', label: 'Import' },
  { to: '/settings', label: 'Settings' },
]

export default function Sidebar() {
  return (
    <aside
      style={{
        width: '240px',
        height: '100vh',
        position: 'fixed',
        left: 0,
        top: 0,
        backgroundColor: '#1a1a2e',
        color: '#fff',
        padding: '20px 0',
      }}
    >
      <div style={{ padding: '0 20px', marginBottom: '30px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: 'bold' }}>Context Bridge</h1>
      </div>
      <nav>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            style={({ isActive }) => ({
              display: 'block',
              padding: '12px 20px',
              color: isActive ? '#fff' : '#a0a0b0',
              backgroundColor: isActive ? '#16213e' : 'transparent',
              textDecoration: 'none',
              fontSize: '14px',
            })}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
