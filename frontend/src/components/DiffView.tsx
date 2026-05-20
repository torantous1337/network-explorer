import { Host, DiffResult } from '@/lib/api'
import { diffStatusColor, formatDate, osIcon } from '@/lib/utils'
import { Plus, Minus, AlertTriangle, Minus as Same } from 'lucide-react'

interface Props {
  result: DiffResult
  onSelectHost: (host: Host) => void
}

function statusIcon(status: string) {
  switch (status) {
    case 'new': return <Plus className="h-4 w-4 text-emerald-400" />
    case 'removed': return <Minus className="h-4 w-4 text-red-400" />
    case 'changed': return <AlertTriangle className="h-4 w-4 text-yellow-400" />
    default: return null
  }
}

type DiffHost = Host & { diff_status: string; diff_details?: any }

export default function DiffView({ result, onSelectHost }: Props) {
  const allHosts: DiffHost[] = [
    ...result.new,
    ...result.removed,
    ...result.changed,
    ...result.unchanged,
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Summary bar */}
      <div className="flex items-center gap-6 px-6 py-3 border-b border-border text-sm">
        <div>
          <span className="text-muted-foreground">Scan A: </span>
          <span className="font-mono text-foreground">#{result.scan_a.id} {result.scan_a.subnet}</span>
          <span className="text-muted-foreground ml-2 text-xs">{formatDate(result.scan_a.created_at)}</span>
        </div>
        <span className="text-muted-foreground">vs</span>
        <div>
          <span className="text-muted-foreground">Scan B: </span>
          <span className="font-mono text-foreground">#{result.scan_b.id} {result.scan_b.subnet}</span>
          <span className="text-muted-foreground ml-2 text-xs">{formatDate(result.scan_b.created_at)}</span>
        </div>
        <div className="flex-1" />
        <span className="text-emerald-400">+{result.summary.new_count} new</span>
        <span className="text-red-400">-{result.summary.removed_count} removed</span>
        <span className="text-yellow-400">~{result.summary.changed_count} changed</span>
        <span className="text-muted-foreground">{result.summary.unchanged_count} unchanged</span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card/80 backdrop-blur-sm border-b border-border">
            <tr>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium w-8"></th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">IP</th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">MAC</th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Vendor</th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Hostname</th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">OS</th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Open Ports</th>
              <th className="text-left px-4 py-2.5 text-muted-foreground font-medium">Changes</th>
            </tr>
          </thead>
          <tbody>
            {allHosts.map(host => {
              const openPorts = host.ports.filter(p => p.state === 'open')
              const rowClass = diffStatusColor(host.diff_status)
              return (
                <tr
                  key={`${host.diff_status}-${host.id}`}
                  className={`border-b border-border/50 cursor-pointer hover:brightness-110 transition-all ${
                    host.diff_status !== 'unchanged' ? `border-l-2 ${rowClass}` : ''
                  }`}
                  onClick={() => onSelectHost(host)}
                >
                  <td className="px-4 py-2.5">{statusIcon(host.diff_status)}</td>
                  <td className="px-4 py-2.5 font-mono text-sky-400">{host.ip}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{host.mac || '—'}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{host.vendor || '—'}</td>
                  <td className="px-4 py-2.5 text-xs">{host.hostname || '—'}</td>
                  <td className="px-4 py-2.5 text-xs">
                    {host.os_guess ? `${osIcon(host.os_guess)} ${host.os_guess}` : '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {openPorts.slice(0, 5).map(p => (
                        <span key={p.id} className="px-1.5 py-0.5 rounded text-xs font-mono bg-primary/10 text-primary border border-primary/20">
                          {p.port}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {host.diff_status === 'changed' && host.diff_details && (
                      <div className="space-y-0.5">
                        {host.diff_details.added_ports?.length > 0 && (
                          <div className="text-emerald-400">+{host.diff_details.added_ports.join(', ')}</div>
                        )}
                        {host.diff_details.removed_ports?.length > 0 && (
                          <div className="text-red-400">-{host.diff_details.removed_ports.join(', ')}</div>
                        )}
                        {host.diff_details.ip_changed && (
                          <div className="text-yellow-400">IP: {host.diff_details.old_ip} → {host.ip}</div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
