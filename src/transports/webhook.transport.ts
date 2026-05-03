import type { LogSageTransport, AiExplanation } from '../types/index.js'

export interface WebhookTransportConfig {
  /** HTTP endpoint to POST explanations to */
  url: string
  /** Optional extra headers — for auth tokens, API keys etc. */
  headers?: Record<string, string>
}

/**
 * Generic webhook transport — POST the full AiExplanation as JSON.
 * Compatible with Datadog, PagerDuty, Discord, custom endpoints, etc.
 */
export class WebhookTransport implements LogSageTransport {
  name = 'webhook'

  constructor(private config: WebhookTransportConfig) {}

  async send(explanation: AiExplanation): Promise<void> {
    const res = await fetch(this.config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.config.headers,
      },
      body: JSON.stringify(explanation),
    })

    if (!res.ok) {
      console.error(`[log-sage] WebhookTransport failed: ${res.status} ${res.statusText}`)
    }
  }
}