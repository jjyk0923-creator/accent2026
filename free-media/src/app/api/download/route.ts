import { handleDownload } from '../../../lib/handlers';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handleDownload(new URL(req.url), {
    fetch,
    pexelsKey: process.env.PEXELS_API_KEY,
    openverseId: process.env.OPENVERSE_CLIENT_ID,
    openverseSecret: process.env.OPENVERSE_CLIENT_SECRET,
  });
}
