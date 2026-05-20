import { useRef, useEffect, useCallback } from 'react'
import ForceGraph2D from 'react-force-graph-2d'
import { Host } from '@/lib/api'

interface Props {
  hosts: Host[]
  onSelectHost: (host: Host) => void
}

interface GraphNode {
  id: string
  label: string
  host?: Host
  isGateway?: boolean
  color: string
  val: number
}

interface GraphLink {
  source: string
  target: string
}

function guessGateway(hosts: Host[]): string | null {
  // Try to find a .1 address (common gateway)
  for (const host of hosts) {
    if (host.ip.endsWith('.1') || host.ip.endsWith('.254')) return host.ip
  }
  return hosts.length > 0 ? hosts[0].ip : null
}

function vendorColor(vendor: string | null): string {
  if (!vendor) return '#64748b'
  const v = vendor.toLowerCase()
  if (v.includes('apple')) return '#6366f1'
  if (v.includes('microsoft')) return '#0ea5e9'
  if (v.includes('samsung')) return '#06b6d4'
  if (v.includes('cisco')) return '#10b981'
  if (v.includes('intel')) return '#8b5cf6'
  if (v.includes('raspberry')) return '#ec4899'
  if (v.includes('espressif') || v.includes('esp')) return '#f59e0b'
  return '#38bdf8'
}

export default function TopologyGraph({ hosts, onSelectHost }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)

  const gateway = guessGateway(hosts)

  const nodes: GraphNode[] = hosts.map(h => ({
    id: h.ip,
    label: h.hostname || h.ip,
    host: h,
    isGateway: h.ip === gateway,
    color: h.ip === gateway ? '#f59e0b' : vendorColor(h.vendor),
    val: h.ip === gateway ? 4 : h.ports.filter(p => p.state === 'open').length > 0 ? 2 : 1,
  }))

  const links: GraphLink[] = gateway
    ? hosts.filter(h => h.ip !== gateway).map(h => ({
        source: gateway,
        target: h.ip,
      }))
    : []

  const graphData = { nodes, links }

  const handleNodeClick = useCallback((node: any) => {
    if (node.host) onSelectHost(node.host)
  }, [onSelectHost])

  if (hosts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <p className="text-sm">No hosts to display. Run a scan first.</p>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="w-full h-full bg-background">
      <ForceGraph2D
        graphData={graphData}
        nodeId="id"
        nodeLabel={(node: any) => `${node.label}${node.host?.vendor ? `\n${node.host.vendor}` : ''}`}
        nodeColor={(node: any) => node.color}
        nodeVal={(node: any) => node.val * 4}
        linkColor={() => '#334155'}
        linkWidth={1}
        backgroundColor="transparent"
        onNodeClick={handleNodeClick}
        nodeCanvasObjectMode={() => 'after'}
        nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
          const label = node.host?.hostname || node.id
          const fontSize = Math.max(10 / globalScale, 8)
          ctx.font = `${fontSize}px monospace`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'top'
          ctx.fillStyle = 'rgba(226,232,240,0.85)'
          const r = (node.val || 1) * 4
          ctx.fillText(label, node.x, node.y + r + 2)
        }}
        width={containerRef.current?.clientWidth}
        height={containerRef.current?.clientHeight}
      />
      <div className="absolute bottom-4 left-4 text-xs text-muted-foreground bg-card/80 rounded-lg p-2 border border-border">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-3 h-3 rounded-full bg-yellow-400 inline-block" /> Gateway (assumed)
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-sky-400 inline-block" /> Host
        </div>
        <div className="mt-1 text-muted-foreground/60">Click a node to view details</div>
      </div>
    </div>
  )
}
