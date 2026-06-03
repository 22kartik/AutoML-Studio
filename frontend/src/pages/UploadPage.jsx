import { useState, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, ArrowRight, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, FileSpreadsheet, Sparkles } from 'lucide-react'
import { uploadDataset } from '../api/client'

export default function UploadPage() {
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(50)
  const fileRef = useRef()
  const navigate = useNavigate()

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    const ext = f?.name.split('.').pop().toLowerCase()
    if (f && ['csv', 'xlsx', 'xls'].includes(ext)) setFile(f)
    else setError('Please upload a CSV or Excel (.xlsx, .xls) file')
  }

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      const data = await uploadDataset(file)
      if (data.error) { setError(data.error); return }
      setResult(data)
      setPage(1)
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const totalRows = result?.preview?.length || 0
  const showAll = rowsPerPage === 'all'
  const totalPages = showAll ? 1 : Math.max(1, Math.ceil(totalRows / rowsPerPage))
  const currentPage = Math.min(page, totalPages)

  const paginatedData = useMemo(() => {
    if (!result?.preview) return []
    if (showAll) return result.preview
    const start = (currentPage - 1) * rowsPerPage
    return result.preview.slice(start, start + rowsPerPage)
  }, [result, currentPage, rowsPerPage, showAll])

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1200px' }}>
      {/* Header */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <Upload size={18} style={{ color: 'var(--accent-violet)' }} />
          <span className="section-label" style={{ margin: 0 }}>Upload</span>
        </div>
        <h1 style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.04em', marginBottom: '8px' }}>
          Upload <span className="gradient-text">Dataset</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
          Upload a CSV or Excel file to start the automated machine learning pipeline
        </p>
      </div>

      {/* Upload Zone */}
      {!result && (
        <div
          className={`upload-zone ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current.click()}
          id="upload-zone"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            hidden
            onChange={(e) => setFile(e.target.files[0])}
          />
          <div style={{
            width: '64px', height: '64px', borderRadius: '16px',
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.12), rgba(59, 130, 246, 0.08))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px',
            border: '1px solid rgba(139, 92, 246, 0.2)',
          }}>
            {file ? <FileSpreadsheet size={28} style={{ color: 'var(--accent-emerald)' }} /> : <Upload size={28} style={{ color: 'var(--accent-violet)' }} />}
          </div>
          <p style={{ fontSize: '17px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>
            {file ? file.name : 'Drop your file here'}
          </p>
          <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
            {file
              ? `${(file.size / 1024).toFixed(1)} KB — ready to upload`
              : 'Supports CSV, XLSX, and XLS formats'}
          </p>
          {!file && (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '12px', opacity: 0.6 }}>
              or click here to browse files
            </p>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div style={{
          marginTop: '16px', padding: '14px 18px',
          background: 'rgba(244, 63, 94, 0.08)',
          border: '1px solid rgba(244, 63, 94, 0.2)',
          borderRadius: '12px',
          display: 'flex', alignItems: 'center', gap: '10px',
          color: '#fb7185', fontSize: '14px',
        }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* Upload Button */}
      {file && !result && (
        <div style={{ marginTop: '20px', display: 'flex', gap: '12px' }}>
          <button className="btn-primary" onClick={handleUpload} disabled={uploading} id="upload-btn">
            {uploading ? <><div className="spinner" /> Uploading...</> : <><Upload size={16} /> Upload Dataset</>}
          </button>
          <button className="btn-secondary" onClick={() => { setFile(null); setError(null) }}>Cancel</button>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="glass-card-static animate-fade-in" style={{ padding: '28px', marginTop: '24px' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                width: '44px', height: '44px', borderRadius: '12px',
                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(6, 182, 212, 0.1))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <CheckCircle2 size={22} style={{ color: 'var(--accent-emerald)' }} />
              </div>
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 700 }}>{result.filename}</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  <strong style={{ color: 'var(--accent-emerald)' }}>{result.num_rows.toLocaleString()}</strong> rows × <strong style={{ color: 'var(--accent-blue)' }}>{result.num_cols}</strong> columns — All data loaded ✓
                </p>
              </div>
            </div>
            <button className="btn-primary" onClick={() => navigate('/training', { state: { dataset: result } })} id="go-train-btn">
              Train Models <ArrowRight size={16} />
            </button>
          </div>

          {/* Columns */}
          <div style={{ marginBottom: '20px' }}>
            <p className="section-label">Columns</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {Object.entries(result.columns).map(([col, dtype]) => (
                <span key={col} className="badge badge-info" style={{ fontSize: '11px' }}>
                  {col} <span style={{ opacity: 0.5 }}>({dtype})</span>
                </span>
              ))}
            </div>
          </div>

          {/* Data Table */}
          {result.preview?.length > 0 && (
            <>
              {/* Controls */}
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                marginBottom: '12px', padding: '10px 16px', borderRadius: '10px',
                background: 'rgba(139, 92, 246, 0.04)', border: '1px solid rgba(139, 92, 246, 0.08)',
              }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Showing <strong style={{ color: 'var(--text-primary)' }}>
                    {showAll ? totalRows.toLocaleString() : `${((currentPage - 1) * rowsPerPage + 1).toLocaleString()}–${Math.min(currentPage * rowsPerPage, totalRows).toLocaleString()}`}
                  </strong> of <strong style={{ color: 'var(--accent-violet)' }}>{totalRows.toLocaleString()}</strong> rows
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Per page:</span>
                  <select
                    value={rowsPerPage}
                    onChange={e => { setRowsPerPage(e.target.value === 'all' ? 'all' : Number(e.target.value)); setPage(1) }}
                    className="input-field"
                    style={{ width: 'auto', padding: '5px 10px', fontSize: '12px' }}
                  >
                    {[25, 50, 100].map(n => <option key={n} value={n} style={{ background: '#1a1a2e' }}>{n}</option>)}
                    <option value="all" style={{ background: '#1a1a2e' }}>All</option>
                  </select>
                </div>
              </div>

              {/* Table */}
              <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid var(--border-subtle)', maxHeight: '500px', overflowY: 'auto' }}>
                <table className="data-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                    <tr>
                      <th style={{ width: '50px' }}>#</th>
                      {Object.keys(result.preview[0]).map(col => <th key={col}>{col}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedData.map((row, i) => (
                      <tr key={i}>
                        <td style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: 600 }}>
                          {showAll ? i + 1 : (currentPage - 1) * rowsPerPage + i + 1}
                        </td>
                        {Object.values(row).map((v, j) => <td key={j}>{String(v)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {!showAll && totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', marginTop: '14px' }}>
                  {[
                    { icon: ChevronsLeft, act: () => setPage(1), dis: currentPage === 1 },
                    { icon: ChevronLeft, act: () => setPage(p => Math.max(1, p - 1)), dis: currentPage === 1 },
                  ].map(({ icon: I, act, dis }, idx) => (
                    <button key={idx} className="btn-secondary" onClick={act} disabled={dis} style={{ padding: '6px 10px' }}>
                      <I size={14} />
                    </button>
                  ))}
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '0 10px' }}>
                    Page <strong style={{ color: 'var(--text-primary)' }}>{currentPage}</strong> / {totalPages}
                  </span>
                  {[
                    { icon: ChevronRight, act: () => setPage(p => Math.min(totalPages, p + 1)), dis: currentPage === totalPages },
                    { icon: ChevronsRight, act: () => setPage(totalPages), dis: currentPage === totalPages },
                  ].map(({ icon: I, act, dis }, idx) => (
                    <button key={idx} className="btn-secondary" onClick={act} disabled={dis} style={{ padding: '6px 10px' }}>
                      <I size={14} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
