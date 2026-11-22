import { describe, expect, it } from 'vitest';
import { handleTranslate } from '@/app/api/translate/handler';
import { ConfigError, createAnthropicClient } from '@/translate/anthropicClient';
import type { LlmClient } from '@/translate/translate';

const GOOD = JSON.stringify({
  easyKo: '저기, 그거 좀 갖다주세요.',
  en: 'Hey, could you bring me that thing?',
  region: null,
  regionConfidence: 0,
  candidates: [],
  isStandard: false,
  words: [],
  nuance: { warmth: 4, formality: 2, summary: '친근한 부탁이에요.' },
});

const llmReturning = (reply: string | Error): LlmClient => ({
  async complete() {
    if (reply instanceof Error) throw reply;
    return reply;
  },
});

const post = (body: unknown) =>
  new Request('http://localhost/api/translate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('POST /api/translate handler', () => {
  it('returns 200 with the translation', async () => {
    const res = await handleTranslate(post({ text: '아따 거시기 허니께' }), () => llmReturning(GOOD));
    expect(res.status).toBe(200);
    expect((await res.json()).easyKo).toContain('갖다주세요');
  });

  it('returns 400 EMPTY for a missing, blank, or malformed body', async () => {
    for (const body of [{}, { text: '  ' }, 'not json']) {
      const res = await handleTranslate(post(body), () => llmReturning(GOOD));
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe('EMPTY');
    }
  });

  it('returns 400 TOO_LONG for 301 characters', async () => {
    const res = await handleTranslate(post({ text: '가'.repeat(301) }), () => llmReturning(GOOD));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('TOO_LONG');
  });

  it('returns 502 LLM_FAILED when the model call fails', async () => {
    const res = await handleTranslate(post({ text: '거시기' }), () => llmReturning(new Error('down')));
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe('LLM_FAILED');
  });

  it('returns 502 BAD_OUTPUT when the model keeps returning garbage', async () => {
    const res = await handleTranslate(post({ text: '거시기' }), () => llmReturning('garbage'));
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe('BAD_OUTPUT');
  });

  it('ignores an unknown regionHint instead of failing', async () => {
    const res = await handleTranslate(post({ text: '거시기', regionHint: 'mars' }), () => llmReturning(GOOD));
    expect(res.status).toBe(200);
  });

  it('returns a config error without leaking the API key when the key is missing', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-secret-test-key';
    const res = await handleTranslate(post({ text: '거시기' }), () => {
      throw new ConfigError('ANTHROPIC_API_KEY가 설정되지 않았어요.');
    });
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).not.toContain('sk-secret-test-key');
    delete process.env.ANTHROPIC_API_KEY;
  });
});

describe('createAnthropicClient', () => {
  it('throws ConfigError when no API key is given', () => {
    expect(() => createAnthropicClient({ apiKey: '', model: 'm' })).toThrow(ConfigError);
  });
});
