import { ReactNode } from 'react'
import { Sun, Moon, Network } from 'lucide-react'

interface Tab {
  id: string
  label: string
}

interface LayoutProps {
  children: ReactNode
  topBar: ReactNode
  tabs: Tab[]
  activeTab: string
  onTabChange: (id: string) => void
  theme: 'dark' | 'light'
  onThemeToggle: () => void
}

export default function Layout({
  children,
  topBar,
  tabs,
  activeTab,
  onTabChange,
  theme,
  onThemeToggle,
}: LayoutProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-30">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2 mr-4">
            <Network className="h-5 w-5 text-primary" />
            <span className="font-bold text-foreground tracking-tight">Network Explorer</span>
          </div>
          <div className="flex-1">{topBar}</div>
          <button
            onClick={onThemeToggle}
            className="ml-2 p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 pb-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 overflow-hidden">
        {children}
      </main>
    </div>
  )
}
