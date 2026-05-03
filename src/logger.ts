import type {
    LogSageConfig,
    LogSageTransport,
    LogLevel,
    LogEntry,
  } from './types/index.js'
  import { explainWithLLM } from './llm/router.js'
  import { TerminalTransport } from './transports/terminal.transport.js'
  
  const LEVEL_PRIORITY: Record<LogLevel, number> = {
    trace: 0,
    debug: 1,
    info: 2,
    warn: 3,
    error: 4,
    fatal: 5,
  }
  
  export class LogSage {
    private config: Required<Omit<LogSageConfig, 'service'>> & { service?: string }
    private transports: LogSageTransport[]
    private recentLogs: string[] = []
    private callTimestamps: number[] = []
  
    constructor(config: LogSageConfig) {
      this.config = {
        llm: config.llm,
        transports: config.transports ?? [new TerminalTransport()],
        triggerOn: config.triggerOn ?? ['error', 'fatal'],
        contextWindow: config.contextWindow ?? 20,
        rateLimit: config.rateLimit ?? 10,
        service: config.service,
      }
      this.transports = this.config.transports
    }
  
    // ─── Public logging methods ─────────────────────────────────────────────────
  
    trace(message: string, meta?: Record<string, unknown>): void {
      this.log('trace', message, undefined, meta)
    }
  
    debug(message: string, meta?: Record<string, unknown>): void {
      this.log('debug', message, undefined, meta)
    }
  
    info(message: string, meta?: Record<string, unknown>): void {
      this.log('info', message, undefined, meta)
    }
  
    warn(message: string, meta?: Record<string, unknown>): void {
      this.log('warn', message, undefined, meta)
    }
  
    error(message: string, error?: Error, meta?: Record<string, unknown>): void {
      this.log('error', message, error, meta)
    }
  
    fatal(message: string, error?: Error, meta?: Record<string, unknown>): void {
      this.log('fatal', message, error, meta)
    }
  
    // ─── Core log handler ───────────────────────────────────────────────────────
  
    private log(
      level: LogLevel,
      message: string,
      error?: Error,
      meta?: Record<string, unknown>,
    ): void {
      const timestamp = new Date().toISOString()
      const entry: LogEntry = { level, message, timestamp, error, meta }
  
      // Always push to the rolling context buffer
      const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}`
      this.recentLogs.push(logLine)
      if (this.recentLogs.length > this.config.contextWindow) {
        this.recentLogs.shift()
      }
  
      // Trigger AI explanation if this level qualifies
      if (this.shouldTrigger(level)) {
        this.triggerExplanation(entry).catch((err) => {
          console.error('[log-sage] Failed to generate explanation:', err)
        })
      }
    }
  
    private shouldTrigger(level: LogLevel): boolean {
      return this.config.triggerOn.includes(level) && this.isWithinRateLimit()
    }
  
    // ─── Rate limiter (sliding window) ──────────────────────────────────────────
  
    private isWithinRateLimit(): boolean {
      const now = Date.now()
      const windowMs = 60_000
      this.callTimestamps = this.callTimestamps.filter((t) => now - t < windowMs)
  
      if (this.callTimestamps.length >= this.config.rateLimit) {
        console.warn(
          `[log-sage] Rate limit reached (${this.config.rateLimit} calls/min). Skipping AI explanation.`,
        )
        return false
      }
  
      this.callTimestamps.push(now)
      return true
    }
  
    // ─── AI trigger (fire and forget) ───────────────────────────────────────────
  
    private async triggerExplanation(entry: LogEntry): Promise<void> {
      const recentContext = [...this.recentLogs]
  
      const explanation = await explainWithLLM(
        this.config.llm,
        entry,
        recentContext,
        this.config.service,
      )
  
      await Promise.allSettled(
        this.transports.map((t) =>
          t.send(explanation).catch((err) => {
            console.error(`[log-sage] Transport "${t.name}" failed:`, err)
          }),
        ),
      )
    }
  }
  
  // ─── Factory function (friendlier DX) ─────────────────────────────────────────
  
  export function createLogger(config: LogSageConfig): LogSage {
    return new LogSage(config)
  }