import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Lightbulb, ArrowLeft, Sparkles } from 'lucide-react'
import { getResultDetail } from '../api/client'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

export default function ExplainPage() {
  const { runId } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getResultDetail(runId).then(d => { setData(d); setLoading(false) })
  }, [runId])

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="spinner" style={{ width: 36, height: 36 }} />
      </div>
    )
  }

  if (!data || data.error) {
    return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--accent-rose)' }}>{data?.error || 'Not found'}</div>
  }

  const importance = data.feature_importance || {}
  const sorted = Object.entries(importance).sort((a, b) => b[1] - a[1])
  const topN = sorted.slice(0, 15)
  const maxVal = topN.length > 0 ? topN[0][1] : 1

  const chartData = topN.map(([name, val]) => ({
    name: name.length > 22 ? name.substring(0, 22) + '…' : name,
    fullName: name,
    value: val,
  }))

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1000px' }}>
      {/* Header */}
      <div style={{ marginBottom: '32px' }}>
        <button className="btn-ghost" onClick={() => navigate(`/results/${runId}`)} style={{ marginBottom: '8px', padding: '6px 0' }}>
          <ArrowLeft size={14} /> Back to results
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <Lightbulb size={18} style={{ color: 'var(--accent-amber)' }} />
          <span className="section-label" style={{ margin: 0 }}>Explainability</span>
        </div>
        <h1 style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.04em', marginBottom: '8px' }}>
          Model <span className="gradient-text">Explainability</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          Run #{runId} — {data.best_model} — {data.shap_summary?.method || 'SHAP'} analysis
        </p>
      </div>

      {/* Summary Card */}
      <div className="stat-card stat-card-amber" style={{
        padding: '24px', marginBottom: '24px',
        background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.04), rgba(59, 130, 246, 0.03))',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '12px' }}>
          <div style={{
            width: '40px', height: '40px', borderRadius: '10px',
            background: 'rgba(245, 158, 11, 0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Sparkles size={20} style={{ color: 'var(--accent-amber)' }} />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 700 }}>AI Explanation Insight</h3>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.65, whiteSpace: 'pre-line' }}>
              {data.shap_summary?.summary || `The model relies most heavily on ${topN[0]?.[0] || '—'} and ${topN[1]?.[0] || '—'} for its predictions.`}
            </p>
          </div>
        </div>
      </div>

      {/* SHAP Bar Chart */}
      <div className="glass-card-static" style={{ padding: '28px', marginBottom: '24px' }}>
        <p className="section-label">Feature Importance (SHAP Values)</p>
        <ResponsiveContainer width="100%" height={Math.max(320, topN.length * 38)}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 110 }} barSize={20}>
            <XAxis type="number" tick={{ fill: '#5a6578', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} width={110} />
            <Tooltip
              contentStyle={{ background: '#12121a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', color: '#f0f2f8' }}
              formatter={(val) => [val.toFixed(6), 'SHAP']}
              labelFormatter={(l, payload) => payload[0]?.payload?.fullName || l}
            />
            <Bar dataKey="value" radius={[0, 8, 8, 0]}>
              {chartData.map((_, i) => (
                <Cell key={i} fill={`hsl(${260 - (i / topN.length) * 60}, 72%, ${55 + (i / topN.length) * 15}%)`} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Feature Rankings */}
      <div className="glass-card-static" style={{ padding: '28px' }}>
        <p className="section-label">Feature Rankings</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {sorted.map(([name, val], idx) => (
            <div key={name} style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              padding: '11px 16px', borderRadius: '10px',
              background: idx === 0 ? 'rgba(139, 92, 246, 0.05)' : 'transparent',
              transition: 'background 0.2s',
            }}>
              <span style={{
                width: '30px', height: '30px', borderRadius: '8px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '12px', fontWeight: 700,
                background: idx < 3 ? 'var(--gradient-primary)' : 'rgba(255,255,255,0.04)',
                color: idx < 3 ? '#fff' : 'var(--text-muted)',
                flexShrink: 0,
              }}>
                {idx + 1}
              </span>
              <span style={{ flex: 1, fontSize: '14px', fontWeight: idx < 3 ? 600 : 400 }}>{name}</span>
              <div className="progress-bar" style={{ width: '180px' }}>
                <div className="progress-bar-fill" style={{
                  width: `${(val / maxVal) * 100}%`,
                  background: idx < 3 ? 'var(--gradient-primary)' : 'rgba(139, 92, 246, 0.25)',
                }} />
              </div>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary)', minWidth: '80px', textAlign: 'right', fontFamily: 'monospace' }}>
                {val.toFixed(6)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
