import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react'
import { api } from '../api'

type PendingRequest = { generation: number; promise: Promise<unknown> }

type DashboardDataContextValue = {
  get: <T>(path: string, force?: boolean) => Promise<T>
  set: <T>(path: string, value: T) => void
  invalidate: (...paths: string[]) => void
}

const DashboardDataContext = createContext<DashboardDataContextValue | null>(null)

export function DashboardDataProvider({ token, children }: { token: string; children: ReactNode }) {
  const cache = useRef(new Map<string, unknown>())
  const pending = useRef(new Map<string, PendingRequest>())
  const generations = useRef(new Map<string, number>())

  const get = useCallback(<T,>(path: string, force = false): Promise<T> => {
    if (!force && cache.current.has(path)) return Promise.resolve(cache.current.get(path) as T)

    const generation = generations.current.get(path) || 0
    const existing = pending.current.get(path)
    if (existing?.generation === generation) return existing.promise as Promise<T>

    const promise = api<T>(path, { method: 'GET', token, cache: 'no-store' }).then((result) => {
      if ((generations.current.get(path) || 0) === generation) cache.current.set(path, result)
      return result
    }).finally(() => {
      if (pending.current.get(path)?.promise === promise) pending.current.delete(path)
    })
    pending.current.set(path, { generation, promise })
    return promise
  }, [token])

  const set = useCallback(<T,>(path: string, value: T) => {
    generations.current.set(path, (generations.current.get(path) || 0) + 1)
    cache.current.set(path, value)
  }, [])

  const invalidate = useCallback((...paths: string[]) => {
    for (const path of paths) {
      cache.current.delete(path)
      generations.current.set(path, (generations.current.get(path) || 0) + 1)
    }
  }, [])

  const value = useMemo(() => ({ get, set, invalidate }), [get, set, invalidate])
  return <DashboardDataContext.Provider value={value}>{children}</DashboardDataContext.Provider>
}

export function useDashboardData() {
  const context = useContext(DashboardDataContext)
  if (!context) throw new Error('useDashboardData must be used within DashboardDataProvider.')
  return context
}
