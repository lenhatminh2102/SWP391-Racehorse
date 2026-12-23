import { sharedClient } from './sharedClient.js'
import { invalidateSession } from './sessionStore.js'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '')

function extractError(payload, response) {
  if (payload && typeof payload === 'object') {
    if (typeof payload.message === 'string' && payload.message.trim()) return payload.message
    if (payload.errors && typeof payload.errors === 'object') {
      const firstError = Object.values(payload.errors).find((value) => typeof value === 'string' && value.trim())
      if (firstError) return firstError
    }
  }

  return `Yêu cầu API thất bại (${response.status}). Vui lòng thử lại.`
}

export const apiRequest = sharedClient(sendRequest, 'httpClient')

async function sendRequest(path, options = {}) {
  const { token, body, headers: suppliedHeaders, ...fetchOptions } = options
  const headers = new Headers(suppliedHeaders || {})
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    })
  } catch {
    throw new Error(`Không kết nối được BE tại ${API_BASE_URL}. Kiểm tra backend và cấu hình CORS.`)
  }

  if (response.status === 401) invalidateSession(token)
  const text = await response.text()
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { message: text }
    }
  }

  if (!response.ok) throw Object.assign(new Error(extractError(payload, response)), { status: response.status })
  return payload
}
