import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Layout from './components/Layout'
import ScanControl from './components/ScanControl'
import DeviceTable from './components/DeviceTable'
import TopologyGraph from './components/TopologyGraph'
import ScreenshotGallery from './components/ScreenshotGallery'
import DiffView from './components/DiffView'
import DeviceDrawer from './components/DeviceDrawer'
import { useScanDetail, useScanList } from './hooks/useScan'
import { useWebSocket } from './hooks/useWebSocket'
import { Host, DiffResult } from './lib/api'

type Tab = 'table' | 'topology' | 'gallery' | 'diff'

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [activeTab, setActiveTab] = useState<Tab>('table')
  const [activeScanId, setActiveScanId] = useState<number | null>(null)
  const [diffMode, setDiffMode] = useState(false)
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null)
  const [selectedHost, setSelectedHost] = useState<Host | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [disclaimerAck, setDisclaimerAck] = useState(false)

  const { data: scans } = useScanList()
  const { data: activeScan } = useScanDetail(activeScanId)
  const { progress, lastComplete } = useWebSocket()
  const qc = useQueryClient()

  useEffect(() => {
    if (lastComplete) {
      qc.invalidateQueries({ queryKey: ['scans'] })
      qc.invalidateQueries({ queryKey: ['scan', lastComplete.scan_id] })
    }
  }, [lastComplete, qc])

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.remove('light')
    } else {
      document.documentElement.classList.add('light')
    }
  }, [theme])

  // Auto-select most recent completed scan
  useEffect(() => {
    if (!activeScanId && scans && scans.length > 0) {
      const completed = scans.find(s => s.status === 'completed')
      if (completed) setActiveScanId(completed.id)
    }
  }, [scans, activeScanId])

  const hosts = activeScan?.hosts ?? []

  function handleSelectHost(host: Host) {
    setSelectedHost(host)
    setDrawerOpen(true)
  }

  if (!disclaimerAck) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-card border border-border rounded-xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <span className="text-3xl">⚠️</span>
            <h1 className="text-xl font-bold text-foreground">Authorised Use Only</h1>
          </div>
          <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
            <p>
              <strong className="text-foreground">Network Explorer</strong> performs active network
              scanning including ARP probes, port scans, and OS fingerprinting.
            </p>
            <p>
              You must only scan networks and devices that you own or have explicit written
              permission to scan. Unauthorised scanning is illegal in most jurisdictions and may
              violate the Computer Fraud and Abuse Act (CFAA), the Computer Misuse Act (UK), and
              equivalent laws worldwide.
            </p>
            <p>
              This tool runs entirely locally. No data is sent to external servers. All scan
              results remain on your machine.
            </p>
            <p className="text-destructive font-medium">
              By proceeding, you confirm that you have authorisation to scan the target network.
            </p>
          </div>
          <button
            onClick={() => setDisclaimerAck(true)}
            className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity"
          >
            I understand — I have authorisation to scan
          </button>
        </div>
      </div>
    )
  }

  return (
    <Layout
      theme={theme}
      onThemeToggle={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
      topBar={
        <ScanControl
          scans={scans ?? []}
          activeScanId={activeScanId}
          onScanSelect={setActiveScanId}
          onScanCreated={setActiveScanId}
          onDiffResult={(r) => { setDiffResult(r); setDiffMode(true); setActiveTab('diff') }}
          diffMode={diffMode}
          onDiffModeChange={setDiffMode}
          progress={progress}
        />
      }
      tabs={[
        { id: 'table', label: 'Table' },
        { id: 'topology', label: 'Topology' },
        { id: 'gallery', label: 'Gallery' },
        ...(diffMode ? [{ id: 'diff' as Tab, label: 'Diff' }] : []),
      ]}
      activeTab={activeTab}
      onTabChange={(t) => setActiveTab(t as Tab)}
    >
      {activeTab === 'table' && (
        <DeviceTable
          hosts={hosts}
          onSelectHost={handleSelectHost}
          activeScanId={activeScanId}
        />
      )}
      {activeTab === 'topology' && (
        <TopologyGraph hosts={hosts} onSelectHost={handleSelectHost} />
      )}
      {activeTab === 'gallery' && (
        <ScreenshotGallery hosts={hosts} onSelectHost={handleSelectHost} />
      )}
      {activeTab === 'diff' && diffResult && (
        <DiffView result={diffResult} onSelectHost={handleSelectHost} />
      )}

      <DeviceDrawer
        host={selectedHost}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onUpdate={(updated) => setSelectedHost(updated)}
      />
    </Layout>
  )
}
