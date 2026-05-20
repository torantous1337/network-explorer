import { useState } from 'react'
import {
  Play, Square, GitCompare, Download, ChevronDown, Wifi, WifiOff, Loader2, Trash2
} from 'lucide-react'
import { Scan, DiffResult, exportApi } from '@/lib/api'
import { useCreateScan, useStopScan, useDeleteScan, useDiffScans } from '@/hooks/useScan'
import { ScanProgress } from '@/hooks/useWebSocket'
import { formatDate, statusColor } from '@/lib/utils'

interface Props {
  scans: Scan[]
  activeScanId: number | null
  onScanSelect: (id: number) => void
  onScanCreated: (id: number) => void
  onDiffResult: (r: DiffResult) => void
  diffMode: boolean
  onDiffModeChange: (v: boolean) => void
  progress: ScanProgress | null
}

export default function ScanControl({
  scans,
  activeScanId,
  onScanSelect,
  onScanCreated,
  onDiffResult,
  diffMode,
  onDiffModeChange,
  progress,
}: Props) {
  const [subnet, setSubnet] = useState('192.168.1.0/24')
  const [osDetection, setOsDetection] = useState(false)
  const [checkLogin, setCheckLogin] = useState(true)
  const [checkCreds, setCheckCreds] = useState(false)
  const [diffA, setDiffA] = useState<number | ''>('')
  const [diffB, setDiffB] = useState<number | ''>('')
  const [showOptions, setShowOptions] = useState(false)

  const createScan = useCreateScan()
  const stopScan = useStopScan()
  const deleteScan = useDeleteScan()
  const diffScans = useDiffScans()

  const activeScan = scans.find(s => s.id === activeScanId)
  const isRunning = activeScan?.status === 'running' || activeScan?.status === 'pending'

  async function handleStart() {
    if (!subnet.trim()) return
    const scan = await createScan.mutateAsync({
      subnet,
      options: {
        os_detection: osDetection,
        check_login: checkLogin,
        check_default_creds: checkCreds,
      },
    })
    onScanCreated(scan.id)
  }

  async function handleStop() {
    if (activeScanId) await stopScan.mutateAsync(activeScanId)
  }

  async function handleDiff() {
    if (!diffA || !diffB) return
    const result = await diffScans.mutateAsync({ scanAId: Number(diffA), scanBId: Number(diffB) })
    onDiffResult(result)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Subnet input */}
      <input
        type="text"
        value={subnet}
        onChange={e => setSubnet(e.target.value)}
        placeholder="192.168.1.0/24"
        className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary w-44"
        disabled={isRunning}
      />

      {/* Options toggle */}
      <button
        onClick={() => setShowOptions(v => !v)}
        className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors text-sm border border-border"
        title="Scan options"
      >
        <ChevronDown className={`h-4 w-4 transition-transform ${showOptions ? 'rotate-180' : ''}`} />
      </button>

      {/* Start / Stop */}
      {!isRunning ? (
        <button
          onClick={handleStart}
          disabled={createScan.isPending}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {createScan.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Scan
        </button>
      ) : (
        <button
          onClick={handleStop}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-sm font-medium hover:opacity-90 transition-opacity"
        >
          <Square className="h-4 w-4" />
          Stop
        </button>
      )}

      {/* Progress */}
      {progress && progress.scan_id === activeScanId && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin text-primary" />
          <span>
            {progress.current}/{progress.total} — {progress.host}
          </span>
        </div>
      )}

      <div className="flex-1" />

      {/* History dropdown */}
      <select
        value={activeScanId ?? ''}
        onChange={e => onScanSelect(Number(e.target.value))}
        className="bg-secondary border border-border rounded-lg px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary max-w-[220px]"
      >
        <option value="">Select scan…</option>
        {scans.map(s => (
          <option key={s.id} value={s.id}>
            #{s.id} {s.subnet} — {s.status} ({s.host_count} hosts)
          </option>
        ))}
      </select>

      {/* Delete scan */}
      {activeScanId && !isRunning && (
        <button
          onClick={() => deleteScan.mutate(activeScanId)}
          className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors border border-border"
          title="Delete scan"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}

      {/* Export */}
      {activeScanId && (
        <>
          <a
            href={exportApi.csvUrl(activeScanId)}
            download
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <Download className="h-4 w-4" />
            CSV
          </a>
          <a
            href={exportApi.jsonUrl(activeScanId)}
            download
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <Download className="h-4 w-4" />
            JSON
          </a>
        </>
      )}

      {/* Diff toggle */}
      <button
        onClick={() => onDiffModeChange(!diffMode)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-sm transition-colors ${
          diffMode
            ? 'border-primary text-primary bg-primary/10'
            : 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary'
        }`}
      >
        <GitCompare className="h-4 w-4" />
        Diff
      </button>

      {/* Options panel (inline) */}
      {showOptions && (
        <div className="w-full flex flex-wrap gap-4 mt-1 p-3 bg-card rounded-lg border border-border text-sm">
          <label className="flex items-center gap-2 text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={osDetection}
              onChange={e => setOsDetection(e.target.checked)}
              className="accent-primary"
            />
            OS detection (slow)
          </label>
          <label className="flex items-center gap-2 text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={checkLogin}
              onChange={e => setCheckLogin(e.target.checked)}
              className="accent-primary"
            />
            Detect login forms
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={checkCreds}
              onChange={e => setCheckCreds(e.target.checked)}
              className="accent-primary"
            />
            <span className="text-destructive font-medium">Try default credentials</span>
            <span className="text-xs text-muted-foreground">(max 3 attempts)</span>
          </label>
        </div>
      )}

      {/* Diff panel (inline) */}
      {diffMode && (
        <div className="w-full flex flex-wrap items-center gap-2 mt-1 p-3 bg-card rounded-lg border border-border text-sm">
          <span className="text-muted-foreground">Compare:</span>
          <select
            value={diffA}
            onChange={e => setDiffA(Number(e.target.value) || '')}
            className="bg-secondary border border-border rounded px-2 py-1 text-foreground focus:outline-none"
          >
            <option value="">Scan A…</option>
            {scans.filter(s => s.status === 'completed').map(s => (
              <option key={s.id} value={s.id}>#{s.id} {s.subnet}</option>
            ))}
          </select>
          <span className="text-muted-foreground">vs</span>
          <select
            value={diffB}
            onChange={e => setDiffB(Number(e.target.value) || '')}
            className="bg-secondary border border-border rounded px-2 py-1 text-foreground focus:outline-none"
          >
            <option value="">Scan B…</option>
            {scans.filter(s => s.status === 'completed').map(s => (
              <option key={s.id} value={s.id}>#{s.id} {s.subnet}</option>
            ))}
          </select>
          <button
            onClick={handleDiff}
            disabled={!diffA || !diffB || diffScans.isPending}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {diffScans.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitCompare className="h-4 w-4" />}
            Compare
          </button>
        </div>
      )}
    </div>
  )
}
