import { sharedClient } from './sharedClient.js'
import { API_BASE_URL } from './httpClient.js'
import { invalidateSession } from './sessionStore.js'

export function apiAssetUrl(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  if (/^[a-z][a-z\d+.-]*:/i.test(path) || /^[\\/]{2}/.test(path)) return ''
  return `${API_BASE_URL}/${path.replace(/^\/+/, '')}`
}

export const apiRequest = sharedClient(sendRequest, 'apiClient')

async function sendRequest(path, { token, body, responseType, ...options } = {}) {
  const headers = new Headers(options.headers)
  const formData = body instanceof FormData
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (body !== undefined && !formData) headers.set('Content-Type', 'application/json')

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      body: formData ? body : JSON.stringify(body),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Không kết nối được với hệ thống. Vui lòng thử lại.', { cause: error })
  }

  if (response.status === 401) invalidateSession(token)
  if (response.ok && responseType === 'blob') return response.blob()
  const content = await response.text()
  let data
  if (content && response.headers.get('Content-Type')?.includes('json')) {
    try {
      data = JSON.parse(content)
    } catch {
      if (response.ok) throw new Error('Hệ thống trả về dữ liệu không hợp lệ.')
    }
  }

  if (!response.ok) {
    const fallback = response.status === 401 ? 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'
      : response.status === 403 ? 'Bạn không có quyền thực hiện thao tác này.'
        : response.status === 404 ? 'Dữ liệu không còn hoặc không tìm thấy.'
        : `Yêu cầu thất bại (HTTP ${response.status}). Vui lòng thử lại.`
    const fieldMessage = Object.values(data?.errors ?? {}).find((message) => typeof message === 'string')
    const error = new Error((response.status === 409 && data?.message) || fieldMessage || data?.message || data?.detail || fallback)
    error.status = response.status
    error.code = data?.code
    error.fields = data?.errors
    error.details = data?.details
    throw error
  }

  if (content && data === undefined) throw new Error('Hệ thống trả về dữ liệu không hợp lệ.')
  return data
}
