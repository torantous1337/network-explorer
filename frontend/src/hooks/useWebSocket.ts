import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

export interface ScanProgress {
  scan_id: number
  current: number
  total: number
  host: string
}

export interface ScanComplete {
  scan_id: number
  host_count: number
}

export function useWebSocket() {
  const socketRef = useRef<Socket | null>(null)
  const [progress, setProgress] = useState<ScanProgress | null>(null)
  const [lastComplete, setLastComplete] = useState<ScanComplete | null>(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const socket = io('/', {
      transports: ['websocket', 'polling'],
      path: '/socket.io',
    })

    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))

    socket.on('scan_progress', (data: ScanProgress) => {
      setProgress(data)
    })

    socket.on('scan_complete', (data: ScanComplete) => {
      setLastComplete(data)
      setProgress(null)
    })

    socket.on('scan_error', (data: { scan_id: number; error: string }) => {
      console.error('Scan error:', data)
    })

    socketRef.current = socket

    return () => {
      socket.disconnect()
    }
  }, [])

  return { connected, progress, lastComplete }
}
