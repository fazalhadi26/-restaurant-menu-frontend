import { useCallback, useEffect, useState } from 'react'

export function useDashboardRoute<T extends string>(basePath: string, views: readonly T[], defaultView: T): [T, (view: T) => void] {
  const readView = useCallback(() => {
    const prefix = `${basePath}/`
    const pathname = window.location.pathname
    const viewPath = pathname.startsWith(prefix) ? pathname.slice(prefix.length).replace(/\/+$/, '') : ''
    return views.find((view) => view === viewPath) || defaultView
  }, [basePath, defaultView, views])
  const [view, setView] = useState(readView)

  useEffect(() => {
    const handlePopState = () => setView(readView())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [readView])

  useEffect(() => {
    const path = `${basePath}/${view}`
    if (window.location.pathname !== path) window.history.replaceState(window.history.state, '', path)
  }, [basePath, view])

  const navigate = useCallback((nextView: T) => {
    const path = `${basePath}/${nextView}`
    if (window.location.pathname !== path) window.history.pushState(window.history.state, '', path)
    setView(nextView)
  }, [basePath])

  return [view, navigate]
}
