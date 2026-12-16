export function username(text: string) {
  const candidate = text.trim().replace(/^(?:https?:\/\/)?(?:www\.)?lichess\.org\/@\//i, '').replace(/^@/, '').replace(/\/$/, '')
  return /^[\w-]{2,30}$/.test(candidate) ? candidate : ''
}
