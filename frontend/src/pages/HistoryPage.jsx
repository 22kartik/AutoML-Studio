import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, Trophy, BarChart3, Activity, FileText, Database } from 'lucide-react'
import { getResults, getDriftLogs } from '../api/client'

export default function HistoryPage() {
  const navigate = useNavigate()
  const [runs, setRuns] = useState([])
  const [driftLogs, setDriftLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('training')

  useEffect(() => {
    Promise.all([getResults(), getDriftLogs()]).then(([r, d]) => {
      setRuns(r.runs || [])
      setDriftLogs(d.logs || [])
      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="spinner" style={{ width: 36, height: 36 }} />
      </div>
    )
  }

  const stats = [
    { label: 'Total Runs', value: runs.length, icon: BarChart3, cls: 'stat-card-violet' },
    { label: 'Completed', value: runs.filter(r => r.status === 'completed').length, icon: Trophy, cls: 'stat-card-emerald' },
    { label: 'Failed', value: runs.filter(r => r.status === 'failed').length, icon: FileText, cls: 'stat-card-rose' },
    { label: 'Drift Checks', value: driftLogs.length, icon: Activity, cls: 'stat-card-blue' },
  ]

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1000px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <Database size={18} style={{ color: 'var(--accent-violet)' }} />
          <span className="section-label" style={{ margin: 0 }}>Database</span>
        </div>
        <h1 style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.04em', marginBottom: '8px' }}>
          Session <span className="gradient-text">History</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          All records stored in the SQLite database
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '28px' }}>
        {stats.map((s, idx) => (
          <div key={s.label} className={`stat-card ${s.cls} animate-fade-in-scale stagger-${idx+1}`}>
            <s.icon size={20} style={{ marginBottom: '10px', opacity: 0.7 }} />
            <p style={{ fontSize: '28px', fontWeight: 800 }}>{s.value}</p>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>
        {['training', 'drift'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '10px 24px', border: 'none', borderRadius: '10px 10px 0 0', cursor: 'pointer',
            background: tab === t ? 'rgba(139, 92, 246, 0.1)' : 'transparent',
            color: tab === t ? 'var(--accent-violet)' : 'var(--text-muted)',
            fontWeight: tab === t ? 600 : 400, fontSize: '13px',
            borderBottom: tab === t ? '2px solid var(--accent-violet)' : '2px solid transparent',
            transition: 'all 0.2s',
          }}>
            {t === 'training' ? 'Training Runs' : 'Drift Checks'}
          </button>
        ))}
      </div>

      {tab === 'training' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {runs.length === 0 ? (
            <div className="glass-card-static" style={{ padding: '48px', textAlign: 'center' }}>
              <Clock size={36} style={{ color: 'var(--text-muted)', margin: '0 auto 10px', opacity: 0.5 }} />
              <p style={{ color: 'var(--text-muted)' }}>No training history in database</p>
            </div>
          ) : runs.map(run => (
            <div key={run.id} className="glass-card" style={{ padding: '16px 22px', cursor: 'pointer' }} onClick={() => navigate(`/results/${run.id}`)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <p style={{ fontWeight: 600, fontSize: '14px' }}>Run #{run.id} — {run.dataset_name}</p>
                  <div style={{ display: 'flex', gap: '14px', marginTop: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                    <span>{run.task_type}</span>
                    <span>Best: {run.best_model || '—'}</span>
                    {run.metrics && <span>{run.task_type === 'classification' ? `Acc: ${run.metrics.accuracy}` : `R²: ${run.metrics.r2}`}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{run.created_at ? new Date(run.created_at).toLocaleDateString() : ''}</span>
                  <span className={`badge badge-${run.status === 'completed' ? 'success' : run.status === 'failed' ? 'danger' : 'warning'}`}>{run.status}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'drift' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {driftLogs.length === 0 ? (
            <div className="glass-card-static" style={{ padding: '48px', textAlign: 'center' }}>
              <Activity size={36} style={{ color: 'var(--text-muted)', margin: '0 auto 10px', opacity: 0.5 }} />
              <p style={{ color: 'var(--text-muted)' }}>No drift checks in database</p>
            </div>
          ) : driftLogs.map(log => (
            <div key={log.id} className="glass-card" style={{ padding: '16px 22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <p style={{ fontWeight: 600, fontSize: '14px' }}>Check #{log.id} — {log.dataset_name}</p>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {log.details?.drifted_features?.length || 0} features drifted • {log.details?.drift_percentage?.toFixed(1)}% rate
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.created_at ? new Date(log.created_at).toLocaleDateString() : ''}</span>
                  <span className={`badge ${log.drift_detected ? 'badge-danger' : 'badge-success'}`}>{log.drift_detected ? 'Drifted' : 'Clean'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
