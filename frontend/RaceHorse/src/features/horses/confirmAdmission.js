import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { apiRequest } from '../../../client-api/httpClient.js'
import { Review } from './Commitment.jsx'

const path = '/api/admissions/commitment'

export async function confirmAdmission(token, name, submit) {
  let value = await apiRequest(path, { token })
  for (let attempt = 0; ; attempt++) {
    const host = document.body.appendChild(document.createElement('div'))
    const root = createRoot(host)
    const accepted = await new Promise(finish => root.render(createElement(Review, { value, name, changed: attempt > 0, finish })))
    root.unmount()
    host.remove()
    if (!accepted) throw new Error('Chưa nộp hồ sơ.')
    try {
      return await submit(value.version)
    } catch (error) {
      if (error.status !== 409) throw error
      const latest = await apiRequest(path, { token })
      if (latest.version === value.version) throw error
      value = latest
    }
  }
}
