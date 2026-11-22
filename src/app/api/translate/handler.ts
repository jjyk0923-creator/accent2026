import { REGIONS, type Region } from '@/dictionary/types';
import { ConfigError } from '@/translate/anthropicClient';
import { translate, TranslateError, type LlmClient } from '@/translate/translate';

const STATUS = { EMPTY: 400, TOO_LONG: 400, LLM_FAILED: 502, BAD_OUTPUT: 502 } as const;

const errorResponse = (code: string, message: string, status: number) =>
  Response.json({ error: { code, message } }, { status });

export async function handleTranslate(req: Request, getLlm: () => LlmClient): Promise<Response> {
  let body: { text?: unknown; regionHint?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const text = typeof body?.text === 'string' ? body.text : '';
  const regionHint = REGIONS.find((r) => r === body?.regionHint) as Region | undefined;

  try {
    const result = await translate({ text, regionHint }, { llm: getLlm() });
    return Response.json(result);
  } catch (e) {
    if (e instanceof TranslateError) return errorResponse(e.code, e.message, STATUS[e.code]);
    if (e instanceof ConfigError) return errorResponse('CONFIG', e.message, 500);
    return errorResponse('LLM_FAILED', '알 수 없는 오류가 발생했어요.', 502);
  }
}
