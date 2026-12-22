import { handleDownload } from '../../../lib/handlers';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handleDownload(new URL(req.url), {
    fetch,
    pexelsKey: process.env.PEXELS_API_KEY,
    openverseId: process.env.OPENVERSE_CLIENT_ID,
    openverseSecret: process.env.OPENVERSE_CLIENT_SECRET,
    // Netlify 함수(Lambda)의 응답은 20MB까지라 큰 파일은 원본 주소로 넘긴다.
    maxBytes: process.env.AWS_LAMBDA_FUNCTION_NAME ? 18 * 1024 * 1024 : undefined,
  });
}
