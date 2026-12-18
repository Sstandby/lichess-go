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
import { QuickStart } from './QuickStart'
import { Document } from './Document'

const text = {
  usage: readme.slice(readme.indexOf('## Examples')),
  authentication, streaming, errors, contributing, specification, playground,
}

export default function Guide({ page, section }: { page: GuidePage, section: string }) {
  if (page.id === 'docs') return <QuickStart section={section} />
  return <Article page={page} section={section} />
}

function Article({ page, section }: { page: Exclude<GuidePage, { id: 'docs' }>, section: string }) {
  const { tokens, sections } = useMemo(() => parseGuide(text[page.id]), [page])
  const title = text[page.id].match(/^# (.+)/)?.[1] ?? page.name
  return <Document page={page} section={section} sections={sections}>
    <h1>{title}</h1>
    <Markdown page={page.id} source={sources[page.id]} tokens={tokens} />
  </Document>
}
