import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildReference } from '../../../scripts/reference.ts'
import { marked } from 'marked'
import { guideLink, slug, sources } from './links.ts'

test('relative links keep the right guide and subsection', () => {
  assert.equal(guideLink(sources.authentication, 'streaming.md#a-bots-event-loop', []), '#streaming/a-bots-event-loop')
  assert.equal(slug("A bot's event loop"), 'a-bots-event-loop')
  assert.equal(guideLink(sources.usage, 'api/operations.md#oauth', ['OAuth']), '#api/OAuth')
  assert.equal(guideLink(sources.streaming, '../examples/web/profile.go', []), '#web')
  assert.equal(guideLink(sources.streaming, 'javascript:alert(1)', []), '')
})

test('links in the guides resolve to site pages instead of Markdown files', () => {
  const methods = buildReference()
  const services = methods.map(method => method.service)
  const headings = new Set(['#docs/install', '#docs/request', '#docs/run', '#docs/next'])
  for (const method of methods) {
    headings.add(`#api/${method.name}`)
    headings.add(`#api/${method.service}`)
  }
  const links: string[] = []
  for (const [id, path] of Object.entries(sources)) {
    const text = readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8')
    marked.walkTokens(marked.lexer(text), token => {
      if (token.type === 'heading') headings.add(`#${id}/${slug(token.text)}`)
      if (token.type === 'link') links.push(guideLink(path, token.href, services))
    })
  }
  for (const link of links) {
    assert.ok(link)
    assert.doesNotMatch(link, /\.md(?:#|$)|undefined/)
    if (/^#\w+\//.test(link)) assert.ok(headings.has(link), link)
  }
})
