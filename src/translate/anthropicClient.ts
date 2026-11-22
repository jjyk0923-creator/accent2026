import Anthropic from '@anthropic-ai/sdk';
import type { LlmClient } from './translate';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const DEFAULT_MODEL = 'claude-sonnet-5-5';
const MAX_TOKENS = 1500;
const TIMEOUT_MS = 30_000;

export function createAnthropicClient(
  env: { apiKey?: string; model?: string } = {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.TRANSLATE_MODEL,
  },
): LlmClient {
  if (!env.apiKey) throw new ConfigError('ANTHROPIC_API_KEY가 설정되지 않았어요.');
  const client = new Anthropic({ apiKey: env.apiKey, timeout: TIMEOUT_MS });
  const model = env.model || DEFAULT_MODEL;
  return {
    async complete({ system, user }) {
      const res = await client.messages.create({
        model,
        max_tokens: MAX_TOKENS,
        system,
        messages: [{ role: 'user', content: user }],
      });
      return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    },
  };
}
