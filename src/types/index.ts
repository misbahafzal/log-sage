// ─── LLM Providers ────────────────────────────────────────────────────────────

export type LLMProvider = 'ollama' | 'anthropic' | 'openai' | 'groq'

export interface OllamaConfig {
  provider: 'ollama'
  model: string
  baseUrl?: string // default: http://localhost:11434
}

export interface AnthropicConfig {
  provider: 'anthropic'
  model: string
  apiKey: string
}

export interface OpenAIConfig {
  provider: 'openai'
  model: string
  apiKey: string
  baseUrl?: string // allows OpenRouter etc.
}

export interface GroqConfig {
  provider: 'groq'
  model: string
  apiKey: string
}

export type LLMConfig = OllamaConfig | AnthropicConfig | OpenAIConfig | GroqConfig

// ─── Log Levels ───────────────────────────────────────────────────────────────

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal'

// ─── AI Explanation ───────────────────────────────────────────────────────────

export interface AiExplanation {
  summary: string          // one-line plain English summary
  likelyCause: string      // what probably caused this
  suggestion: string       // what to check or fix
  severity: 'low' | 'medium' | 'high' | 'critical'
  raw: {
    error: string
    stackTrace?: string
    recentLogs: string[]
    service?: string
    timestamp: string
  }
}

// ─── Transport Interface ───────────────────────────────────────────────────────

export interface LogSageTransport {
  name: string
  send(explanation: AiExplanation): Promise<void>
}

// ─── Log Entry (internal) ─────────────────────────────────────────────────────

export interface LogEntry {
  level: LogLevel
  message: string
  timestamp: string
  error?: Error
  meta?: Record<string, unknown>
}

// ─── Main Config ──────────────────────────────────────────────────────────────

export interface LogSageConfig {
  /**
   * LLM backend to use for generating explanations.
   * Use 'ollama' for fully local, free, private inference.
   */
  llm: LLMConfig

  /**
   * Output transports — where explanations are sent.
   * Defaults to TerminalTransport if not specified.
   */
  transports?: LogSageTransport[]

  /**
   * Which log levels trigger an AI explanation.
   * Defaults to ['error', 'fatal']
   */
  triggerOn?: LogLevel[]

  /**
   * How many recent log lines to include as context for the LLM.
   * More context = better explanations, but more tokens.
   * Defaults to 20.
   */
  contextWindow?: number

  /**
   * Max LLM calls per minute — prevents runaway API costs.
   * Defaults to 10.
   */
  rateLimit?: number

  /**
   * Service name — included in explanations and transport metadata.
   */
  service?: string
}