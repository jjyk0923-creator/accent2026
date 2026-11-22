import { detectRegion, findMatches } from '@/dictionary/lookup';
import type { Region } from '@/dictionary/types';
import { buildPrompt, type Prompt } from './prompt';
import { BadOutputError, normalizeResult, type TranslationResult } from './schema';

export { buildPrompt };
export const MAX_INPUT_LENGTH = 300;

export type LlmClient = { complete(p: Prompt): Promise<string> };

export type TranslateErrorCode = 'EMPTY' | 'TOO_LONG' | 'LLM_FAILED' | 'BAD_OUTPUT';

export class TranslateError extends Error {
  constructor(
    public code: TranslateErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'TranslateError';
  }
}

function parseJson(reply: string): unknown {
  const fenced = reply.match(/```(?:json)?\s*([\s\S]*?)```/);
  try {
    return JSON.parse((fenced ? fenced[1] : reply).trim());
  } catch {
    throw new BadOutputError('reply is not valid JSON');
  }
}

export async function translate(
  input: { text: string; regionHint?: Region },
  deps: { llm: LlmClient },
): Promise<TranslationResult> {
  const text = input.text.trim();
  if (text === '') throw new TranslateError('EMPTY', '번역할 문장을 입력해 주세요.');
  if ([...text].length > MAX_INPUT_LENGTH) {
    throw new TranslateError('TOO_LONG', `${MAX_INPUT_LENGTH}자 이하로 입력해 주세요.`);
  }

  const matches = findMatches(text);
  const detected = detectRegion(matches);
  const guess = input.regionHint
    ? { region: input.regionHint, confidence: 1, candidates: [input.regionHint] }
    : detected;
  const prompt = buildPrompt(text, matches, guess);

  for (let attempt = 0; attempt < 2; attempt++) {
    let reply: string;
    try {
      reply = await deps.llm.complete(prompt);
    } catch {
      throw new TranslateError('LLM_FAILED', '번역 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    try {
      const result = normalizeResult(parseJson(reply), matches);
      const sources = Object.fromEntries(matches.map((m) => [m.entry.id, m.entry.source.name]));
      return {
        ...result,
        region: guess.region,
        regionConfidence: guess.confidence,
        candidates: guess.candidates,
        sources,
      };
    } catch (e) {
      if (!(e instanceof BadOutputError)) throw e;
    }
  }
  throw new TranslateError('BAD_OUTPUT', '번역 결과를 이해하지 못했어요. 다시 시도해 주세요.');
}
