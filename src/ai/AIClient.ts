/**
 * Centralized AI client reusing the exact Pollinations methodology from shotin.html:
 * - Primary:  https://text.pollinations.ai/openai (OpenAI-compatible POST)
 * - Fallback: https://text.pollinations.ai/ (POST returning text or JSON)
 * - 60s AbortController timeout, retry mechanism, request cancellation, response validation.
 *
 * Also exposes an optional server-side Deep Reasoning helper (/api/thinking) backed by
 * gemini-4-carbon (ThinkingLevel.HIGH) strictly when the student enables Deep Reasoning Mode.
 */

export const POLLINATIONS_TEXT_PRIMARY = 'https://text.pollinations.ai/openai';
export const POLLINATIONS_TEXT_FALLBACK = 'https://text.pollinations.ai/';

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
}

export interface AIResponseResult {
  text: string;
  provider: 'pollinations-primary' | 'pollinations-fallback' | 'gemini-thinking';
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

function extractTextFromUnknownPayload(payload: unknown): string {
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (!trimmed) return '';
    // If fallback returned JSON string, try extracting choices[0].message.content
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
    if (typeof obj.content === 'string' && obj.content.trim()) {
      return obj.content.trim();
    }
    if (typeof obj.text === 'string' && obj.text.trim()) {
      return obj.text.trim();
    }
  }
  return '';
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
    const {
      messages,
      timeoutMs = 60000,
      retries = 1,
      signal: externalSignal,
      model = 'openai',
    } = options;

    if (!messages.length) {
      throw new Error('Cannot send an empty AI message list.');
    }

    const headers = { 'Content-Type': 'application/json' };
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      if (externalSignal?.aborted) {
        throw new DOMException('Request cancelled', 'AbortError');
      }

      const { signal, cleanup } = combineSignals(timeoutMs, externalSignal);
      try {
        // 1. Primary OpenAI-compatible Pollinations endpoint (from shotin.html)
        try {
          const response = await fetch(POLLINATIONS_TEXT_PRIMARY, {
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
            throw new Error(`Primary endpoint HTTP ${response.status}`);
          }
          const data: unknown = await response.json();
          const text = extractTextFromUnknownPayload(data);
          if (text) {
            return { text, provider: 'pollinations-primary' };
          }
          throw new Error('Primary endpoint returned empty content');
        } catch (primaryErr) {
          if (signal.aborted) throw primaryErr;

          // 2. Fallback Pollinations endpoint (from shotin.html)
          const fallbackResponse = await fetch(POLLINATIONS_TEXT_FALLBACK, {
            method: 'POST',
            headers,
            signal,
            body: JSON.stringify({
              model,
              messages,
            }),
          });
          if (!fallbackResponse.ok) {
            throw new Error(`Fallback endpoint HTTP ${fallbackResponse.status}`);
          }
          const rawText = await fallbackResponse.text();
          const extracted = extractTextFromUnknownPayload(rawText);
          if (!extracted) {
            throw new Error('Fallback endpoint returned empty text');
          }
          return { text: extracted, provider: 'pollinations-fallback' };
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (externalSignal?.aborted) {
          throw lastError;
        }
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      } finally {
        cleanup();
      }
    }

    throw lastError ?? new Error('All AI endpoints failed.');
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
