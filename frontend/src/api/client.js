const API_BASE = '/api';

async function request(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options._timeout || 600000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { _timeout, headers: optHeaders, ...fetchOptions } = options;
    const headers = { ...optHeaders };
    
    // Default to JSON if not FormData
    if (fetchOptions.body && !(fetchOptions.body instanceof FormData)) {
      if (!headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    // Clean up undefined headers (important for FormData)
    Object.keys(headers).forEach(key => {
      if (headers[key] === undefined) {
        delete headers[key];
      }
    });

    const res = await fetch(`${API_BASE}${url}`, {
      headers,
      signal: controller.signal,
      ...fetchOptions,
    });
    
    clearTimeout(timeoutId);

    const contentType = res.headers.get('content-type');
    let data;

    if (contentType && contentType.includes('application/json')) {
      const text = await res.text();
      try {
        data = text ? JSON.parse(text) : null;
      } catch (e) {
        throw new Error('Failed to parse server response as JSON');
      }
    } else {
      data = await res.text();
    }

    if (!res.ok) {
      // Handle FastAPI validation errors (422) which use 'detail'
      if (res.status === 422 && data && data.detail) {
        const detail = Array.isArray(data.detail) 
          ? data.detail.map(d => `${d.loc.join('.')}: ${d.msg}`).join(', ')
          : JSON.stringify(data.detail);
        throw new Error(`Validation Error: ${detail}`);
      }
      
      const errorMsg = (data && data.error) || (data && typeof data === 'string' ? data : res.statusText);
      throw new Error(errorMsg || `Server error: ${res.status}`);
    }

    return data;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. The server may still be processing.');
    }
    if (error.message.includes('Failed to fetch')) {
      throw new Error('Could not connect to the backend server. Please ensure it is running.');
    }
    throw error;
  }
}

export async function uploadDataset(file) {
  const formData = new FormData();
  formData.append('file', file);
  
  // Custom request for FormData (remove Content-Type so browser sets boundary)
  return request('/upload-dataset', {
    method: 'POST',
    body: formData,
    headers: { 'Content-Type': undefined } // Let fetch handle it
  });
}

export async function trainModel(datasetId, targetColumn) {
  return request('/train', {
    method: 'POST',
    body: JSON.stringify({ dataset_id: datasetId, target_column: targetColumn }),
  });
}

export async function getResults() {
  return request('/results');
}

export async function getResultDetail(runId) {
  return request(`/results/${runId}`);
}

export async function predict(runId, data) {
  return request('/predict', {
    method: 'POST',
    body: JSON.stringify({ run_id: runId, data }),
  });
}

export async function checkDrift(file, datasetId, runId) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('dataset_id', datasetId);
  if (runId) formData.append('run_id', runId);
  
  return request('/check-drift', {
    method: 'POST',
    body: formData,
    headers: { 'Content-Type': undefined }
  });
}

export async function getDriftLogs() {
  return request('/drift-logs');
}

export async function downloadReport(runId) {
  return request(`/download-report/${runId}`);
}
