import { NextResponse, type NextRequest } from 'next/server';
import { checkAccess } from './lib/auth';

export async function proxy(request: NextRequest) {
  const denied = await checkAccess(request.headers.get('authorization'), {
    password: process.env.APP_PASSWORD,
    production: process.env.NODE_ENV === 'production',
  });
  return denied ?? NextResponse.next();
}
