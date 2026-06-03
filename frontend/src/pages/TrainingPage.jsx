import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Brain, Play, CheckCircle2, XCircle, Loader2, Sparkles, ArrowRight, Zap } from 'lucide-react'
import { trainModel, getResultDetail } from '../api/client'

const PIPELINE_STEPS = [
  { name: 'Data Preprocessing', desc: 'Cleaning, encoding, and scaling data' },
  { name: 'Feature Engineering & Training', desc: 'Selecting features and training models' },
  { name: 'Hyperparameter Tuning', desc: 'Optimizing model parameters' },
  { name: 'Explainability Analysis', desc: 'SHAP-based feature importance' },
  { name: 'Evaluation & Selection', desc: 'Scoring and selecting best model' },
]

export default function TrainingPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const dataset = location.state?.dataset
  const [targetCol, setTargetCol] = useState('')
  const [training, setTraining] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (dataset?.columns) {
      const cols = Object.keys(dataset.columns)
      setTargetCol(cols[cols.length - 1])
    }
  }, [dataset])

  const startTraining = async () => {
    setTraining(true)
    setError(null)
    setResult(null)
    setCurrentStep(0)

    try {
      // 1. Start training (returns immediately)
      const initData = await trainModel(dataset.id, targetCol)
      
      if (initData.error) {
        throw new Error(initData.error)
      }

      const runId = initData.run_id
      let attempts = 0
      const maxAttempts = 300 // 15-25 minutes approx (5s interval)

      // 2. Poll for results
      const poll = async () => {
        try {
          const runDetail = await getResultDetail(runId)
          
          if (runDetail.status === 'completed') {
            setCurrentStep(PIPELINE_STEPS.length)
            setResult(runDetail)
            setTraining(false)
            return true
          } else if (runDetail.status === 'failed') {
            setError(runDetail.error_message || 'Training failed on server')
            setTraining(false)
            return true
          }
          
          // Increment visual step for UI feedback
          setCurrentStep(prev => prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev)
          
          return false
        } catch (err) {
          console.error('Polling error:', err)
          return false
        }
      }

      const pollInterval = setInterval(async () => {
        attempts++
        const done = await poll()
        if (done || attempts >= maxAttempts) {
          clearInterval(pollInterval)
          if (attempts >= maxAttempts && !done) {
            setError('Training is taking longer than expected. Please check the history page later.')
            setTraining(false)
          }
        }
      }, 5000)

    } catch (err) {
      setError(err.message)
      setTraining(false)
      setCurrentStep(-1)
    }
  }

  if (!dataset) {
    return (
      <div className="animate-fade-in" style={{ textAlign: 'center', padding: '100px 20px' }}>
        <div style={{
          width: '72px', height: '72px', borderRadius: '20px',
          background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(59, 130, 246, 0.08))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 20px',
        }}>
          <Brain size={32} style={{ color: 'var(--text-muted)' }} />
        </div>
        <h2 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '8px' }}>No Dataset Selected</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '15px' }}>Upload a dataset first to start training</p>
        <button className="btn-primary" onClick={() => navigate('/upload')}>Go to Upload</button>
      </div>
    )
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: '900px' }}>
      {/* Header */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <Brain size={18} style={{ color: 'var(--accent-violet)' }} />
          <span className="section-label" style={{ margin: 0 }}>Training</span>
        </div>
        <h1 style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.04em', marginBottom: '8px' }}>
          Model <span className="gradient-text">Training</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Configure and run the multi-agent AutoML pipeline
        </p>
      </div>

      {/* Dataset Info Card */}
      <div className="glass-card-static" style={{ padding: '22px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '10px',
              background: 'rgba(59, 130, 246, 0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Zap size={18} style={{ color: 'var(--accent-blue)' }} />
            </div>
            <div>
              <p style={{ fontSize: '15px', fontWeight: 600 }}>{dataset.filename}</p>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                {dataset.num_rows?.toLocaleString()} rows × {dataset.num_cols} columns
              </p>
            </div>
          </div>
          <span className="badge badge-success">Ready</span>
        </div>
      </div>

      {/* Target Column Selector */}
      <div className="glass-card-static" style={{ padding: '22px', marginBottom: '24px' }}>
        <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '10px' }}>
          🎯 Target Column (what to predict)
        </label>
        <select
          value={targetCol}
          onChange={e => setTargetCol(e.target.value)}
          disabled={training}
          id="target-select"
          className="input-field"
        >
          {dataset.columns && Object.keys(dataset.columns).map(col => (
            <option key={col} value={col} style={{ background: '#0c0c18', color: '#f0f2f8' }}>
              {col} ({dataset.columns[col]})
            </option>
          ))}
        </select>
      </div>

      {/* Start Training Button */}
      {!result && (
        <button
          className="btn-primary"
          onClick={startTraining}
          disabled={training || !targetCol}
          id="train-btn"
          style={{ marginBottom: '28px', padding: '14px 36px', fontSize: '15px' }}
        >
          {training
            ? <><div className="spinner" /> Pipeline Running...</>
            : <><Play size={18} /> Start Training Pipeline</>
          }
        </button>
      )}

      {/* Pipeline Progress */}
      {(training || currentStep >= PIPELINE_STEPS.length) && (
        <div className="glass-card-static animate-fade-in" style={{ padding: '28px', marginBottom: '24px' }}>
          <p className="section-label">Pipeline Progress</p>
          {/* Progress Bar */}
          <div className="progress-bar" style={{ marginBottom: '24px' }}>
            <div className="progress-bar-fill" style={{
              width: `${currentStep >= PIPELINE_STEPS.length ? 100 : (currentStep / PIPELINE_STEPS.length) * 100}%`
            }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {PIPELINE_STEPS.map((step, idx) => {
              const isActive = idx === currentStep
              const isDone = idx < currentStep || currentStep >= PIPELINE_STEPS.length
              return (
                <div
                  key={step.name}
                  className={isDone ? 'animate-fade-in' : ''}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '14px',
                    padding: '14px 18px', borderRadius: '12px',
                    background: isActive ? 'rgba(139, 92, 246, 0.06)' : isDone ? 'rgba(16, 185, 129, 0.03)' : 'transparent',
                    border: isActive ? '1px solid rgba(139, 92, 246, 0.15)' : '1px solid transparent',
                    transition: 'all 0.4s ease',
                  }}
                >
                  {isDone ? (
                    <CheckCircle2 size={20} style={{ color: 'var(--accent-emerald)', flexShrink: 0 }} />
                  ) : isActive ? (
                    <div className="spinner" style={{ flexShrink: 0 }} />
                  ) : (
                    <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid var(--border-subtle)', flexShrink: 0 }} />
                  )}
                  <div>
                    <span style={{
                      fontSize: '14px',
                      fontWeight: isActive ? 600 : isDone ? 500 : 400,
                      color: isDone ? 'var(--accent-emerald)' : isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}>
                      {step.name}
                    </span>
                    {isActive && (
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {step.desc}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="glass-card-static" style={{
          padding: '22px', marginTop: '16px',
          borderColor: 'rgba(244, 63, 94, 0.2)',
          background: 'rgba(244, 63, 94, 0.04)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            <XCircle size={20} style={{ color: 'var(--accent-rose)', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <p style={{ fontWeight: 600, color: '#fb7185', marginBottom: '4px' }}>Training Failed</p>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Success Result */}
      {result && (
        <div className="glass-card-static animate-fade-in-scale" style={{
          padding: '28px', marginTop: '16px',
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.04), rgba(139, 92, 246, 0.04))',
          borderColor: 'rgba(16, 185, 129, 0.15)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '12px',
              background: 'var(--gradient-success)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Sparkles size={20} color="#fff" />
            </div>
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Training Complete!</h3>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Best model: <strong style={{ color: 'var(--accent-violet)' }}>{result.best_model}</strong> ({result.task_type})
              </p>
            </div>
          </div>

          {/* Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '24px' }}>
            {result.best_metrics && Object.entries(result.best_metrics)
              .filter(([k]) => !k.startsWith('train_') && k !== 'overfit_gap' && k !== 'cv_std')
              .map(([key, val]) => (
                <div key={key} className="stat-card stat-card-violet" style={{ padding: '16px', textAlign: 'center' }}>
                  <p style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '6px' }}>
                    {key.replace(/_/g, ' ')}
                  </p>
                  <p style={{ fontSize: '22px', fontWeight: 800 }} className="gradient-text">
                    {val !== null ? val : 'N/A'}
                  </p>
                </div>
              ))}
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button className="btn-primary" onClick={() => navigate(`/results/${result.run_id}`)}>
              View Results <ArrowRight size={14} />
            </button>
            <button className="btn-secondary" onClick={() => navigate(`/explain/${result.run_id}`)}>
              <Sparkles size={14} /> Explanations
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
