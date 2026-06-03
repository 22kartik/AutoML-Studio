import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { BarChart3, Trophy, Download, ArrowLeft, Sparkles, Clock, TrendingUp } from 'lucide-react'
import { getResults, getResultDetail, downloadReport } from '../api/client'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Cell, LineChart, Line, Legend, PieChart, Pie,
  CartesianGrid, Area, AreaChart
} from 'recharts'

const COLORS = ['#8b5cf6','#3b82f6','#10b981','#f59e0b','#ec4899','#06b6d4','#f97316','#84cc16','#a855f7','#ef4444','#14b8a6']

export default function ResultsPage() {
  const { runId } = useParams()
  const navigate = useNavigate()
  const [runs, setRuns] = useState([])
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (runId) {
      getResultDetail(runId).then(d => { setDetail(d); setLoading(false) })
    } else {
      getResults().then(d => { setRuns(d.runs || []); setLoading(false) })
    }
  }, [runId])

  const handleDownload = async (id) => {
    const data = await downloadReport(id)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `report_run_${id}.json`; a.click()
  }

  if (loading) return (
    <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:'60vh' }}>
      <div style={{ textAlign:'center' }}>
        <div className="spinner" style={{ width:36, height:36, margin:'0 auto 16px' }} />
        <p style={{ color:'var(--text-muted)', fontSize:'14px' }}>Loading results...</p>
      </div>
    </div>
  )

  // ── List View ──
  if (!runId) return (
    <div className="animate-fade-in" style={{ maxWidth:'1000px' }}>
      <div style={{ marginBottom:'32px' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'12px', marginBottom:'8px' }}>
          <BarChart3 size={18} style={{ color:'var(--accent-violet)' }} />
          <span className="section-label" style={{ margin:0 }}>Results</span>
        </div>
        <h1 style={{ fontSize:'30px', fontWeight:800, letterSpacing:'-0.04em', marginBottom:'8px' }}>
          Training <span className="gradient-text">Results</span>
        </h1>
        <p style={{ color:'var(--text-secondary)', fontSize:'15px' }}>View and compare all training runs</p>
      </div>
      {runs.length === 0 ? (
        <div className="glass-card-static" style={{ padding:'60px', textAlign:'center' }}>
          <BarChart3 size={40} style={{ color:'var(--text-muted)', margin:'0 auto 14px', opacity:0.5 }} />
          <p style={{ color:'var(--text-muted)', fontSize:'15px' }}>No training runs yet</p>
          <button className="btn-primary" onClick={() => navigate('/upload')} style={{ marginTop:'16px' }}>Upload a Dataset</button>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
          {runs.map((run, idx) => (
            <div key={run.id} className={`glass-card animate-fade-in stagger-${Math.min(idx+1,5)}`}
              style={{ padding:'20px 24px', cursor:'pointer' }} onClick={() => navigate(`/results/${run.id}`)} id={`run-${run.id}`}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'14px' }}>
                  {run.status === 'completed' ? (
                    <div style={{ width:'36px', height:'36px', borderRadius:'10px', background:'rgba(16,185,129,0.1)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <Trophy size={18} style={{ color:'var(--accent-emerald)' }} />
                    </div>
                  ) : <div className="spinner" />}
                  <div>
                    <p style={{ fontWeight:600, fontSize:'15px' }}>Run #{run.id} — {run.dataset_name}</p>
                    <p style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'3px' }}>
                      {run.task_type} • Best: {run.best_model || '—'} • {run.created_at ? new Date(run.created_at).toLocaleString() : ''}
                    </p>
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:'12px' }}>
                  {run.metrics && (
                    <span style={{ fontSize:'18px', fontWeight:800 }} className="gradient-text">
                      {run.task_type === 'classification' ? `${(run.metrics.accuracy*100).toFixed(1)}%` : run.metrics.r2?.toFixed(4)}
                    </span>
                  )}
                  <span className={`badge badge-${run.status==='completed'?'success':run.status==='failed'?'danger':'warning'}`}>{run.status}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  // ── Detail View ──
  if (!detail || detail.error) return (
    <div className="animate-fade-in" style={{ textAlign:'center', padding:'80px' }}>
      <p style={{ color:'var(--accent-rose)' }}>{detail?.error || 'Run not found'}</p>
    </div>
  )

  const models = detail.all_models || {}
  const modelNames = Object.keys(models)
  const isCls = detail.task_type === 'classification'
  const primaryMetric = isCls ? 'accuracy' : 'r2'

  // Chart data builders
  const comparisonData = modelNames.map((name, i) => ({
    name: name.length > 12 ? name.substring(0,12)+'…' : name, fullName: name,
    value: models[name]?.metrics?.[primaryMetric] || 0,
    composite: models[name]?.composite_score || 0,
    fill: COLORS[i % COLORS.length],
  })).sort((a,b) => b.value - a.value)

  const overfitData = modelNames.map((name, i) => ({
    name: name.length > 12 ? name.substring(0,12)+'…' : name, fullName: name,
    overfit_gap: Math.abs(models[name]?.metrics?.overfit_gap || 0),
    cv_std: models[name]?.metrics?.cv_std || 0,
    fill: COLORS[i % COLORS.length],
  }))

  const compositeData = modelNames.map((name, i) => ({
    name: name.length > 12 ? name.substring(0,12)+'…' : name, fullName: name,
    performance: (models[name]?.perf_score || 0),
    overfit: (models[name]?.overfit_score || 0),
    stability: (models[name]?.stability_score || 0),
    composite: models[name]?.composite_score || 0,
  })).sort((a,b) => b.composite - a.composite)

  const radarAxes = isCls ? ['accuracy','f1_score','cv_mean'] : ['r2','cv_mean']
  const radarData = radarAxes.map(axis => {
    const point = { metric: axis.replace(/_/g,' ') }
    modelNames.forEach(name => { point[name] = Math.max(0, models[name]?.metrics?.[axis] || 0) })
    return point
  })

  const trainTimeData = modelNames.map((name, i) => ({
    name: name.length > 12 ? name.substring(0,12)+'…' : name,
    fullName: name,
    time: models[name]?.metrics?.train_time_sec || 0,
    fill: COLORS[i % COLORS.length],
  })).sort((a,b) => a.time - b.time)

  const featureImp = detail.feature_importance || detail.shap_summary?.feature_importance || {}
  const featureData = Object.entries(featureImp).slice(0, 15).map(([name, val], i) => ({
    name: name.length > 20 ? name.substring(0,20)+'…' : name,
    fullName: name, importance: parseFloat(val) || 0,
    fill: COLORS[i % COLORS.length],
  }))

  const ttStyle = { background:'#12121a', border:'1px solid rgba(255,255,255,0.08)', borderRadius:'10px', color:'#f0f2f8', boxShadow:'0 8px 24px rgba(0,0,0,0.4)', fontSize:'12px' }

  return (
    <div className="animate-fade-in" style={{ maxWidth:'1200px' }}>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:'32px' }}>
        <div>
          <button className="btn-ghost" onClick={() => navigate('/results')} style={{ marginBottom:'8px', padding:'6px 0' }}>
            <ArrowLeft size={14} /> Back to all runs
          </button>
          <h1 style={{ fontSize:'30px', fontWeight:800, letterSpacing:'-0.04em', marginBottom:'6px' }}>
            Run #{detail.id} <span className="gradient-text">Results</span>
          </h1>
          <p style={{ color:'var(--text-secondary)', fontSize:'14px' }}>
            {detail.dataset_name} • {detail.task_type} • {modelNames.length} models • {detail.created_at ? new Date(detail.created_at).toLocaleString() : ''}
          </p>
        </div>
        <div style={{ display:'flex', gap:'10px' }}>
          <button className="btn-secondary" onClick={() => handleDownload(detail.id)}><Download size={14} /> Report</button>
          <button className="btn-primary" onClick={() => navigate(`/explain/${detail.id}`)}><Sparkles size={14} /> Explanations</button>
        </div>
      </div>

      {/* Best Model Card */}
      <div className="stat-card stat-card-emerald" style={{ padding:'28px', marginBottom:'24px', background:'linear-gradient(135deg, rgba(16,185,129,0.05), rgba(139,92,246,0.03))' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'14px', marginBottom:'20px' }}>
          <div style={{ width:'44px', height:'44px', borderRadius:'12px', background:'var(--gradient-warm)', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <Trophy size={22} color="#fff" />
          </div>
          <div>
            <p style={{ fontSize:'11px', color:'var(--text-muted)', textTransform:'uppercase', fontWeight:700, letterSpacing:'0.1em' }}>Best Model</p>
            <p style={{ fontSize:'22px', fontWeight:800 }}>{detail.best_model}</p>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(110px, 1fr))', gap:'10px' }}>
          {detail.metrics && Object.entries(detail.metrics).filter(([k]) => k !== 'train_time_sec').map(([k, v]) => (
            <div key={k} style={{ textAlign:'center', padding:'12px', borderRadius:'10px', background:'rgba(255,255,255,0.03)', border:'1px solid var(--border-subtle)' }}>
              <p style={{ fontSize:'10px', color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:'4px' }}>{k.replace(/_/g,' ')}</p>
              <p style={{ fontSize:'18px', fontWeight:800 }} className="gradient-text">{v !== null ? v : 'N/A'}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Row 1: Primary Metric + Radar */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'20px', marginBottom:'20px' }}>
        <div className="glass-card-static" style={{ padding:'24px' }}>
          <p className="section-label">{isCls ? 'Accuracy' : 'R²'} — All Models</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={comparisonData} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="name" tick={{ fill:'#94a3b8', fontSize:10 }} axisLine={false} tickLine={false} angle={-25} textAnchor="end" height={60} />
              <YAxis tick={{ fill:'#5a6578', fontSize:11 }} axisLine={false} tickLine={false} domain={isCls ? [0,1] : ['auto','auto']} />
              <Tooltip contentStyle={ttStyle} formatter={(val) => [val.toFixed(4), primaryMetric]} labelFormatter={(l,p) => p[0]?.payload?.fullName || l} />
              <Bar dataKey="value" radius={[6,6,0,0]}>{comparisonData.map((e,i) => <Cell key={i} fill={e.fill} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card-static" style={{ padding:'24px' }}>
          <p className="section-label">Multi-Metric Radar</p>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="rgba(255,255,255,0.06)" />
              <PolarAngleAxis dataKey="metric" tick={{ fill:'#94a3b8', fontSize:11 }} />
              <PolarRadiusAxis tick={false} axisLine={false} domain={[0,1]} />
              {modelNames.map((name, i) => (
                <Radar key={name} name={name} dataKey={name} stroke={COLORS[i%COLORS.length]}
                  fill={COLORS[i%COLORS.length]} fillOpacity={0.08} strokeWidth={2} />
              ))}
              <Tooltip contentStyle={ttStyle} />
              <Legend wrapperStyle={{ fontSize:'10px', color:'#94a3b8' }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 2: Composite Score + Overfit/Stability */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'20px', marginBottom:'20px' }}>
        <div className="glass-card-static" style={{ padding:'24px' }}>
          <p className="section-label">Composite Score Breakdown</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={compositeData} layout="vertical" barSize={16}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis type="number" tick={{ fill:'#5a6578', fontSize:11 }} axisLine={false} tickLine={false} domain={[0,1]} />
              <YAxis type="category" dataKey="name" tick={{ fill:'#94a3b8', fontSize:10 }} axisLine={false} tickLine={false} width={100} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => v.toFixed(4)} labelFormatter={(l,p) => p[0]?.payload?.fullName || l} />
              <Bar dataKey="performance" stackId="a" fill="#8b5cf6" radius={[0,0,0,0]} name="Performance" />
              <Bar dataKey="overfit" stackId="a" fill="#10b981" name="Overfit Score" />
              <Bar dataKey="stability" stackId="a" fill="#3b82f6" radius={[0,4,4,0]} name="Stability" />
              <Legend wrapperStyle={{ fontSize:'11px' }} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card-static" style={{ padding:'24px' }}>
          <p className="section-label">Overfit Gap & CV Std</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={overfitData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="name" tick={{ fill:'#94a3b8', fontSize:10 }} axisLine={false} tickLine={false} angle={-25} textAnchor="end" height={60} />
              <YAxis tick={{ fill:'#5a6578', fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => v.toFixed(4)} labelFormatter={(l,p) => p[0]?.payload?.fullName || l} />
              <Bar dataKey="overfit_gap" fill="#f59e0b" radius={[6,6,0,0]} name="Overfit Gap" />
              <Bar dataKey="cv_std" fill="#ec4899" radius={[6,6,0,0]} name="CV Std Dev" />
              <Legend wrapperStyle={{ fontSize:'11px' }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 3: Feature Importance + Training Time */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'20px', marginBottom:'20px' }}>
        {featureData.length > 0 && (
          <div className="glass-card-static" style={{ padding:'24px' }}>
            <p className="section-label">Top Feature Importance (SHAP)</p>
            <ResponsiveContainer width="100%" height={Math.max(280, featureData.length * 28)}>
              <BarChart data={featureData} layout="vertical" barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis type="number" tick={{ fill:'#5a6578', fontSize:11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill:'#94a3b8', fontSize:10 }} axisLine={false} tickLine={false} width={120} />
                <Tooltip contentStyle={ttStyle} formatter={(v) => v.toFixed(6)} labelFormatter={(l,p) => p[0]?.payload?.fullName || l} />
                <Bar dataKey="importance" radius={[0,6,6,0]}>
                  {featureData.map((e,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="glass-card-static" style={{ padding:'24px' }}>
          <p className="section-label"><Clock size={14} style={{ display:'inline', marginRight:'6px' }} />Training Time (seconds)</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={trainTimeData} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="name" tick={{ fill:'#94a3b8', fontSize:10 }} axisLine={false} tickLine={false} angle={-25} textAnchor="end" height={60} />
              <YAxis tick={{ fill:'#5a6578', fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={ttStyle} formatter={(v) => [`${v}s`, 'Time']} labelFormatter={(l,p) => p[0]?.payload?.fullName || l} />
              <Bar dataKey="time" radius={[6,6,0,0]}>
                {trainTimeData.map((e,i) => <Cell key={i} fill={e.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* All Models Table */}
      <div className="glass-card-static" style={{ padding:'24px' }}>
        <p className="section-label">All Models Comparison</p>
        <div style={{ overflowX:'auto', borderRadius:'10px', border:'1px solid var(--border-subtle)' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                {isCls ? <><th>Accuracy</th><th>F1</th><th>ROC-AUC</th></> : <><th>RMSE</th><th>MAE</th><th>R²</th></>}
                <th>Overfit</th><th>CV Mean</th><th>CV Std</th><th>Composite</th><th></th>
              </tr>
            </thead>
            <tbody>
              {modelNames.sort((a,b) => (models[b].composite_score||0) - (models[a].composite_score||0)).map(name => {
                const m = models[name]; const isBest = m.is_best
                const cellColor = (val, best, metric) => {
                  if (val == null) return {}
                  const allVals = modelNames.map(n => models[n].metrics[metric]).filter(v => v != null)
                  const max = Math.max(...allVals); const min = Math.min(...allVals)
                  if (max === min) return {}
                  const ratio = best === 'high' ? (val - min)/(max - min) : (max - val)/(max - min)
                  const g = Math.round(80 + ratio * 100); const r = Math.round(180 - ratio * 100)
                  return { color: `rgb(${r},${g},120)`, fontWeight: ratio > 0.8 ? 700 : 400 }
                }
                return (
                  <tr key={name} style={isBest ? { background:'rgba(16,185,129,0.04)' } : {}}>
                    <td style={{ fontWeight:600, color: isBest ? 'var(--accent-emerald)' : 'var(--text-primary)', whiteSpace:'nowrap' }}>
                      {name} {isBest && '⭐'}
                    </td>
                    {isCls ? (<>
                      <td style={cellColor(m?.metrics?.accuracy, 'high', 'accuracy')}>{m?.metrics?.accuracy ?? 'N/A'}</td>
                      <td style={cellColor(m?.metrics?.f1_score, 'high', 'f1_score')}>{m?.metrics?.f1_score ?? 'N/A'}</td>
                      <td>{m?.metrics?.roc_auc ?? 'N/A'}</td>
                    </>) : (<>
                      <td style={cellColor(m?.metrics?.rmse, 'low', 'rmse')}>{m?.metrics?.rmse ?? 'N/A'}</td>
                      <td style={cellColor(m?.metrics?.mae, 'low', 'mae')}>{m?.metrics?.mae ?? 'N/A'}</td>
                      <td style={cellColor(m?.metrics?.r2, 'high', 'r2')}>{m?.metrics?.r2 ?? 'N/A'}</td>
                    </>)}
                    <td style={cellColor(Math.abs(m?.metrics?.overfit_gap||0), 'low', 'overfit_gap')}>{m?.metrics?.overfit_gap ?? 'N/A'}</td>
                    <td style={cellColor(m?.metrics?.cv_mean, 'high', 'cv_mean')}>{m?.metrics?.cv_mean ?? 'N/A'}</td>
                    <td>{m?.metrics?.cv_std ?? 'N/A'}</td>
                    <td style={{ fontWeight:700 }}>{m?.composite_score ?? 'N/A'}</td>
                    <td>{isBest && <span className="badge badge-success">Best</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
