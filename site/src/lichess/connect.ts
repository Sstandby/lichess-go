import { request } from './client'

const key = 'insights.oauth'
const redirect = location.origin + location.pathname

export async function connect(player: string, speed: string, limit: number) {
  const { url, pending } = await request<{ url: string, pending: unknown }>('connect', redirect)
  sessionStorage.setItem(key, JSON.stringify({ pending, created: Date.now(), player, speed, limit }))
  location.assign(url)
}

export function finishLogin() {
  const params = new URLSearchParams(location.search)
  if (!params.has('state') || !(params.has('code') || params.has('error'))) return
  const data = sessionStorage.getItem(key)
  sessionStorage.removeItem(key)
  history.replaceState(null, '', redirect + '#insights')
  if (!data || !params.get('code')) return 'Sign-in canceled or expired.'
  try {
    const { pending, created, player, speed, limit } = JSON.parse(data)
    if (Date.now() - created > 600000) return 'Sign-in expired. Please try again.'
    const query = new URLSearchParams({ player, speed, limit })
    history.replaceState(null, '', redirect + '#insights?' + query)
    const options = JSON.stringify({ pending, code: params.get('code'), state: params.get('state') })
    return request<boolean>('callback', redirect, options).then(() => '', () => 'Could not verify this sign-in. Please try again.')
  } catch {
    return 'Invalid sign-in session. Please try again.'
  }
}

export const login = finishLogin()
