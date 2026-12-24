const backend = 'https://swp391-racehorse-be-production.up.railway.app'

export function onRequest({ request }) {
  const url = new URL(request.url)
  const origin = request.headers.get('Origin')
  if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 })

  const upstream = new Request(backend + url.pathname + url.search, request)
  upstream.headers.delete('Origin')
  upstream.headers.delete('Cookie')
  upstream.headers.delete('Referer')
  return fetch(upstream, { redirect: 'manual' })
}
