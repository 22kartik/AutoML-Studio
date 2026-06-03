import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Upload, Brain, BarChart3, Activity, Clock, Trophy, AlertTriangle,
  ArrowRight, TrendingUp, Database, Sparkles, Zap, CheckCircle2, XCircle
} from 'lucide-react'
import { getResults, getDriftLogs } from '../api/client'

export default function DashboardPage() {
  const navigate = useNavigate()
  const [runs, setRuns] = useState([])
  const [driftLogs, setDriftLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getResults(), getDriftLogs()])
      .then(([r, d]) => {
        setRuns(r.runs || [])
        setDriftLogs(d.logs || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const completed = runs.filter(r => r.status === 'completed')
  const failed = runs.filter(r => r.status === 'failed')
  const driftAlerts = driftLogs.filter(d => d.drift_detected)
  const latestRun = completed[0]
  const bestAccuracy = latestRun?.metrics?.accuracy || latestRun?.metrics?.r2

  const stats = [
    {
      label: 'Total Runs',
      value: runs.length,
      icon: BarChart3,
      color: 'var(--accent-violet)',
      cardClass: 'stat-card-violet',
      subtitle: `${completed.length} completed`,
    },
    {
      label: 'Best Score',
      value: bestAccuracy ? (bestAccuracy * 100).toFixed(1) + '%' : '—',
      icon: Trophy,
      color: 'var(--accent-emerald)',
      cardClass: 'stat-card-emerald',
      subtitle: latestRun?.best_model || 'No model yet',
    },
    {
      label: 'Drift Alerts',
      value: driftAlerts.length,
      icon: AlertTriangle,
      color: 'var(--accent-rose)',
      cardClass: 'stat-card-rose',
      subtitle: `${driftLogs.length} total checks`,
    },
    {
      label: 'Datasets',
      value: new Set(runs.map(r => r.dataset_id)).size || 0,
      icon: Database,
      color: 'var(--accent-blue)',
      cardClass: 'stat-card-blue',
      subtitle: 'Unique datasets',
    },
  ]

  const quickActions = [
    { label: 'Upload Dataset', icon: Upload, path: '/upload', gradient: 'var(--gradient-primary)' },
    { label: 'View Results', icon: BarChart3, path: '/results', gradient: 'var(--gradient-success)' },
    { label: 'Check Drift', icon: Activity, path: '/drift', gradient: 'var(--gradient-warm)' },
    { label: 'View History', icon: Clock, path: '/history', gradient: 'linear-gradient(135deg, #6366f1, #8b5cf6)' },
  ]

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ width: 36, height: 36, margin: '0 auto 16px' }} />
          <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1200px' }}>
      {/* Hero Header */}
      <div style={{ marginBottom: '36px', position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '10px' }}>
          <Sparkles size={20} style={{ color: 'var(--accent-violet)' }} />
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent-violet)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Dashboard
          </span>
        </div>
        <h1 style={{ fontSize: '34px', fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.2, marginBottom: '10px' }}>
          Welcome to <span className="gradient-text">AutoML Studio</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '16px', maxWidth: '600px', lineHeight: 1.6 }}>
          Multi-Agent Explainable AutoML with Data Drift Detection. Upload data, train models, and monitor performance — all in one place.
        </p>
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '28px' }}>
        {stats.map((stat, idx) => (
          <div
            key={stat.label}
            className={`stat-card ${stat.cardClass} animate-fade-in-scale stagger-${idx + 1}`}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '12px',
                background: `${stat.color}15`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <stat.icon size={20} style={{ color: stat.color }} />
              </div>
            </div>
            <p className="animate-count" style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}>
              {stat.value}
            </p>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px', fontWeight: 500 }}>
              {stat.label}
            </p>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px', opacity: 0.7 }}>
              {stat.subtitle}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div style={{ marginBottom: '28px' }}>
        <p className="section-label">Quick Actions</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
          {quickActions.map(({ label, icon: Icon, path, gradient }) => (
            <button
              key={label}
              onClick={() => navigate(path)}
              className="glass-card"
              style={{
                padding: '18px 20px',
                cursor: 'pointer',
                border: '1px solid var(--border-subtle)',
                textAlign: 'left',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
              }}
            >
              <div style={{
                width: '36px', height: '36px', borderRadius: '10px',
                background: gradient,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '12px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
              }}>
                <Icon size={18} color="#fff" />
              </div>
              <p style={{ fontSize: '14px', fontWeight: 600, marginBottom: '2px' }}>{label}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--accent-violet)' }}>
                <span>Open</span>
                <ArrowRight size={12} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Recent Training Runs */}
        <div className="glass-card-static" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Brain size={18} style={{ color: 'var(--accent-violet)' }} />
              <h3 style={{ fontSize: '14px', fontWeight: 700 }}>Recent Training Runs</h3>
            </div>
            <button
              className="btn-ghost"
              onClick={() => navigate('/results')}
              style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              View All <ArrowRight size={12} />
            </button>
          </div>

          {runs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 20px' }}>
              <Brain size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 10px', opacity: 0.5 }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No training runs yet</p>
              <button className="btn-primary" onClick={() => navigate('/upload')} style={{ marginTop: '12px', padding: '8px 18px', fontSize: '13px' }}>
                <Upload size={14} /> Upload Data
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {runs.slice(0, 5).map(run => (
                <div
                  key={run.id}
                  onClick={() => navigate(`/results/${run.id}`)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.05)'
                    e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.15)'
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.02)'
                    e.currentTarget.style.borderColor = 'transparent'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {run.status === 'completed' ? (
                      <CheckCircle2 size={16} style={{ color: 'var(--accent-emerald)' }} />
                    ) : run.status === 'failed' ? (
                      <XCircle size={16} style={{ color: 'var(--accent-rose)' }} />
                    ) : (
                      <div className="spinner" style={{ width: 16, height: 16 }} />
                    )}
                    <div>
                      <p style={{ fontSize: '13px', fontWeight: 600 }}>
                        Run #{run.id} — {run.dataset_name}
                      </p>
                      <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {run.best_model || '—'} • {run.task_type || '—'}
                      </p>
                    </div>
                  </div>
                  <span className={`badge badge-${run.status === 'completed' ? 'success' : run.status === 'failed' ? 'danger' : 'warning'}`}>
                    {run.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Drift Detection Log */}
        <div className="glass-card-static" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Activity size={18} style={{ color: 'var(--accent-cyan)' }} />
              <h3 style={{ fontSize: '14px', fontWeight: 700 }}>Drift Detection Log</h3>
            </div>
            <button
              className="btn-ghost"
              onClick={() => navigate('/drift')}
              style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              View All <ArrowRight size={12} />
            </button>
          </div>

          {driftLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 20px' }}>
              <Activity size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 10px', opacity: 0.5 }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No drift checks yet</p>
              <button className="btn-primary" onClick={() => navigate('/drift')} style={{ marginTop: '12px', padding: '8px 18px', fontSize: '13px' }}>
                <Activity size={14} /> Check Drift
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {driftLogs.slice(0, 5).map(log => (
                <div
                  key={log.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: log.drift_detected ? 'rgba(244, 63, 94, 0.04)' : 'rgba(255,255,255,0.02)',
                    border: log.drift_detected ? '1px solid rgba(244, 63, 94, 0.1)' : '1px solid transparent',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {log.drift_detected ? (
                      <AlertTriangle size={16} style={{ color: 'var(--accent-rose)' }} />
                    ) : (
                      <CheckCircle2 size={16} style={{ color: 'var(--accent-emerald)' }} />
                    )}
                    <div>
                      <p style={{ fontSize: '13px', fontWeight: 500 }}>{log.dataset_name}</p>
                      <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {log.details?.drift_percentage?.toFixed(1)}% drift • {log.created_at ? new Date(log.created_at).toLocaleDateString() : ''}
                      </p>
                    </div>
                  </div>
                  <span className={`badge ${log.drift_detected ? 'badge-danger' : 'badge-success'}`}>
                    {log.drift_detected ? 'Drifted' : 'Clean'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* System Info */}
      <div className="glass-card-static" style={{
        padding: '20px 24px',
        marginTop: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Zap size={18} style={{ color: 'var(--accent-amber)' }} />
          <div>
            <p style={{ fontSize: '13px', fontWeight: 600 }}>System Status</p>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Backend: FastAPI + SQLite • Frontend: React + Vite • ML: scikit-learn + XGBoost + SHAP
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="dot-pulse dot-success" />
          <span style={{ fontSize: '12px', color: 'var(--accent-emerald)', fontWeight: 600 }}>All Systems Online</span>
        </div>
      </div>
    </div>
  )
}
