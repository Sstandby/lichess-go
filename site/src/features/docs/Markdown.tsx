import { Fragment } from 'preact'
import { marked, type Token, type Tokens } from 'marked'
import { TriangleAlert } from 'lucide-preact'
import { CodeBlock } from '../../app/CodeBlock'
import { methods, services } from '../reference/methods'
import { guideLink, slug } from './links'

const methodNames = new Set(methods.map(method => method.name))

export function parseGuide(text: string) {
  const tokens = marked.lexer(text)
  const headings = tokens.filter((token): token is Tokens.Heading => token.type === 'heading' && token.depth > 1)
  const sections = headings.map(({ text, depth }) => ({ id: slug(text), name: text, nested: depth > 2 }))
  return { tokens, sections }
}

export function Markdown({ tokens, source, page }: { tokens: Token[], source: string, page: string }) {
  function render(tokens: Token[] = []) {
    return tokens.map((token, i) => <Fragment key={i}>{element(token)}</Fragment>)
  }

  function element(token: Token): preact.ComponentChildren {
    switch (token.type) {
      case 'heading': {
        if (token.depth === 1) return null
        const Tag = token.depth === 2 ? 'h2' : 'h3'
        const id = slug(token.text)
        return <Tag id={id}><a href={`#${page}/${id}`}>{render(token.tokens)}</a></Tag>
      }
      case 'paragraph':
        if (token.text.startsWith('[README](')) return null
        return <p>{render(token.tokens)}</p>
      case 'link': {
        const label = token.tokens?.length === 1 && token.tokens[0].type === 'codespan' ? token.tokens[0].text : undefined
        const href = label && methodNames.has(label) ? `#api/${label}` : guideLink(source, token.href, services)
        return <a href={href} target={href.startsWith('https://') ? '_blank' : undefined} rel="noreferrer">
          {label ? <code>{label}</code> : render(token.tokens)}
        </a>
      }
      case 'list': {
        const List = token.ordered ? 'ol' : 'ul'
        return <List>{token.items.map((item: Tokens.ListItem, i: number) => <li key={i}>{render(item.tokens)}</li>)}</List>
      }
      case 'code':
        return <CodeBlock language={token.lang} code={token.text} />
      case 'codespan':
        return methodNames.has(token.text) ? <a href={`#api/${token.text}`}><code>{token.text}</code></a> : <code>{token.text}</code>
      case 'strong':
        return <strong>{render(token.tokens)}</strong>
      case 'em':
        return <em>{render(token.tokens)}</em>
      case 'text':
        return token.tokens ? render(token.tokens) : token.text.replace(/^\[!WARNING\]\s*/, '')
      case 'blockquote':
        return <blockquote><TriangleAlert /><div>{render(token.tokens)}</div></blockquote>
      case 'table': {
        const table = token as Tokens.Table
        return <div class="guide-table" tabIndex={0}>
          <table>
            <thead><tr>{table.header.map((cell, i) => <th key={i}>{render(cell.tokens)}</th>)}</tr></thead>
            <tbody>{table.rows.map((row, i) => <tr key={i}>
              {row.map((cell, j) => <td key={j}>{render(cell.tokens)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      }
      case 'br': return <br />
      case 'space': return null
      default: return token.raw
    }
  }

  return <div class="prose">{render(tokens)}</div>
}
