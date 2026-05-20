import { useState, useMemo } from 'react'
import {
  ChevronUp, ChevronDown, ChevronsUpDown, Search, Eye, Camera, ShieldAlert, Globe
} from 'lucide-react'
import { Host, scansApi } from '@/lib/api'
import { osIcon } from '@/lib/utils'
import PreviewModal from './PreviewModal'

interface Props {
  hosts: Host[]
  onSelectHost: (host: Host) => void
  activeScanId: number | null
}

type SortKey = 'ip' | 'mac' | 'vendor' | 'hostname' | 'os_guess'
type SortDir = 'asc' | 'desc'

function ipToNum(ip: string) {
  return ip.split('.').reduce((acc, oct) => acc * 256 + parseInt(oct, 10), 0)
}

export default function DeviceTable({ hosts, onSelectHost, activeScanId }: Props) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('ip')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return hosts.filter(h =>
      h.ip.includes(q) ||
      (h.mac || '').toLowerCase().includes(q) ||
      (h.vendor || '').toLowerCase().includes(q) ||
      (h.hostname || '').toLowerCase().includes(q) ||
      (h.os_guess || '').toLowerCase().includes(q) ||
      h.tags.some(t => t.toLowerCase().includes(q))
    )
  }, [hosts, search])

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let av: string | number = (a as any)[sortKey] ?? ''
      let bv: string | number = (b as any)[sortKey] ?? ''
      if (sortKey === 'ip') { av = ipToNum(a.ip); bv = ipToNum(b.ip) }
      const cmp = av < bv ? -1 : av > bv ? 1 : 0
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [filtered, sortKey, sortDir])

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE)
  const paged = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="h-3 w-3 opacity-40" />
    return sortDir === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
  }

  function handleScreenshots() {
    if (activeScanId) scansApi.triggerScreenshots(activeScanId)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 p-4 border-b border-border">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="Filter hosts…"
            className="w-full pl-9 pr-3 py-1.5 bg-secondary border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length} hosts</span>
        <div className="flex-1" />
        {activeScanId && (
          <button
            onClick={handleScreenshots}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <Camera className="h-4 w-4" />
            Capture screenshots
          </button>
        )}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {hosts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
            <Globe className="h-12 w-12 opacity-20" />
            <p className="text-sm">No hosts discovered yet. Start a scan to begin.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card/80 backdrop-blur-sm border-b border-border z-10">
              <tr>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">
                  <button onClick={() => handleSort('ip')} className="flex items-center gap-1 hover:text-foreground">
                    IP <SortIcon col="ip" />
                  </button>
                </th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">
                  <button onClick={() => handleSort('mac')} className="flex items-center gap-1 hover:text-foreground">
                    MAC <SortIcon col="mac" />
                  </button>
                </th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">
                  <button onClick={() => handleSort('vendor')} className="flex items-center gap-1 hover:text-foreground">
                    Vendor <SortIcon col="vendor" />
                  </button>
                </th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">
                  <button onClick={() => handleSort('hostname')} className="flex items-center gap-1 hover:text-foreground">
                    Hostname <SortIcon col="hostname" />
                  </button>
                </th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">
                  <button onClick={() => handleSort('os_guess')} className="flex items-center gap-1 hover:text-foreground">
                    OS <SortIcon col="os_guess" />
                  </button>
                </th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Open Ports</th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Flags</th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Tags</th>
                <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map(host => {
                const openPorts = host.ports.filter(p => p.state === 'open')
                const hasLogin = host.ports.some(p => p.has_login_form)
                const credSuccess = host.ports.some(p => p.default_creds_result?.success)
                const firstHttpPort = openPorts.find(p => p.port === 80 || p.port === 8080 || p.port === 8000)
                const firstHttpsPort = openPorts.find(p => p.port === 443 || p.port === 8443)
                const previewPort = firstHttpPort || firstHttpsPort || openPorts[0]

                return (
                  <tr
                    key={host.id}
                    className="border-b border-border/50 hover:bg-secondary/30 transition-colors cursor-pointer"
                    onClick={() => onSelectHost(host)}
                  >
                    <td className="px-4 py-2.5 font-mono text-sky-400">{host.ip}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{host.mac || '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground text-xs max-w-[140px] truncate">{host.vendor || '—'}</td>
                    <td className="px-4 py-2.5 text-xs max-w-[160px] truncate">{host.hostname || '—'}</td>
                    <td className="px-4 py-2.5">
                      {host.os_guess ? (
                        <span title={host.os_guess} className="flex items-center gap-1 text-xs">
                          <span>{osIcon(host.os_guess)}</span>
                          <span className="text-muted-foreground truncate max-w-[120px]">{host.os_guess}</span>
                          {host.os_confidence && (
                            <span className="text-xs text-muted-foreground/60">({host.os_confidence}%)</span>
                          )}
                        </span>
                      ) : <span className="text-muted-foreground/40">—</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {openPorts.slice(0, 6).map(p => (
                          <span
                            key={p.id}
                            className="px-1.5 py-0.5 rounded text-xs font-mono bg-primary/10 text-primary border border-primary/20"
                          >
                            {p.port}
                          </span>
                        ))}
                        {openPorts.length > 6 && (
                          <span className="text-xs text-muted-foreground">+{openPorts.length - 6}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1.5">
                        {hasLogin && (
                          <span title="Login form detected" className="text-yellow-400">
                            <ShieldAlert className="h-4 w-4" />
                          </span>
                        )}
                        {credSuccess && (
                          <span title="Default credentials worked!" className="text-red-400 text-xs font-bold">CRED</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {host.tags.map(tag => (
                          <span key={tag} className="px-1.5 py-0.5 rounded text-xs bg-accent/20 text-accent-foreground border border-accent/30">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {previewPort && (
                          <button
                            title="Preview"
                            onClick={() => {
                              const scheme = previewPort.is_https ? 'https' : 'http'
                              setPreviewUrl(`${scheme}://${host.ip}:${previewPort.port}/`)
                            }}
                            className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 p-3 border-t border-border text-sm">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1 rounded border border-border hover:bg-secondary disabled:opacity-40 transition-colors"
          >
            Previous
          </button>
          <span className="text-muted-foreground">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1 rounded border border-border hover:bg-secondary disabled:opacity-40 transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {previewUrl && (
        <PreviewModal url={previewUrl} onClose={() => setPreviewUrl(null)} />
      )}
    </div>
  )
}
