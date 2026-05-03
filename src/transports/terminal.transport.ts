import type { LogSageTransport, AiExplanation } from '../types/index.js'

const SEVERITY_COLORS = {
  low: '\x1b[34m',      // blue
  medium: '\x1b[33m',   // yellow
  high: '\x1b[31m',     // red
  critical: '\x1b[35m', // magenta
} as const

const RESET = '\x1b[0m'
const BOLD = '\x1b[1m'
const DIM = '\x1b[2m'

export class TerminalTransport implements LogSageTransport {
  name = 'terminal'

  async send(explanation: AiExplanation): Promise<void> {
    const color = SEVERITY_COLORS[explanation.severity]
    const border = '─'.repeat(60)

    console.log(`\n${color}${BOLD}┌${border}┐${RESET}`)
    console.log(`${color}${BOLD}│ 🤖 log-sage · AI Error Explanation${RESET}`)
    console.log(`${color}${BOLD}│${border}${RESET}`)
    console.log(`${BOLD}│ Summary:${RESET}     ${explanation.summary}`)
    console.log(`${BOLD}│ Cause:${RESET}       ${explanation.likelyCause}`)
    console.log(`${BOLD}│ Suggestion:${RESET}  ${explanation.suggestion}`)
    console.log(`${BOLD}│ Severity:${RESET}    ${color}${explanation.severity.toUpperCase()}${RESET}`)
    console.log(`${DIM}│ Service:     ${explanation.raw.service ?? 'unknown'}${RESET}`)
    console.log(`${DIM}│ Time:        ${explanation.raw.timestamp}${RESET}`)
    console.log(`${color}${BOLD}└${border}┘${RESET}\n`)
  }
}