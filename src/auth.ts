import { sign, verify } from 'hono/jwt';
import { getCookie } from 'hono/cookie';
import { Problem } from './problem.ts';
import type { Ctx } from './registry.ts';
import { DEMO_PASSWORD, type Role, type State, type User } from './state.ts';

/**
 * Published on purpose. Tokens only unlock made-up data in a throwaway sandbox, and knowing the key lets
 * people practise with forged, tampered and expired tokens.
 */
export const JWT_KEY = 'practice-automation-public-signing-key';
export const SESSION_COOKIE = 'session';
/** The shared secret for the `twofactor` user. It is the usual documentation example. */
export const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

export type Claims = { sub: string; name: string; role: Role; jti: string; iat: number; exp: number };

export async function issueToken(user: User, seconds: number) {
  const iat = Math.floor(Date.now() / 1000);
  const claims: Claims = { sub: user.username, name: user.name, role: user.role, jti: crypto.randomUUID(), iat, exp: iat + seconds };
  return { token: await sign(claims, JWT_KEY, 'HS256'), claims };
}

function unauthorized(detail: string) {
  return new Problem(401, 'Unauthorized', detail, undefined, { 'www-authenticate': 'Bearer realm="practice"' });
}

/** Reads a bearer token, or the session cookie that the login page sets, and returns its user. */
export async function requireUser(c: Ctx, db: State, roles?: Role[]): Promise<{ user: User; claims: Claims }> {
  const header = c.req.header('authorization');
  const token = header?.match(/^Bearer\s+(.+)$/i)?.[1] ?? (header ? undefined : getCookie(c, SESSION_COOKIE));
  if (!token) throw unauthorized('Send an access token as "Authorization: Bearer <token>".');
  let claims: Claims;
  try {
    claims = (await verify(token, JWT_KEY, 'HS256')) as unknown as Claims;
  } catch (error) {
    throw unauthorized((error as Error).name === 'JwtTokenExpired' ? 'The token has expired.' : 'The token is not valid.');
  }
  const user = db.users.find((candidate) => candidate.username === claims.sub);
  if (!user || db.revoked.some((entry) => entry.jti === claims.jti)) throw unauthorized('The token is no longer valid.');
  if (roles && !roles.includes(user.role)) throw new Problem(403, 'Forbidden', `This needs the role ${roles.join(' or ')}. You are signed in as ${user.role}.`);
  return { user, claims };
}

const encoder = new TextEncoder();
const hex = (bytes: ArrayBuffer | Uint8Array) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 10_000 }, key, 256));
}

export async function hashPassword(password: string) {
  const salt = crypto.randomUUID();
  return `${salt}:${await derive(password, salt)}`;
}

export async function passwordMatches(user: User, password: string) {
  if (user.passwordHash === null) return password === DEMO_PASSWORD;
  const [salt = '', expected] = user.passwordHash.split(':');
  return (await derive(password, salt)) === expected;
}

/** RFC 6238 code for a 30 second step. `offset` moves by whole steps to allow for clock drift. */
export async function totp(offset = 0, now = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...TOTP_SECRET].map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0')).join('');
  const secret = Uint8Array.from(bits.match(/.{8}/g)!, (byte) => parseInt(byte, 2));
  const counter = new DataView(new ArrayBuffer(8));
  counter.setBigUint64(0, BigInt(Math.floor(now / 30_000) + offset));
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const digest = new DataView(await crypto.subtle.sign('HMAC', key, counter.buffer));
  const value = (digest.getUint32(digest.getUint8(19) & 0xf) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}
