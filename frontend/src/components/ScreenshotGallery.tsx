import { useState } from 'react'
import { Camera, ZoomIn } from 'lucide-react'
import { Host, Port } from '@/lib/api'

interface Props {
  hosts: Host[]
  onSelectHost: (host: Host) => void
}

export default function ScreenshotGallery({ hosts, onSelectHost }: Props) {
  const [zoomedImg, setZoomedImg] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  const items: { host: Host; port: Port }[] = []
  for (const host of hosts) {
    for (const port of host.ports) {
      if (port.screenshot && port.state === 'open') {
        items.push({ host, port })
      }
    }
  }

  const filtered = filter
    ? items.filter(({ host }) =>
        host.ip.includes(filter) ||
        (host.vendor || '').toLowerCase().includes(filter.toLowerCase())
      )
    : items

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
        <Camera className="h-16 w-16 opacity-20" />
        <p className="text-sm">No screenshots yet.</p>
        <p className="text-xs text-muted-foreground/60">Use "Capture screenshots" in the Table tab to generate them.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 p-4 border-b border-border">
        <input
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter by IP or vendor…"
          className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary w-56"
        />
        <span className="text-sm text-muted-foreground">{filtered.length} screenshots</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map(({ host, port }) => (
            <div
              key={`${host.id}-${port.id}`}
              className="group relative bg-secondary rounded-lg overflow-hidden border border-border hover:border-primary transition-colors cursor-pointer"
              onClick={() => onSelectHost(host)}
            >
              <div className="relative">
                <img
                  src={`data:image/png;base64,${port.screenshot}`}
                  alt={`${host.ip}:${port.port}`}
                  className="w-full aspect-video object-cover"
                />
                <button
                  onClick={e => {
                    e.stopPropagation()
                    setZoomedImg(port.screenshot!)
                  }}
                  className="absolute top-2 right-2 p-1 rounded bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="p-2">
                <div className="font-mono text-xs text-sky-400">{host.ip}:{port.port}</div>
                {host.hostname && (
                  <div className="text-xs text-muted-foreground truncate">{host.hostname}</div>
                )}
                {port.service && (
                  <div className="text-xs text-muted-foreground/60 truncate">{port.service}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Zoom modal */}
      {zoomedImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setZoomedImg(null)}
        >
          <img
            src={`data:image/png;base64,${zoomedImg}`}
            alt="Zoomed screenshot"
            className="max-w-[90vw] max-h-[90vh] rounded-lg border border-border shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
