import { BookOpen, Boxes, Braces } from 'lucide-preact'

export const repo = 'https://github.com/Sstandby/lichess-go'
export const version = 'v0.1.0'
export const install = `go get github.com/Sstandby/lichess-go@${version}`

export const resources = [
  { name: 'API reference', href: `${repo}/blob/main/api/operations.md`, Icon: Braces },
  { name: 'Go package', href: 'https://pkg.go.dev/github.com/Sstandby/lichess-go', Icon: Boxes },
  { name: 'Guides', href: `${repo}/tree/main/docs`, Icon: BookOpen },
]
