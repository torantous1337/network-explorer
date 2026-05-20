import { useState, useEffect } from 'react'
import { X, Plus, Tag, FileText, Globe, Camera, Loader2 } from 'lucide-react'
import { Host, hostsApi } from '@/lib/api'
import { osIcon } from '@/lib/utils'
import PreviewModal from './PreviewModal'

interface Props {
  host: Host | null
  open: boolean
  onClose: () => void
  onUpdate: (host: Host) => void
}

export default function DeviceDrawer({ host, open, onClose, onUpdate }: Props) {
  const [tags, setTags] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [newTag, setNewTag] = useState('')
  const [saving, setSaving] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [screenshotLoading, setScreenshotLoading] = useState<number | null>(null)

  useEffect(() => {
    if (host) {
      setTags(host.tags || [])
      setNotes(host.notes || '')
    }
  }, [host])

  async function saveTags() {
    if (!host) return
    setSaving(true)
    try {
      await hostsApi.updateTags(host.id, tags, notes)
      onUpdate({ ...host, tags, notes })
    } finally {
      setSaving(false)
    }
  }

  function addTag() {
    const t = newTag.trim()
    if (t && !tags.includes(t)) setTags(prev => [...prev, t])
    setNewTag('')
  }

  async function captureScreenshot(portId: number) {
    if (!host) return
    setScreenshotLoading(portId)
    try {
      const result = await hostsApi.requestScreenshot(host.id, portId)
      if (result.screenshot) {
        const updatedPorts = host.ports.map(p =>
          p.id === portId ? { ...p, screenshot: result.screenshot } : p
        )
        onUpdate({ ...host, ports: updatedPorts })
      }
    } finally {
      setScreenshotLoading(null)
    }
  }

  if (!open || !host) return null

  const openPorts = host.ports.filter(p => p.state === 'open')

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="fixed right-0 top-0 bottom-0 z-50 w-[480px] bg-card border-l border-border flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <div>
            <div className="font-mono text-lg text-sky-400">{host.ip}</div>
            {host.mac && <div className="text-xs text-muted-foreground font-mono">{host.mac}</div>}
          </div>
          <div className="flex-1" />
          <button onClick={onClose} className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Basic info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Hostname</div>
              <div className="text-foreground">{host.hostname || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Vendor</div>
              <div className="text-foreground">{host.vendor || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">OS</div>
              <div className="flex items-center gap-1">
                <span>{osIcon(host.os_guess)}</span>
                <span className="text-foreground">{host.os_guess || '—'}</span>
                {host.os_confidence && <span className="text-xs text-muted-foreground">({host.os_confidence}%)</span>}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Status</div>
              <span className="text-emerald-400">● {host.status}</span>
            </div>
          </div>

          {/* Ports */}
          <div>
            <div className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Open Ports</div>
            {openPorts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open ports detected</p>
            ) : (
              <div className="space-y-2">
                {openPorts.map(port => {
                  const scheme = port.is_https ? 'https' : 'http'
                  const url = `${scheme}://${host.ip}:${port.port}/`
                  return (
                    <div key={port.id} className="bg-secondary/50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-primary font-medium">{port.port}/{port.protocol}</span>
                        {port.service && <span className="text-xs text-muted-foreground">{port.service}</span>}
                        {port.is_https && <span className="text-xs text-emerald-400 border border-emerald-400/30 rounded px-1">HTTPS</span>}
                        {port.has_login_form && <span className="text-xs text-yellow-400 border border-yellow-400/30 rounded px-1">Login</span>}
                        {port.default_creds_result?.success && (
                          <span className="text-xs text-red-400 border border-red-400/30 rounded px-1 font-bold">
                            CRED: {port.default_creds_result.username_tried}
                          </span>
                        )}
                      </div>
                      {port.banner && (
                        <div className="font-mono text-xs text-muted-foreground bg-background rounded p-2 break-all">
                          {port.banner}
                        </div>
                      )}
                      {port.screenshot && (
                        <img
                          src={`data:image/png;base64,${port.screenshot}`}
                          alt={`Screenshot of ${url}`}
                          className="w-full rounded border border-border cursor-zoom-in"
                        />
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => setPreviewUrl(url)}
                          className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Globe className="h-3 w-3" />
                          Preview
                        </button>
                        <button
                          onClick={() => captureScreenshot(port.id)}
                          disabled={screenshotLoading === port.id}
                          className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                        >
                          {screenshotLoading === port.id
                            ? <Loader2 className="h-3 w-3 animate-spin" />
                            : <Camera className="h-3 w-3" />}
                          Screenshot
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Tags */}
          <div>
            <div className="text-xs text-muted-foreground mb-2 uppercase tracking-wider flex items-center gap-1">
              <Tag className="h-3 w-3" />
              Tags
            </div>
            <div className="flex flex-wrap gap-1 mb-2">
              {tags.map(tag => (
                <span
                  key={tag}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-accent/20 text-accent-foreground border border-accent/30"
                >
                  {tag}
                  <button onClick={() => setTags(t => t.filter(x => x !== tag))} className="hover:text-destructive">×</button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newTag}
                onChange={e => setNewTag(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addTag()}
                placeholder="Add tag…"
                className="flex-1 bg-secondary border border-border rounded px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={addTag}
                className="p-1.5 rounded border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <div className="text-xs text-muted-foreground mb-2 uppercase tracking-wider flex items-center gap-1">
              <FileText className="h-3 w-3" />
              Notes
            </div>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Add notes about this device…"
              rows={4}
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border">
          <button
            onClick={saveTags}
            disabled={saving || !host.mac}
            className="w-full py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {host.mac ? 'Save tags & notes' : 'No MAC — cannot persist'}
          </button>
        </div>
      </div>

      {previewUrl && <PreviewModal url={previewUrl} onClose={() => setPreviewUrl(null)} />}
    </>
  )
}
