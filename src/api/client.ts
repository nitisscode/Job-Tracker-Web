import axios, { AxiosError } from 'axios'

const apiUrl = import.meta.env.VITE_API_URL

if (!apiUrl) {
  throw new Error('VITE_API_URL is not set')
}

const ACCESS_KEY = 'jt_access'
const REFRESH_KEY = 'jt_refresh'

export const tokenStore = {
  getAccess: () => sessionStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set(access: string, refresh: string) {
    sessionStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear() {
    sessionStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

export const apiClient = axios.create({
  baseURL: apiUrl,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const access = tokenStore.getAccess()
  if (access) {
    config.headers.Authorization = `Bearer ${access}`
  }
  return config
})

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStore.getRefresh()
  if (!refresh) {
    return null
  }
  const response = await axios.post<{ access: string }>(`${apiUrl}/api/auth/token/refresh/`, {
    refresh,
  })
  sessionStorage.setItem(ACCESS_KEY, response.data.access)
  return response.data.access
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config
    if (!original || error.response?.status !== 401 || original.headers['X-Retry']) {
      return Promise.reject(error)
    }
    original.headers['X-Retry'] = '1'
    refreshPromise ??= refreshAccessToken().finally(() => {
      refreshPromise = null
    })
    const access = await refreshPromise
    if (!access) {
      tokenStore.clear()
      return Promise.reject(error)
    }
    original.headers.Authorization = `Bearer ${access}`
    return apiClient(original)
  },
)

function firstErrorText(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0]
  }
  return ''
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error) || !error.response?.data || typeof error.response.data !== 'object') {
    return {}
  }
  const errors: Record<string, string> = {}
  for (const [field, value] of Object.entries(error.response.data as Record<string, unknown>)) {
    if (field === 'detail') {
      continue
    }
    const text = firstErrorText(value)
    if (text) {
      errors[field] = text
      continue
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (!item || typeof item !== 'object') {
          return
        }
        for (const [nested, nestedValue] of Object.entries(item as Record<string, unknown>)) {
          const nestedText = firstErrorText(nestedValue)
          if (nestedText) {
            errors[`${field}.${index}.${nested}`] = nestedText
          }
        }
      })
    }
  }
  return errors
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    if (!data) {
      return fallback
    }
    if (typeof data.detail === 'string') {
      return data.detail
    }
    const first = Object.values(data)[0]
    const text = firstErrorText(first)
    if (text) {
      return text
    }
  }
  return fallback
}
