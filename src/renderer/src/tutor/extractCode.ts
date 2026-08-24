export interface CodeBlock {
  code: string
  language: string
}

const FENCE = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)(?:```|$)/g

/** Pulls fenced code blocks out of a model reply. */
export function extractCodeBlocks(markdown: string): CodeBlock[] {
  const blocks: CodeBlock[] = []
  FENCE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = FENCE.exec(markdown)) !== null) {
    const code = match[2].replace(/\s+$/, '')
    if (code.length === 0) continue
    blocks.push({ language: match[1] || 'python', code })
  }
  return blocks
}

/** The reply with its fenced code blocks removed, for rendering prose. */
export function stripCodeBlocks(markdown: string): string {
  return markdown
    .replace(FENCE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Splits a reply into ordered prose / code segments so they render in order. */
export type Segment = { type: 'text'; text: string } | { type: 'code'; code: string }

export function segmentReply(markdown: string): Segment[] {
  const segments: Segment[] = []
  let lastIndex = 0
  FENCE.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = FENCE.exec(markdown)) !== null) {
    const before = markdown.slice(lastIndex, match.index).trim()
    if (before) segments.push({ type: 'text', text: before })
    const code = match[2].replace(/\s+$/, '')
    if (code) segments.push({ type: 'code', code })
    lastIndex = match.index + match[0].length
  }

  const rest = markdown.slice(lastIndex).trim()
  if (rest) segments.push({ type: 'text', text: rest })
  return segments
}
