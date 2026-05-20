import axios from 'axios'

const BASE = '/api'

export const api = axios.create({
  baseURL: BASE,
  headers: { 'Content-Type': 'application/json' },
})

// --- Types ---

export interface ScanOptions {
  discovery_methods?: string[]
  os_detection?: boolean
  check_login?: boolean
  check_default_creds?: boolean
}

export interface Scan {
  id: number
  subnet: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped'
  options: ScanOptions
  created_at: string
  completed_at: string | null
  host_count: number
  error: string | null
  hosts?: Host[]
}

export interface Port {
  id: number
  host_id: number
  port: number
  protocol: string
  state: string
  service: string | null
  banner: string | null
  has_login_form: boolean
  default_creds_result: { success: boolean; username_tried?: string } | null
  screenshot: string | null
  is_https: boolean
}

export interface Host {
  id: number
  scan_id: number
  ip: string
  mac: string | null
  hostname: string | null
  vendor: string | null
  os_guess: string | null
  os_confidence: number | null
  response_time: number | null
  status: string
  ports: Port[]
  tags: string[]
  notes: string
}

export interface DiffResult {
  scan_a: Scan
  scan_b: Scan
  new: (Host & { diff_status: 'new' })[]
  removed: (Host & { diff_status: 'removed' })[]
  changed: (Host & { diff_status: 'changed'; diff_details: any })[]
  unchanged: (Host & { diff_status: 'unchanged' })[]
  summary: {
    new_count: number
    removed_count: number
    changed_count: number
    unchanged_count: number
  }
}

// --- API functions ---

export const scansApi = {
  list: () => api.get<Scan[]>('/scans/').then(r => r.data),
  get: (id: number) => api.get<Scan>(`/scans/${id}`).then(r => r.data),
  create: (subnet: string, options: ScanOptions) =>
    api.post<Scan>('/scans/', { subnet, ...options }).then(r => r.data),
  delete: (id: number) => api.delete(`/scans/${id}`).then(r => r.data),
  stop: (id: number) => api.post<Scan>(`/scans/${id}/stop`).then(r => r.data),
  diff: (scan_a_id: number, scan_b_id: number) =>
    api.post<DiffResult>('/scans/diff', { scan_a_id, scan_b_id }).then(r => r.data),
  triggerScreenshots: (id: number) =>
    api.post(`/scans/${id}/screenshots`).then(r => r.data),
}

export const hostsApi = {
  get: (id: number) => api.get<Host>(`/hosts/${id}`).then(r => r.data),
  updateTags: (id: number, tags: string[], notes: string) =>
    api.put(`/hosts/${id}/tags`, { tags, notes }).then(r => r.data),
  requestScreenshot: (hostId: number, portId: number) =>
    api.post(`/hosts/${hostId}/ports/${portId}/screenshot`).then(r => r.data),
}

export const exportApi = {
  csvUrl: (scanId: number) => `${BASE}/export/${scanId}/csv`,
  jsonUrl: (scanId: number) => `${BASE}/export/${scanId}/json`,
}
