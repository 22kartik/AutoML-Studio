import { useState, useEffect, useRef } from 'react'
import { Activity, Upload, AlertTriangle, CheckCircle2, Shield } from 'lucide-react'
import { checkDrift, getDriftLogs, getResults } from '../api/client'

export default function DriftPage() {
  const [runs, setRuns] = useState([])
  const [logs, setLogs] = useState([])
  const [selectedDatasetId, setSelectedDatasetId] = useState('')
  const [selectedRunId, setSelectedRunId] = useState('')
  const [file, setFile] = useState(null)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const fileRef = useRef()

  useEffect(() => {
    getResults().then(d => setRuns(d.runs || []))
    getDriftLogs().then(d => setLogs(d.logs || []))
  }, [])

  const handleCheck = async () => {
    if (!file || !selectedDatasetId) return
    setChecking(true); setError(null); setResult(null)
    try {
      const data = await checkDrift(file, parseInt(selectedDatasetId), selectedRunId ? parseInt(selectedRunId) : null)
      if (data.error) { setError(data.error); return }
      setResult(data)
      getDriftLogs().then(d => setLogs(d.logs || []))
    } catch (err) { setError(err.message) }
    finally { setChecking(false) }
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1000px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <Activity size={18} style={{ color: 'var(--accent-cyan)' }} />
          <span className="section-label" style={{ margin: 0 }}>Monitoring</span>
        </div>
        <h1 style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.04em', marginBottom: '8px' }}>
          Drift <span className="gradient-text">Monitor</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Upload new data to check for distributional drift against the training dataset
        </p>
      </div>

      <div className="glass-card-static" style={{ padding: '28px', marginBottom: '24px' }}>
        <p className="section-label">Configuration</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>Reference Run</label>
            <select value={selectedRunId} onChange={e => { setSelectedRunId(e.target.value); const r = runs.find(x => x.id === parseInt(e.target.value)); if(r) setSelectedDatasetId(String(r.dataset_id)) }} className="input-field" id="drift-run-select">
              <option value="" style={{ background: '#0c0c18' }}>Select run...</option>
              {runs.filter(r => r.status === 'completed').map(r => (
                <option key={r.id} value={r.id} style={{ background: '#0c0c18' }}>Run #{r.id} — {r.dataset_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '8px', display: 'block' }}>New Data</label>
            <div onClick={() => fileRef.current.click()} className="input-field" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', color: file ? 'var(--text-primary)' : 'var(--text-muted)' }}>
              <Upload size={16} /> {file ? file.name : 'Select CSV...'}
            </div>
            <input ref={fileRef} type="file" accept=".csv" hidden onChange={e => setFile(e.target.files[0])} />
          </div>
        </div>
        <button className="btn-primary" onClick={handleCheck} disabled={checking || !file || !selectedDatasetId} id="check-drift-btn">
          {checking ? <><div className="spinner" /> Analyzing...</> : <><Activity size={16} /> Check Drift</>}
        </button>
      </div>

      {error && <div style={{ marginBottom: '16px', padding: '14px 18px', background: 'rgba(244,63,94,0.06)', border: '1px solid rgba(244,63,94,0.15)', borderRadius: '12px', color: '#fb7185', fontSize: '14px' }}>{error}</div>}

      {result && (
        <div className="glass-card-static animate-fade-in-scale" style={{ padding: '28px', marginBottom: '24px', borderColor: result.drift_detected ? 'rgba(244,63,94,0.2)' : 'rgba(16,185,129,0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
            <div style={{ width: '50px', height: '50px', borderRadius: '14px', background: result.drift_detected ? 'var(--gradient-danger)' : 'var(--gradient-success)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {result.drift_detected ? <AlertTriangle size={24} color="#fff" /> : <Shield size={24} color="#fff" />}
            </div>
            <div>
              <h3 style={{ fontSize: '20px', fontWeight: 800, color: result.drift_detected ? '#fb7185' : '#34d399' }}>
                {result.drift_detected ? '⚠️ Drift Detected!' : '✅ No Drift'}
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{result.details?.drift_percentage?.toFixed(1)}% drifted • {result.details?.total_features_checked} checked</p>
            </div>
          </div>
          {result.details?.feature_details && Object.entries(result.details.feature_details).map(([feat, info]) => (
            <div key={feat} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 16px', borderRadius: '10px', background: info.drifted ? 'rgba(244,63,94,0.04)' : 'rgba(255,255,255,0.02)', border: info.drifted ? '1px solid rgba(244,63,94,0.1)' : '1px solid transparent', marginBottom: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {info.drifted ? <AlertTriangle size={15} style={{ color: 'var(--accent-rose)' }} /> : <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />}
                <span style={{ fontSize: '13px', fontWeight: info.drifted ? 600 : 400 }}>{feat}</span>
                <span className={`badge ${info.drifted ? 'badge-danger' : 'badge-success'}`}>{info.drifted ? 'DRIFTED' : 'OK'}</span>
              </div>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>p: {info.p_value?.toFixed(6)}</span>
            </div>
          ))}
        </div>
      )}

      {logs.length > 0 && (
        <div className="glass-card-static" style={{ padding: '28px' }}>
          <p className="section-label">Drift History (DB Records)</p>
          {logs.map(log => (
            <div key={log.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', marginBottom: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {log.drift_detected ? <AlertTriangle size={16} style={{ color: 'var(--accent-rose)' }} /> : <Shield size={16} style={{ color: 'var(--accent-emerald)' }} />}
                <span style={{ fontSize: '13px' }}>#{log.id} — {log.dataset_name}</span>
                <span className={`badge ${log.drift_detected ? 'badge-danger' : 'badge-success'}`}>{log.drift_detected ? 'Drift' : 'Clean'}</span>
              </div>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{log.created_at ? new Date(log.created_at).toLocaleString() : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
