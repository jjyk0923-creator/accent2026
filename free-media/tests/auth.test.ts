import { describe, expect, it } from 'vitest';
import { checkAccess } from '../src/lib/auth';

const basic = (pw: string, user = 'me') => `Basic ${Buffer.from(`${user}:${pw}`).toString('base64')}`;
const good = 'correct-horse-battery';
const prod = { password: good, production: true };

describe('checkAccess', () => {
  it('lets the right password in, with any user name', async () => {
    expect(await checkAccess(basic(good), prod)).toBeNull();
    expect(await checkAccess(basic(good, ''), prod)).toBeNull();
  });
  it.each([null, '', 'Basic ???', 'Bearer x', basic('wrong-password-123'), basic(good + 'x')])('asks again for %s', async (h) => {
    const res = await checkAccess(h, prod);
    expect(res?.status).toBe(401);
    expect(res?.headers.get('www-authenticate')).toContain('Basic');
  });
  it('supports colons and Korean in the password', async () => {
    const pw = '비밀:번호-열두글자-이상';
    expect(await checkAccess(basic(pw), { password: pw, production: true })).toBeNull();
  });
  it.each([undefined, '', 'short'])('stays locked in production when the password is %s', async (password) => {
    expect((await checkAccess(basic(password ?? ''), { password, production: true }))?.status).toBe(503);
  });
  it('is open in development without a password', async () => {
    expect(await checkAccess(null, { production: false })).toBeNull();
  });
});
