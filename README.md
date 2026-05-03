# log-sage 🧠

> AI-powered observability for TypeScript. Wraps your logger and explains errors in plain English — in seconds.

[![npm version](https://badge.fury.io/js/log-sage.svg)](https://www.npmjs.com/package/log-sage)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## The problem

Your logs look like this:

```
[ERROR] Cannot read properties of undefined (reading 'userId')
  at OrderService.getOrder (/app/services/order.ts:42:18)
```

You have no idea why. You dig through 500 lines of logs. 20 minutes later, you find it.

**log-sage explains it in 2 seconds:**

```
┌────────────────────────────────────────────────────────────┐
│ 🤖 log-sage · AI Error Explanation
│────────────────────────────────────────────────────────────
│ Summary:     OrderService crashed reading userId on a null user object
│ Cause:       getUser() returned null — DB query at line 38 has no null guard
│ Suggestion:  Add null check before line 42, or verify DB_HOST is set correctly
│ Severity:    HIGH
└────────────────────────────────────────────────────────────┘
```

## Install

```bash
npm install log-sage
```

## Quick start

```ts
import { createLogger } from 'log-sage'

// 100% local, free, private — requires Ollama running locally
const logger = createLogger({
  llm: { provider: 'ollama', model: 'llama3.2' },
})

logger.info('Server started on port 3000')
logger.error('Database connection failed', new Error('ECONNREFUSED 127.0.0.1:5432'))
// ^ AI explanation printed to terminal automatically
```

## LLM providers

| Provider | Free? | Private? | Speed |
|----------|-------|----------|-------|
| `ollama` | ✅ Yes | ✅ Yes | Depends on hardware |
| `groq` | ✅ Free tier | ❌ No | Very fast |
| `anthropic` | ❌ Paid | ❌ No | Fast |
| `openai` | ❌ Paid | ❌ No | Fast |

```ts
// Groq (free tier, fast, great for demos)
const logger = createLogger({
  llm: { provider: 'groq', model: 'llama-3.3-70b-versatile', apiKey: process.env.GROQ_API_KEY! },
})

// Anthropic
const logger = createLogger({
  llm: { provider: 'anthropic', model: 'claude-haiku-4-5', apiKey: process.env.ANTHROPIC_API_KEY! },
})
```

## Outputs (Transports)

```ts
import { createLogger, GrafanaTransport, SlackTransport, WebhookTransport } from 'log-sage'

const logger = createLogger({
  llm: { provider: 'ollama', model: 'llama3.2' },
  transports: [
    new GrafanaTransport({ url: process.env.GRAFANA_URL!, apiKey: process.env.GRAFANA_API_KEY! }),
    new SlackTransport({ webhookUrl: process.env.SLACK_WEBHOOK_URL! }),
    new WebhookTransport({ url: 'https://your-custom-endpoint.com/errors' }),
  ],
  triggerOn: ['error', 'fatal'],   // which levels trigger AI
  contextWindow: 20,               // last N logs included as context
  rateLimit: 10,                   // max AI calls per minute
  service: 'payment-service',
})
```

## Write your own transport

```ts
import { LogSageTransport, AiExplanation } from 'log-sage'

class PagerDutyTransport implements LogSageTransport {
  name = 'pagerduty'

  async send(explanation: AiExplanation): Promise<void> {
    // post to PagerDuty Events API...
  }
}
```

## Privacy & data

⚠️ When using cloud LLM providers (Anthropic, OpenAI, Groq), your log data and stack traces are sent to their servers. Use `ollama` for fully private, on-premise inference with zero data leaving your infrastructure.

## License

MIT
