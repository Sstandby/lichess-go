import { useMemo } from 'preact/hooks'
import readme from '../../../../README.md?raw'
import contributing from '../../../../CONTRIBUTING.md?raw'
import authentication from '../../../../docs/authentication.md?raw'
import errors from '../../../../docs/operations.md?raw'
import streaming from '../../../../docs/streaming.md?raw'
import specification from '../../../../api/README.md?raw'
import playground from '../../../README.md?raw'
import type { GuidePage } from './catalog'
import { sources } from './links'
import { Markdown, parseGuide } from './Markdown'
import { Document } from './Document'

const text = {
  usage: readme.slice(readme.indexOf('## Examples')),
  docs: readme.slice(readme.indexOf('## Quick start') + '## Quick start'.length, readme.indexOf('## Examples')),
  authentication, streaming, errors, contributing, specification, playground,
}

export default function Guide({ page, section }: { page: GuidePage, section: string }) {
  const { tokens, sections } = useMemo(() => parseGuide(text[page.id]), [page])
  const title = text[page.id].match(/^# (.+)/)?.[1] ?? page.name
  return <Document page={page} section={section} sections={sections}>
    <h1>{title}</h1>
    <Markdown page={page.id} source={page.id === 'docs' ? sources.usage : sources[page.id]} tokens={tokens} />
  </Document>
}
