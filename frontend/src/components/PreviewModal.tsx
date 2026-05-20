import { X, ExternalLink } from 'lucide-react'

interface Props {
  url: string
  onClose: () => void
}

export default function PreviewModal({ url, onClose }: Props) {
  const proxyUrl = `/api/proxy/?url=${encodeURIComponent(url)}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-[90vw] h-[85vh] bg-card border border-border rounded-xl flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/70" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
          </div>
          <span className="text-sm text-muted-foreground font-mono flex-1 truncate">{url}</span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* iframe */}
        <div className="flex-1 relative">
          <iframe
            src={proxyUrl}
            className="w-full h-full rounded-b-xl border-0"
            sandbox="allow-forms allow-scripts allow-same-origin allow-popups"
            title={`Preview: ${url}`}
          />
        </div>
      </div>
    </div>
  )
}
