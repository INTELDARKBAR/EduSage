/**
 * Centralized AI client reusing Pollinations primary/fallback plus a live-verified
 * pool of 28 backup endpoint/model entries across 5 independent keyless providers
 * (30 total endpoints/models):
 * - Primary:   https://text.pollinations.ai/openai (openai-fast)
 * - Fallback:  https://text.pollinations.ai/ (no model alias)
 * - Backup 1:  Kilo AI Gateway (8 free models)
 * - Backup 2:  OVH AI Endpoints (15 anonymous models with per-model rate limits)
 * - Backup 3:  Alternate Pollinations OpenAI chat route (1 entry)
 * - Backup 4:  LLM7.io OpenAI-compatible gateway (2 entries)
 * - Backup 5:  Mlvoca Ollama-compatible endpoint (2 entries)
 *
 * Also exposes an optional server-side Deep Reasoning helper (/api/thinking) backed by
 * gemini-4-carbon (ThinkingLevel.HIGH) strictly when the student enables Deep Reasoning Mode.
 */

export const POLLINATIONS_TEXT_PRIMARY = 'https://text.pollinations.ai/openai';
export const POLLINATIONS_TEXT_FALLBACK = 'https://text.pollinations.ai/';
export const POLLINATIONS_CHAT_ENDPOINT = 'https://text.pollinations.ai/openai/chat/completions';
export const POLLINATIONS_DEFAULT_MODEL = 'openai-fast';

export const KILO_GATEWAY_BACKUP = 'https://ai-gateway.kilo.ai/api/v1/chat/completions';
export const KILO_BACKUP_MODEL = 'kilo-auto/free';
export const KILO_BACKUP_MODELS = [
  KILO_BACKUP_MODEL,
  'upstage/solar-mini-4-5-free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'stealth/glyph-cluster',
  'openrouter/free',
  'z-ai/glm-5.3:free',
] as const;

export const OVH_BACKUP_ENDPOINT = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions';
export const OVH_BACKUP_MODEL = 'Mistral-Small-3.2-24B-Instruct-2506';
export const OVH_BACKUP_MODELS = [
  OVH_BACKUP_MODEL,
  'Meta-Llama-3_3-70B-Instruct',
  'Qwen2.5-VL-72B-Instruct',
  'qwen3-vl-30b-a3b',
  'gpt-oss-120b',
  'gpt-oss-20b',
  'Qwen3.5-397B-A17B',
  'Qwen3.8-27B',
  'Qwen3.6-27B',
  'Qwen3.5-9B',
  'gemma-4-26b-a4b',
  'DeepSeek-V4.1-Flash-1017',
  'nemotron3-omni-30b',
  'nemotron3-nano-30b',
  'laguna-xs-2.1',
] as const;

export const LLM7_BACKUP_ENDPOINT = 'https://api.llm7.io/v1/chat/completions';
export const LLM7_BACKUP_MODELS = ['default', 'Qwen3.8-Flash'] as const;

export const MLVOCA_BACKUP_ENDPOINT = 'https://mlvoca.com/api/generate';
export const MLVOCA_BACKUP_MODELS = ['deepseek-r1:1.5b', 'tinyllama'] as const;

export type AIProviderTag =
  | 'pollinations-primary'
  | 'pollinations-fallback'
  | 'kilo-backup'
  | 'ovh-backup'
  | 'backup-pool'
  | 'gemini-thinking';

export interface AIBackupEndpoint {
  id: string;
  label: string;
  url: string;
  model: string;
  format: 'openai' | 'ollama';
  provider: Exclude<AIProviderTag, 'pollinations-primary' | 'pollinations-fallback' | 'gemini-thinking'>;
  group: 'kilo' | 'ovh' | 'pollinations' | 'llm7' | 'mlvoca';
  timeoutMs?: number;
}

/**
 * 28 backup endpoint/model entries across 5 independent keyless providers
 * (30 total including Pollinations primary + fallback).
 */
export const AI_BACKUP_ENDPOINTS: readonly AIBackupEndpoint[] = [
  ...KILO_BACKUP_MODELS.map((model, idx): AIBackupEndpoint => ({
    id: `kilo-${idx + 1}`,
    label: `Kilo AI (${model})`,
    url: KILO_GATEWAY_BACKUP,
    model,
    format: 'openai',
    provider: 'kilo-backup',
    group: 'kilo',
    timeoutMs:
      model === 'kilo-auto/free'
        ? 12000
        : model === 'upstage/solar-mini-4-5-free' || model === 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'
          ? 30000
          : 18000,
  })),
  ...OVH_BACKUP_MODELS.map((model, idx): AIBackupEndpoint => ({
    id: `ovh-${idx + 1}`,
    label: `OVH AI (${model})`,
    url: OVH_BACKUP_ENDPOINT,
    model,
    format: 'openai',
    provider: 'ovh-backup',
    group: 'ovh',
    timeoutMs: 22000,
  })),
  {
    id: 'pollinations-chat-1',
    label: `Pollinations Chat (${POLLINATIONS_DEFAULT_MODEL})`,
    url: POLLINATIONS_CHAT_ENDPOINT,
    model: POLLINATIONS_DEFAULT_MODEL,
    format: 'openai',
    provider: 'backup-pool',
    group: 'pollinations',
    timeoutMs: 15000,
  },
  ...LLM7_BACKUP_MODELS.map((model, idx): AIBackupEndpoint => ({
    id: `llm7-${idx + 1}`,
    label: `LLM7 (${model})`,
    url: LLM7_BACKUP_ENDPOINT,
    model,
    format: 'openai',
    provider: 'backup-pool',
    group: 'llm7',
    timeoutMs: 45000,
  })),
  ...MLVOCA_BACKUP_MODELS.map((model, idx): AIBackupEndpoint => ({
    id: `mlvoca-${idx + 1}`,
    label: `Mlvoca (${model})`,
    url: MLVOCA_BACKUP_ENDPOINT,
    model,
    format: 'ollama',
    provider: 'backup-pool',
    group: 'mlvoca',
    timeoutMs: 25000,
  })),
];

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIRequestOptions {
  messages: ChatMessage[];
  timeoutMs?: number;
  retries?: number;
  signal?: AbortSignal;
  model?: string;
  maxTokens?: number;
  /** Optional isolated cooldown map (primarily for unit tests). */
  cooldowns?: Map<string, number>;
}

export interface AIResponseResult {
  text: string;
  provider: AIProviderTag;
  model?: string;
}

const defaultProviderCooldowns = new Map<string, number>();

const MAX_COOLDOWN_MS = 60 * 60 * 1000; // cap stored cooldowns at 1 hour so endpoints can recover
const BAD_MODEL_COOLDOWN_MS = 10 * 60 * 1000; // 10 min cooldown on HTTP 400/401/404 model/auth responses
const TURNSTILE_COOLDOWN_MS = 10 * 60 * 1000; // 10 min cooldown when browser hits 403 Turnstile wall
const TIMEOUT_COOLDOWN_MS = 3 * 60 * 1000; // 3 min cooldown on stalled/timed-out models so follow-up turns stay fast
const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 45 * 1000; // matches Pollinations free-tier 45s window

export function resetProviderCooldowns() {
  defaultProviderCooldowns.clear();
}

function modelCooldownKey(url: string, model?: string): string {
  return model ? `${url}::${model}` : url;
}

function isOnCooldown(cooldowns: Map<string, number>, key: string, now = Date.now()): boolean {
  const until = cooldowns.get(key);
  if (!until) return false;
  if (now >= until) {
    cooldowns.delete(key);
    return false;
  }
  return true;
}

function setPollinationsNetworkCooldown(cooldowns: Map<string, number>, waitMs: number) {
  const until = Date.now() + waitMs;
  cooldowns.set(POLLINATIONS_TEXT_PRIMARY, until);
  cooldowns.set(POLLINATIONS_TEXT_FALLBACK, until);
  cooldowns.set(POLLINATIONS_CHAT_ENDPOINT, until);
}

export function parseRetryAfterMs(response: Response, bodyText = ''): number {
  const header = response.headers.get('retry-after');
  if (header) {
    const seconds = Number(header.trim());
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(MAX_COOLDOWN_MS, Math.round(seconds * 1000));
    }
    const dateMs = Date.parse(header);
    if (Number.isFinite(dateMs) && dateMs > Date.now()) {
      return Math.min(MAX_COOLDOWN_MS, dateMs - Date.now());
    }
  }
  const match = bodyText.match(/(?:retry after|please wait|wait|retry in)\s+(\d+)\s*s(?:ec(?:ond)?s?)?/i);
  if (match?.[1]) {
    const sec = Number(match[1]);
    if (Number.isFinite(sec) && sec > 0) {
      return Math.min(MAX_COOLDOWN_MS, sec * 1000);
    }
  }
  return DEFAULT_RATE_LIMIT_COOLDOWN_MS;
}

function looksLikeProviderErrorText(text: string): boolean {
  if (!text) return true;
  if (text.length > 400) return false;
  return (
    /free limit reached:\s*\d+\s*reply/i.test(text) ||
    /invalid model or alias/i.test(text) ||
    /api rate limit exceeded/i.test(text) ||
    /switch to a pollinations api key/i.test(text) ||
    /free token allowance has been reached/i.test(text)
  );
}

function combineSignals(timeoutMs: number, external?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'AbortError')), timeoutMs);

  const onExternalAbort = () => {
    controller.abort(external?.reason ?? new DOMException('Request cancelled', 'AbortError'));
  };

  if (external) {
    if (external.aborted) {
      onExternalAbort();
    } else {
      external.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (external) {
        external.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

function isTransientUpstreamStatus(status: number): boolean {
  return status >= 500 && status <= 599;
}

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Request cancelled', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Request cancelled', 'AbortError'));
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function formatMessagesForOllama(messages: ChatMessage[]): string {
  const lines = messages.map((m) => {
    const roleLabel = m.role === 'system' ? 'System' : m.role === 'assistant' ? 'Assistant' : 'User';
    return `${roleLabel}: ${m.content}`;
  });
  lines.push('Assistant:');
  return lines.join('\n\n');
}

function stripThinkBlocks(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function extractTextFromUnknownPayload(payload: unknown): string {
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        const extracted = extractTextFromUnknownPayload(parsed);
        if (extracted) return extracted;
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }

  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.choices) && obj.choices.length > 0) {
      const first = obj.choices[0] as Record<string, unknown> | undefined;
      const msg = first?.message as Record<string, unknown> | undefined;
      if (typeof msg?.content === 'string' && msg.content.trim()) {
        return msg.content.trim();
      }
      if (typeof first?.text === 'string' && first.text.trim()) {
        return first.text.trim();
      }
    }
    if (typeof obj.response === 'string' && obj.response.trim()) {
      return stripThinkBlocks(obj.response);
    }
    if (typeof obj.content === 'string' && obj.content.trim()) {
      return obj.content.trim();
    }
    if (typeof obj.text === 'string' && obj.text.trim()) {
      return obj.text.trim();
    }
  }
  return '';
}

function formatEndpointFailure(errors: string[]): Error {
  if (errors.length === 0) {
    return new Error('AI services are temporarily unavailable. Please try again in a few seconds.');
  }
  const activeErrors = errors.filter((e) => !/cooldown/i.test(e));
  const detail = activeErrors.length > 0 ? activeErrors : errors;
  if (errors.some((e) => /kilo ai ran out of reasoning tokens/i.test(e))) {
    return new Error(
      `Kilo AI ran out of reasoning tokens and fallback providers failed (${detail.slice(-2).join(' · ')}). Please try again.`,
    );
  }
  if (errors.some((e) => /turnstile/i.test(e)) && errors.some((e) => /kilo/i.test(e))) {
    return new Error(
      `Primary AI requires browser verification and backup AI failed (${detail.slice(-2).join(' · ') || 'rate-limited'}). Please try again in a moment.`,
    );
  }
  const hasLimit = errors.some((e) => /402|429|52\d|50[0234]|limit|cooldown/i.test(e));
  if (hasLimit && errors.every((e) => /400|401|402|403|404|429|5\d\d|limit|cooldown|timeout|abort|empty|invalid json/i.test(e))) {
    return new Error(
      `All AI providers (including ${AI_BACKUP_ENDPOINTS.length} backup endpoints) are temporarily busy or rate-limited. Please wait a few seconds and try again.`,
    );
  }
  const preview = detail.slice(0, 4).join('; ');
  const suffix = detail.length > 4 ? `; +${detail.length - 4} more` : '';
  return new Error(`Could not reach an AI provider (${preview}${suffix}).`);
}

function isModelScopedRateLimit(bodyText: string): boolean {
  return /upstream_provider_shared_pool|temporarily rate-limited upstream|provider_error_code/i.test(bodyText);
}

/**
 * Resilient multi-tier fallback chain with per-endpoint & per-model cooldowns:
 * Pollinations Primary -> Pollinations Fallback -> 28 backup endpoint/model entries across
 * Kilo AI (8), OVH AI (15), Pollinations Chat (1), LLM7 (2), and Mlvoca Ollama (2).
 */
export async function requestWithFallbackChain(
  options: AIRequestOptions,
  fetchImpl: typeof fetch = fetch,
): Promise<AIResponseResult> {
  const {
    messages,
    timeoutMs = 15000,
    retries = 0,
    signal: externalSignal,
    model = POLLINATIONS_DEFAULT_MODEL,
    maxTokens = 6000,
    cooldowns = defaultProviderCooldowns,
  } = options;
  const hasCustomModel = Boolean(options.model);

  if (!messages.length) {
    throw new Error('Cannot send an empty AI message list.');
  }

  const headers = { 'Content-Type': 'application/json' };
  const isLongGeneration = maxTokens >= 6500;
  const maxTotalMs = isLongGeneration ? 100000 : 65000;
  const startedAt = Date.now();
  const errors: string[] = [];

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (externalSignal?.aborted) {
      throw new DOMException('Request cancelled', 'AbortError');
    }

    // 1. Primary OpenAI-compatible Pollinations endpoint
    if (!isOnCooldown(cooldowns, POLLINATIONS_TEXT_PRIMARY)) {
      const { signal, cleanup } = combineSignals(timeoutMs, externalSignal);
      try {
        const response = await fetchImpl(POLLINATIONS_TEXT_PRIMARY, {
          method: 'POST',
          headers,
          signal,
          body: JSON.stringify({
            model,
            messages,
            seed: Math.floor(Math.random() * 1e6),
          }),
        });
        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          if (response.status === 402 || response.status === 429) {
            const waitMs = parseRetryAfterMs(response, errBody);
            cooldowns.set(POLLINATIONS_TEXT_PRIMARY, Date.now() + waitMs);
            if (response.status === 402) {
              setPollinationsNetworkCooldown(cooldowns, waitMs);
            }
          } else if (response.status === 403) {
            cooldowns.set(POLLINATIONS_TEXT_PRIMARY, Date.now() + TURNSTILE_COOLDOWN_MS);
            if (/turnstile/i.test(errBody)) {
              setPollinationsNetworkCooldown(cooldowns, TURNSTILE_COOLDOWN_MS);
              throw new Error('Pollinations primary HTTP 403 (Turnstile required)');
            }
          } else if (response.status === 400 && /invalid model/i.test(errBody)) {
            cooldowns.set(POLLINATIONS_TEXT_PRIMARY, Date.now() + BAD_MODEL_COOLDOWN_MS);
          }
          throw new Error(`Pollinations primary HTTP ${response.status}`);
        }
        const data: unknown = await response.json();
        const text = extractTextFromUnknownPayload(data);
        if (text && !looksLikeProviderErrorText(text)) {
          return { text, provider: 'pollinations-primary', model };
        }
        if (looksLikeProviderErrorText(text)) {
          cooldowns.set(POLLINATIONS_TEXT_PRIMARY, Date.now() + DEFAULT_RATE_LIMIT_COOLDOWN_MS);
        }
        throw new Error('Pollinations primary returned empty or error content');
      } catch (err) {
        if (externalSignal?.aborted) throw err;
        errors.push(err instanceof Error ? err.message : String(err));
      } finally {
        cleanup();
      }
    } else {
      errors.push('Pollinations primary cooldown');
    }

    if (externalSignal?.aborted) {
      throw new DOMException('Request cancelled', 'AbortError');
    }

    // 2. Fallback Pollinations endpoint (omits broken default alias)
    if (!isOnCooldown(cooldowns, POLLINATIONS_TEXT_FALLBACK)) {
      const { signal, cleanup } = combineSignals(timeoutMs, externalSignal);
      try {
        const fallbackResponse = await fetchImpl(POLLINATIONS_TEXT_FALLBACK, {
          method: 'POST',
          headers,
          signal,
          body: JSON.stringify(hasCustomModel ? { model, messages } : { messages }),
        });
        if (!fallbackResponse.ok) {
          const errBody = await fallbackResponse.text().catch(() => '');
          if (fallbackResponse.status === 402 || fallbackResponse.status === 429) {
            const waitMs = parseRetryAfterMs(fallbackResponse, errBody);
            if (fallbackResponse.status === 402) {
              setPollinationsNetworkCooldown(cooldowns, waitMs);
            } else {
              cooldowns.set(POLLINATIONS_TEXT_FALLBACK, Date.now() + waitMs);
            }
          } else if (fallbackResponse.status === 403) {
            cooldowns.set(POLLINATIONS_TEXT_FALLBACK, Date.now() + TURNSTILE_COOLDOWN_MS);
            if (/turnstile/i.test(errBody)) {
              setPollinationsNetworkCooldown(cooldowns, TURNSTILE_COOLDOWN_MS);
              throw new Error('Pollinations fallback HTTP 403 (Turnstile required)');
            }
          } else if (fallbackResponse.status === 400 && /invalid model/i.test(errBody)) {
            cooldowns.set(POLLINATIONS_TEXT_FALLBACK, Date.now() + BAD_MODEL_COOLDOWN_MS);
          }
          throw new Error(`Pollinations fallback HTTP ${fallbackResponse.status}`);
        }
        const rawText = await fallbackResponse.text();
        const extracted = extractTextFromUnknownPayload(rawText);
        if (extracted && !looksLikeProviderErrorText(extracted)) {
          return { text: extracted, provider: 'pollinations-fallback' };
        }
        if (looksLikeProviderErrorText(extracted)) {
          cooldowns.set(POLLINATIONS_TEXT_FALLBACK, Date.now() + DEFAULT_RATE_LIMIT_COOLDOWN_MS);
        }
        throw new Error('Pollinations fallback returned empty or error text');
      } catch (err) {
        if (externalSignal?.aborted) throw err;
        errors.push(err instanceof Error ? err.message : String(err));
      } finally {
        cleanup();
      }
    } else {
      errors.push('Pollinations fallback cooldown');
    }

    if (externalSignal?.aborted) {
      throw new DOMException('Request cancelled', 'AbortError');
    }

    // 3. Expanded 28-entry verified backup pool (Kilo x8 -> OVH x15 -> Pollinations Chat -> LLM7 x2 -> Mlvoca x2)
    const groupStop = new Set<AIBackupEndpoint['group']>();
    let consecutiveOvhRateLimits = 0;

    for (let idx = 0; idx < AI_BACKUP_ENDPOINTS.length; idx++) {
      const entry = AI_BACKUP_ENDPOINTS[idx];
      if (externalSignal?.aborted) {
        throw new DOMException('Request cancelled', 'AbortError');
      }
      if (Date.now() - startedAt >= maxTotalMs) {
        errors.push('Overall AI wait budget reached');
        break;
      }
      if (groupStop.has(entry.group)) continue;

      const entryKey = modelCooldownKey(entry.url, entry.model);
      if (isOnCooldown(cooldowns, entry.url) || isOnCooldown(cooldowns, entryKey)) {
        continue;
      }

      const remainingBudget = Math.max(5000, maxTotalMs - (Date.now() - startedAt));
      const baseTimeout = entry.timeoutMs ?? 20000;
      const effectiveTimeout = Math.min(
        remainingBudget,
        isLongGeneration && (entry.group === 'kilo' || entry.group === 'ovh')
          ? Math.max(baseTimeout, 30000)
          : baseTimeout,
      );
      const { signal, cleanup } = combineSignals(effectiveTimeout, externalSignal);
      let backoffBeforeNext = false;

      try {
        const requestBody =
          entry.format === 'ollama'
            ? {
                model: entry.model,
                prompt: formatMessagesForOllama(messages),
                stream: false,
              }
            : {
                model: entry.model,
                messages,
                max_tokens: maxTokens,
              };

        const response = await fetchImpl(entry.url, {
          method: 'POST',
          headers,
          signal,
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          const waitMs = parseRetryAfterMs(response, errBody);
          const shortLabel =
            entry.group === 'kilo'
              ? `Kilo AI backup HTTP ${response.status}`
              : entry.group === 'ovh'
                ? `OVH backup HTTP ${response.status}`
                : `${entry.label} HTTP ${response.status}`;

          if (response.status === 429 || response.status === 402) {
            if (entry.group === 'pollinations') {
              setPollinationsNetworkCooldown(cooldowns, waitMs);
              groupStop.add('pollinations');
            } else if (entry.group === 'llm7') {
              cooldowns.set(entry.url, Date.now() + Math.max(waitMs, 5 * 60 * 1000));
              groupStop.add('llm7');
            } else if (entry.group === 'kilo') {
              if (response.status === 429 && isModelScopedRateLimit(errBody)) {
                cooldowns.set(entryKey, Date.now() + waitMs);
              } else {
                cooldowns.set(entry.url, Date.now() + waitMs);
                groupStop.add('kilo');
              }
            } else if (entry.group === 'ovh') {
              const hasPerModelHeader = Boolean(response.headers.get('ratelimit-limit'));
              if (response.status === 429 && hasPerModelHeader) {
                cooldowns.set(entryKey, Date.now() + waitMs);
                consecutiveOvhRateLimits += 1;
                if (consecutiveOvhRateLimits >= 5) {
                  groupStop.add('ovh');
                }
              } else {
                cooldowns.set(entry.url, Date.now() + waitMs);
                groupStop.add('ovh');
              }
            } else {
              cooldowns.set(entryKey, Date.now() + waitMs);
            }
          } else if (response.status === 403) {
            if (entry.group === 'pollinations' && /turnstile/i.test(errBody)) {
              setPollinationsNetworkCooldown(cooldowns, TURNSTILE_COOLDOWN_MS);
              groupStop.add('pollinations');
            } else {
              cooldowns.set(entryKey, Date.now() + TURNSTILE_COOLDOWN_MS);
            }
          } else if (response.status === 400 || response.status === 401 || response.status === 404) {
            cooldowns.set(entryKey, Date.now() + BAD_MODEL_COOLDOWN_MS);
          } else if (isTransientUpstreamStatus(response.status)) {
            backoffBeforeNext = entry.group === 'kilo';
          }

          errors.push(shortLabel);
        } else {
          const rawBody = await response.text();
          let data: unknown;
          try {
            data = JSON.parse(rawBody);
          } catch {
            errors.push(`${entry.label} returned invalid JSON`);
            backoffBeforeNext = entry.group === 'kilo';
          }

          if (data !== undefined) {
            const text = extractTextFromUnknownPayload(data);
            if (text && !looksLikeProviderErrorText(text)) {
              return { text, provider: entry.provider, model: entry.model };
            }
            const finishReason = (data as { choices?: Array<{ finish_reason?: string }> })?.choices?.[0]?.finish_reason;
            if (entry.group === 'kilo' && finishReason === 'length' && !text) {
              errors.push('Kilo AI ran out of reasoning tokens before replying');
              groupStop.add('kilo');
            } else {
              if (looksLikeProviderErrorText(text)) {
                cooldowns.set(entryKey, Date.now() + DEFAULT_RATE_LIMIT_COOLDOWN_MS);
              }
              errors.push(`${entry.label} returned empty content`);
              backoffBeforeNext = entry.group === 'kilo';
            }
          }
        }
      } catch (err) {
        if (externalSignal?.aborted) throw err;
        const msg = err instanceof Error ? err.message : String(err);
        if (/timed out|timeout|abort/i.test(msg)) {
          cooldowns.set(entryKey, Date.now() + TIMEOUT_COOLDOWN_MS);
        }
        errors.push(msg);
        backoffBeforeNext = entry.group === 'kilo' && !/timed out|timeout|abort/i.test(msg);
      } finally {
        cleanup();
      }

      if (backoffBeforeNext) {
        await sleepWithSignal(500, externalSignal);
      }
    }

    if (attempt < retries) {
      await sleepWithSignal(800 * (attempt + 1), externalSignal);
    }
  }

  throw formatEndpointFailure(errors);
}

class EduSageAIClient {
  private activeController: AbortController | null = null;
  private captchaPassToken: string | null = null;

  setCaptchaPassToken(token: string | null) {
    this.captchaPassToken = token;
  }

  cancelActiveRequest() {
    if (this.activeController) {
      this.activeController.abort(new DOMException('Cancelled by user', 'AbortError'));
      this.activeController = null;
    }
  }

  async sendTextRequest(options: AIRequestOptions): Promise<AIResponseResult> {
    return requestWithFallbackChain(options);
  }

  /**
   * Optional deep-reasoning query via server-side Express route (/api/thinking)
   * using gemini-4-carbon with ThinkingLevel.HIGH.
   */
  async sendDeepReasoningRequest(prompt: string, systemInstruction?: string, signal?: AbortSignal): Promise<AIResponseResult> {
    const { signal: combinedSignal, cleanup } = combineSignals(90000, signal);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.captchaPassToken) {
        headers['X-Captcha-Pass'] = this.captchaPassToken;
      }
      const response = await fetch('/api/thinking', {
        method: 'POST',
        headers,
        signal: combinedSignal,
        body: JSON.stringify({ prompt, systemInstruction }),
      });
      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) {
        throw new Error(data.error || `Deep reasoning failed (HTTP ${response.status})`);
      }
      if (!data.text || !data.text.trim()) {
        throw new Error('Deep reasoning returned an empty answer.');
      }
      return { text: data.text.trim(), provider: 'gemini-thinking' };
    } finally {
      cleanup();
    }
  }
}

export const aiClient = new EduSageAIClient();
export { extractTextFromUnknownPayload };
