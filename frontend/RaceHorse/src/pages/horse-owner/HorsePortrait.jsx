import { useState } from 'react'
import { apiAssetUrl } from '../../../client-api/apiClient.js'

export default function HorsePortrait({ photo, name, className = '', fallback }) {
  const [failedSource, setFailedSource] = useState(null)
  const url = apiAssetUrl(photo)
  return (
    <span className={className}>
      {url && url !== failedSource
        ? <img src={url} alt={name ? `Ảnh của ${name}` : ''} onError={() => setFailedSource(url)} />
        : fallback ?? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 18c2-1 3-3 3-6l-1-3 3-3 4 1 2 3 4 1-1 3-4 1-2 4H9M8 9l2-4 2 2m3 1 2-3 1 4m-7 2h.01" />
        </svg>}
    </span>
  )
}
