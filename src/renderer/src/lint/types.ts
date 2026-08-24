export type Severity = 'error' | 'warning' | 'info'

export type RuleId =
  | 'syntax'
  | 'unterminated-string'
  | 'unbalanced-brackets'
  | 'missing-colon'
  | 'bad-indent'
  | 'mixed-tabs'
  | 'empty-block'
  | 'assign-in-condition'
  | 'no-import'
  | 'unsupported-syntax'
  | 'unknown-namespace'
  | 'unknown-member'
  | 'unknown-constant'
  | 'arity'
  | 'undefined-name'
  | 'no-event-handler'

export interface Diagnostic {
  ruleId: RuleId
  severity: Severity
  /** 1-based */
  line: number
  /** 1-based inclusive */
  col: number
  /** 1-based exclusive */
  endCol: number
  /** Plain-language message aimed at a child. */
  message: string
  /** Optional longer nudge / example. */
  hint?: string
}

export type TokenType = 'name' | 'keyword' | 'number' | 'string' | 'op' | 'comment'

export interface Token {
  type: TokenType
  value: string
  line: number
  /** 1-based inclusive */
  col: number
  /** 1-based exclusive */
  endCol: number
  /** String prefix letters, e.g. "f" or "rb". Only set on string tokens. */
  prefix?: string
}
