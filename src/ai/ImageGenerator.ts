/**
 * Image generation utility reusing the exact dual-endpoint methodology from shotin.html:
 * - Primary:  https://image.pollinations.ai/prompt/
 * - Fallback: https://gen.pollinations.ai/image/
 */

export const POLLINATIONS_IMAGE_PRIMARY = 'https://image.pollinations.ai/prompt/';
export const POLLINATIONS_IMAGE_FALLBACK = 'https://gen.pollinations.ai/image/';

export interface ImageCandidateOptions {
  width?: number;
  height?: number;
  model?: string;
  seed?: number;
}

export function buildImageSources(prompt: string, options: ImageCandidateOptions = {}): [string, string] {
  const cleanPrompt = prompt.trim();
  const width = options.width ?? 768;
  const height = options.height ?? 512;
  const model = options.model ?? 'flux';
  const seed = options.seed ?? Math.floor(Math.random() * 1e6);

  const q1 = new URLSearchParams({
    width: String(width),
    height: String(height),
    model,
    seed: String(seed),
  });
  const primary = `${POLLINATIONS_IMAGE_PRIMARY}${encodeURIComponent(cleanPrompt)}?${q1.toString()}`;

  const q2 = new URLSearchParams({
    width: String(width),
    height: String(height),
    model,
    nologo: 'true',
    seed: String(seed),
  });
  const fallback = `${POLLINATIONS_IMAGE_FALLBACK}${encodeURIComponent(cleanPrompt)}?${q2.toString()}`;

  return [primary, fallback];
}

export async function loadImageWithFallback(prompt: string, options?: ImageCandidateOptions): Promise<string> {
  const sources = buildImageSources(prompt, options);
  for (const src of sources) {
    try {
      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        const timer = setTimeout(() => reject(new Error('Image load timeout')), 25000);
        img.onload = () => {
          clearTimeout(timer);
          if (img.naturalWidth > 0) resolve();
          else reject(new Error('Empty image dimensions'));
        };
        img.onerror = () => {
          clearTimeout(timer);
          reject(new Error('Image load failed'));
        };
        img.src = src;
      });
      return src;
    } catch {
      // Try next source
    }
  }
  throw new Error('Could not generate educational illustration.');
}
