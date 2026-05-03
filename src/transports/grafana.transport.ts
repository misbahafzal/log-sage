import type { LogSageTransport, AiExplanation } from '../types/index.js'

export interface GrafanaTransportConfig {
  /** Your Grafana Cloud URL, e.g. https://yourorg.grafana.net */
  url: string
  /** Grafana API key with Editor or Admin role */
  apiKey: string
  /** Optional dashboard UID to link annotations to */
  dashboardUID?: string
}

export class GrafanaTransport implements LogSageTransport {
  name = 'grafana'

  constructor(private config: GrafanaTransportConfig) {}

  async send(explanation: AiExplanation): Promise<void> {
    const body = {
      time: new Date(explanation.raw.timestamp).getTime(),
      timeEnd: new Date(explanation.raw.timestamp).getTime() + 1000,
      tags: [
        'log-sage',
        explanation.severity,
        explanation.raw.service ?? 'unknown',
      ],
      text: [
        `<b>Summary:</b> ${explanation.summary}`,
        `<b>Cause:</b> ${explanation.likelyCause}`,
        `<b>Suggestion:</b> ${explanation.suggestion}`,
        `<i>AI-generated — verify before acting</i>`,
      ].join('<br/>'),
      ...(this.config.dashboardUID && { dashboardUID: this.config.dashboardUID }),
    }

    const res = await fetch(`${this.config.url}/api/annotations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      console.error(`[log-sage] GrafanaTransport failed: ${res.status} ${res.statusText}`)
    }
  }
}