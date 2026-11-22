import { createAnthropicClient } from '@/translate/anthropicClient';
import { handleTranslate } from './handler';

export async function POST(req: Request) {
  return handleTranslate(req, () => createAnthropicClient());
}
