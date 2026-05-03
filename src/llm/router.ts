import type { LLMConfig, AiExplanation, LogEntry } from '../types/index.js'

const SYSTEM_PROMPT = `You are an expert backend engineer and SRE specializing in root cause analysis.
You will receive a structured error report from a TypeScript application containing:
- The error message
- The stack trace (if available)
- Recent log lines that preceded the error
- Service metadata

Your job is to analyze this and return a JSON object with EXACTLY this shape:
{
  "summary": "One clear sentence describing what happened",
  "likelyCause": "The most probable root cause based on the evidence",
  "suggestion": "The most actionable thing to check or fix right now",
  "severity": "low" | "medium" | "high" | "critical"
}

Rules:
- Be specific — reference actual variable names, line numbers, or log values if visible
- Never say "an error occurred" — describe WHAT error and WHERE
- severity: low=informational, medium=degraded behavior, high=service impact, critical=outage
- Return ONLY valid JSON, no markdown, no explanation outside the JSON`

function buildPrompt(entry: LogEntry, recentLogs: string[]): string {
  const parts = [
    `ERROR MESSAGE: ${entry.message}`,
  ]

  if (entry.error?.stack) {
    parts.push(`STACK TRACE:\n${entry.error.stack}`)
  }

  if (recentLogs.length > 0) {
    parts.push(`RECENT LOGS (chronological, most recent last):\n${recentLogs.join('\n')}`)
  }

  if (entry.meta && Object.keys(entry.meta).length > 0) {
    parts.push(`METADATA: ${JSON.stringify(entry.meta, null, 2)}`)
  }

  return parts.join('\n\n')
}

function parseResponse(raw: string): Omit<AiExplanation, 'raw'> {
  try {
    const cleaned = raw.trim().replace(/^```json\n?/, '').replace(/\n?```$/, '')
    const parsed = JSON.parse(cleaned)
    return {
      summary: parsed.summary ?? 'Unable to parse summary',
      likelyCause: parsed.likelyCause ?? 'Unknown',
      suggestion: parsed.suggestion ?? 'Check application logs',
      severity: ['low', 'medium', 'high', 'critical'].includes(parsed.severity)
        ? parsed.severity
        : 'high',
    }
  } catch {
    return {
      summary: 'AI response could not be parsed',
      likelyCause: 'Unknown — raw response: ' + raw.slice(0, 200),
      suggestion: 'Check your LLM config and try again',
      severity: 'high',
    }
  }
}

// ─── Provider implementations ─────────────────────────────────────────────────

async function callOllama(
  config: Extract<LLMConfig, { provider: 'ollama' }>,
  prompt: string,
): Promise<string> {
  const baseUrl = config.baseUrl ?? 'http://localhost:11434'
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model,
      stream: false,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!res.ok) throw new Error(`Ollama error: ${res.status} ${res.statusText}`)
  const data = await res.json() as { message: { content: string } }
  return data.message.content
}

async function callOpenAICompatible(
  url: string,
  apiKey: string,
  model: string,
  prompt: string,
): Promise<string> {
  const res = await fetch(`${url}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
    }),
  })
  if (!res.ok) throw new Error(`LLM API error: ${res.status} ${res.statusText}`)
  const data = await res.json() as { choices: [{ message: { content: string } }] }
  return data.choices[0].message.content
}

async function callAnthropic(
  config: Extract<LLMConfig, { provider: 'anthropic' }>,
  prompt: string,
): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 512,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) throw new Error(`Anthropic error: ${res.status} ${res.statusText}`)
  const data = await res.json() as { content: [{ text: string }] }
  return data.content[0].text
}

// ─── Main router ──────────────────────────────────────────────────────────────

export async function explainWithLLM(
  config: LLMConfig,
  entry: LogEntry,
  recentLogs: string[],
  service?: string,
): Promise<AiExplanation> {
  const prompt = buildPrompt(entry, recentLogs)
  let rawResponse: string

  switch (config.provider) {
    case 'ollama':
      rawResponse = await callOllama(config, prompt)
      break
    case 'anthropic':
      rawResponse = await callAnthropic(config, prompt)
      break
    case 'openai':
      rawResponse = await callOpenAICompatible(
        config.baseUrl ?? 'https://api.openai.com/v1',
        config.apiKey,
        config.model,
        prompt,
      )
      break
    case 'groq':
      rawResponse = await callOpenAICompatible(
        'https://api.groq.com/openai/v1',
        config.apiKey,
        config.model,
        prompt,
      )
      break
    default:
      throw new Error(`[log-sage] Unknown LLM provider`)
  }

  const parsed = parseResponse(rawResponse)

  return {
    ...parsed,
    raw: {
      error: entry.message,
      stackTrace: entry.error?.stack,
      recentLogs,
      service,
      timestamp: entry.timestamp,
    },
  }
}
