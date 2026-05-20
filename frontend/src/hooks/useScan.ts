import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { scansApi, ScanOptions } from '@/lib/api'

export function useScanList() {
  return useQuery({
    queryKey: ['scans'],
    queryFn: scansApi.list,
    refetchInterval: (query) => {
      const scans = query.state.data
      const hasRunning = scans?.some(s => s.status === 'running' || s.status === 'pending')
      return hasRunning ? 2000 : false
    },
  })
}

export function useScanDetail(id: number | null) {
  return useQuery({
    queryKey: ['scan', id],
    queryFn: () => scansApi.get(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const scan = query.state.data
      return scan?.status === 'running' || scan?.status === 'pending' ? 2000 : false
    },
  })
}

export function useCreateScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ subnet, options }: { subnet: string; options: ScanOptions }) =>
      scansApi.create(subnet, options),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['scans'] })
    },
  })
}

export function useStopScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => scansApi.stop(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['scans'] })
      qc.invalidateQueries({ queryKey: ['scan', id] })
    },
  })
}

export function useDeleteScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => scansApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['scans'] })
    },
  })
}

export function useDiffScans() {
  return useMutation({
    mutationFn: ({ scanAId, scanBId }: { scanAId: number; scanBId: number }) =>
      scansApi.diff(scanAId, scanBId),
  })
}
