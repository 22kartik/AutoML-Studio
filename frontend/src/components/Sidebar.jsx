import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Upload, Brain, BarChart3, Lightbulb, Activity, Clock, Sparkles } from 'lucide-react'

const links = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/upload', icon: Upload, label: 'Upload Dataset' },
  { to: '/training', icon: Brain, label: 'Training' },
  { to: '/results', icon: BarChart3, label: 'Results' },
  { to: '/drift', icon: Activity, label: 'Drift Monitor' },
  { to: '/history', icon: Clock, label: 'History' },
]

export default function Sidebar() {
  return (
    <aside style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '270px',
      height: '100vh',
      background: 'linear-gradient(180deg, var(--bg-secondary) 0%, rgba(10, 10, 20, 0.98) 100%)',
      borderRight: '1px solid var(--border-subtle)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 50,
      overflow: 'hidden',
    }}>
      {/* Background glow */}
      <div style={{
        position: 'absolute',
        top: '-60px',
        left: '-60px',
        width: '200px',
        height: '200px',
        background: 'radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Logo */}
      <div style={{
        padding: '28px 24px',
        borderBottom: '1px solid var(--border-subtle)',
        position: 'relative',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            background: 'var(--gradient-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 20px rgba(139, 92, 246, 0.3)',
            position: 'relative',
          }}>
            <Sparkles size={20} color="#fff" />
          </div>
          <div>
            <div style={{
              fontWeight: 800,
              fontSize: '17px',
              letterSpacing: '-0.03em',
              lineHeight: 1.2,
            }}>
              AutoML <span className="gradient-text">Studio</span>
            </div>
            <div style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              marginTop: '3px',
              letterSpacing: '0.02em',
            }}>
              Multi-Agent ML Pipeline
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ padding: '20px 14px', flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <p style={{
          fontSize: '10px',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.12em',
          color: 'var(--text-muted)',
          padding: '0 14px',
          marginBottom: '10px',
        }}>
          Navigation
        </p>
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '11px 16px',
              borderRadius: '12px',
              textDecoration: 'none',
              fontSize: '14px',
              fontWeight: isActive ? 600 : 400,
              color: isActive ? '#fff' : 'var(--text-secondary)',
              background: isActive
                ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.18), rgba(59, 130, 246, 0.1))'
                : 'transparent',
              borderLeft: isActive ? '3px solid var(--accent-violet)' : '3px solid transparent',
              transition: 'all 0.25s ease',
              position: 'relative',
            })}
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={18}
                  strokeWidth={isActive ? 2.5 : 1.8}
                  style={{ color: isActive ? 'var(--accent-violet)' : undefined }}
                />
                <span>{label}</span>
                {isActive && (
                  <div style={{
                    position: 'absolute',
                    right: '12px',
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: 'var(--accent-violet)',
                    boxShadow: '0 0 8px rgba(139, 92, 246, 0.6)',
                  }} />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div style={{
        padding: '18px 24px',
        borderTop: '1px solid var(--border-subtle)',
      }}>
        <div style={{
          padding: '14px 16px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.08), rgba(59, 130, 246, 0.05))',
          border: '1px solid rgba(139, 92, 246, 0.12)',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '6px',
          }}>
            <div className="dot-pulse dot-success" />
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-emerald)' }}>
              System Online
            </span>
          </div>
          <p style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
            AutoML v1.0 • SQLite DB Active
          </p>
        </div>
      </div>
    </aside>
  )
}
