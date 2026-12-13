const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | Record<string, unknown>
  token?: string
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, body, headers: inputHeaders, ...requestOptions } = options
  const headers = new Headers(inputHeaders)
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let requestBody: BodyInit | undefined
  if (body instanceof FormData || typeof body === 'string') {
    requestBody = body
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
    requestBody = JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...requestOptions,
    headers,
    body: requestBody,
  })

  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { message?: string }
    throw new Error(result.message || `Request failed (${response.status}).`)
  }

  return response.json() as Promise<T>
}

export async function apiBlob(path: string, token: string): Promise<Blob> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { message?: string }
    throw new Error(result.message || `Request failed (${response.status}).`)
  }
  return response.blob()
}

export function assetUrl(path: string): string {
  return path.startsWith('http') ? path : `${API_BASE.replace(/\/api$/, '')}${path}`
}
