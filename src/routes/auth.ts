import { z } from 'zod';
import { deleteCookie, setCookie } from 'hono/cookie';
import { hashPassword, issueToken, passwordMatches, requireUser, SESSION_COOKIE, totp } from '../auth.ts';
import { Problem } from '../problem.ts';
import { route, type Ctx, type Definition } from '../registry.ts';
import { pushCapped, type State, type User } from '../state.ts';

const tag = 'Accounts and sign-in';
const username = z.string().trim().min(3, 'Use at least 3 characters.').max(30).regex(/^[a-z0-9._-]+$/i, 'Use letters, digits, dots, dashes and underscores only.');
const email = z.email('Enter a valid email address.').max(120);
const password = z.string().min(8, 'Use at least 8 characters.').max(100)
  .regex(/[A-Z]/, 'Include an upper-case letter.').regex(/[a-z]/, 'Include a lower-case letter.').regex(/\d/, 'Include a digit.');

const publicUser = z.object({ id: z.int(), username: z.string(), email: z.string(), name: z.string(), role: z.string(), verified: z.boolean() });
const session = z.object({ accessToken: z.string(), tokenType: z.literal('Bearer'), expiresIn: z.int(), refreshToken: z.string(), user: publicUser });

const LOCK_AFTER = 5;
const LOCK_MS = 30_000;
const REFRESH_MS = 24 * 3600_000;

const present = ({ passwordHash: _, ...user }: User) => user;

async function startSession(c: Ctx, db: State, user: User, seconds: number) {
  const { token } = await issueToken(user, seconds);
  const refreshToken = crypto.randomUUID();
  pushCapped(db.refreshTokens, { token: refreshToken, userId: user.id, expiresAt: Date.now() + REFRESH_MS }, 50);
  setCookie(c, SESSION_COOKIE, token, { httpOnly: true, sameSite: 'Lax', path: '/', maxAge: seconds, secure: new URL(c.req.url).protocol === 'https:' });
  return c.json({ accessToken: token, tokenType: 'Bearer', expiresIn: seconds, refreshToken, user: present(user) });
}

function oneTimeToken(db: State, user: User, purpose: 'verify' | 'reset' | 'mfa', minutes: number) {
  const token = crypto.randomUUID();
  pushCapped(db.oneTimeTokens, { token, userId: user.id, purpose, expiresAt: Date.now() + minutes * 60_000 }, 50);
  return token;
}

function takeToken(db: State, token: string, purpose: 'verify' | 'reset' | 'mfa', consume = true): User {
  const index = db.oneTimeTokens.findIndex((entry) => entry.token === token && entry.purpose === purpose && entry.expiresAt > Date.now());
  const user = db.users.find((candidate) => candidate.id === db.oneTimeTokens[index]?.userId);
  if (!user) throw new Problem(400, 'Invalid token', 'The link or code is not valid, or it has expired.');
  if (consume) db.oneTimeTokens.splice(index, 1);
  return user;
}

function sendMail(db: State, to: string, subject: string, body: string, link: string | null) {
  pushCapped(db.mail, { id: db.nextId++, to, subject, body, link, sentAt: new Date().toISOString(), read: false }, 50);
}

const expiresIn = z.int().min(1).max(3600).default(900).describe('Seconds until the access token expires. Use a small number to practise expiry.');

export const authRoutes: Definition[] = [
  route({
    method: 'post', path: '/api/auth/register', tag, summary: 'Create a user',
    description: 'Sends a verification email to the practice inbox (`/api/mail`). No real email is ever sent. The user can sign in once verified. Never use a password you use anywhere else.',
    body: z.object({ username, email, name: z.string().trim().min(1, 'Required.').max(80), password }),
    responses: { 201: { description: 'Created', schema: publicUser }, 409: 'The username or email is taken', 422: 'A field is not valid' },
    handler: async ({ c, db, body }) => {
      const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
      const errors = [
        ...(db.users.some((u) => same(u.username, body.username)) ? [{ field: 'username', message: 'This username is taken.' }] : []),
        ...(db.users.some((u) => same(u.email, body.email)) ? [{ field: 'email', message: 'This email is already registered.' }] : []),
      ];
      if (errors.length) throw new Problem(409, 'Already registered', 'The username or email is taken.', errors);
      if (db.users.length >= 100) throw new Problem(409, 'Sandbox full', 'A sandbox holds at most 100 users.');
      const user: User = { id: db.nextId++, username: body.username, email: body.email, name: body.name, role: 'customer', verified: false, passwordHash: await hashPassword(body.password) };
      db.users.push(user);
      const token = oneTimeToken(db, user, 'verify', 60);
      sendMail(db, user.email, 'Verify your email', `Hello ${user.name}, open the link to finish creating your account.`, `/practice/verify-email?token=${token}`);
      return c.json(present(user), 201);
    },
  }),
  route({
    method: 'post', path: '/api/auth/verify-email', tag, summary: 'Verify an email address', body: z.object({ token: z.string() }),
    responses: { 200: { description: 'Verified', schema: publicUser }, 400: 'The token is not valid' },
    handler: ({ c, db, body }) => {
      const user = takeToken(db, body.token, 'verify');
      user.verified = true;
      return c.json(present(user));
    },
  }),
  route({
    method: 'post', path: '/api/auth/login', tag, summary: 'Sign in',
    description: 'Returns tokens and sets a `session` cookie. The `twofactor` user gets `{ mfaRequired, challenge }` instead and must finish at `/api/auth/mfa`. Five wrong passwords lock the user for 30 seconds.',
    body: z.object({ username: z.string().min(1, 'Enter your username.').max(120), password: z.string().min(1, 'Enter your password.').max(100), expiresIn }),
    responses: { 200: { description: 'Signed in', schema: z.union([session, z.object({ mfaRequired: z.literal(true), challenge: z.string() })]) }, 401: 'Wrong username or password', 403: 'The email is not verified', 422: 'A field is missing', 423: 'The user is locked' },
    handler: async ({ c, db, body }) => {
      const name = body.username.toLowerCase();
      const user = db.users.find((u) => u.username.toLowerCase() === name || u.email.toLowerCase() === name);
      const attempts = user && db.failedLogins[user.username];
      if (user?.username === 'locked') throw new Problem(423, 'Account locked', 'This account is locked. Contact support.');
      if (attempts && attempts.lockedUntil > Date.now()) {
        const wait = Math.ceil((attempts.lockedUntil - Date.now()) / 1000);
        throw new Problem(423, 'Account locked', `Too many attempts. Try again in ${wait} seconds.`, undefined, { 'retry-after': String(wait) });
      }
      if (!user || !(await passwordMatches(user, body.password))) {
        if (user) {
          const count = (attempts?.count ?? 0) + 1;
          db.failedLogins[user.username] = count >= LOCK_AFTER ? { count: 0, lockedUntil: Date.now() + LOCK_MS } : { count, lockedUntil: 0 };
        }
        throw new Problem(401, 'Sign-in failed', 'The username or password is incorrect.');
      }
      delete db.failedLogins[user.username];
      if (!user.verified) throw new Problem(403, 'Email not verified', 'Verify your email before you sign in.');
      if (user.username === 'twofactor') return c.json({ mfaRequired: true, challenge: oneTimeToken(db, user, 'mfa', 5) });
      return startSession(c, db, user, body.expiresIn);
    },
  }),
  route({
    method: 'post', path: '/api/auth/mfa', tag, summary: 'Finish signing in with a one-time code',
    description: 'The code is a standard 6-digit TOTP (RFC 6238) for the secret `JBSWY3DPEHPK3PXP`.',
    body: z.object({ challenge: z.string(), code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.'), expiresIn }),
    responses: { 200: { description: 'Signed in', schema: session }, 400: 'The challenge has expired', 401: 'Wrong code' },
    handler: async ({ c, db, body }) => {
      const user = takeToken(db, body.challenge, 'mfa', false);
      const codes = await Promise.all([-1, 0, 1].map((offset) => totp(offset)));
      if (!codes.includes(body.code)) throw new Problem(401, 'Sign-in failed', 'The code is incorrect.');
      takeToken(db, body.challenge, 'mfa');
      return startSession(c, db, user, body.expiresIn);
    },
  }),
  route({
    method: 'post', path: '/api/auth/refresh', tag, summary: 'Swap a refresh token for new tokens', description: 'Each refresh token works once.',
    body: z.object({ refreshToken: z.string(), expiresIn }),
    responses: { 200: { description: 'New tokens', schema: session }, 401: 'The refresh token is not valid' },
    handler: ({ c, db, body }) => {
      const index = db.refreshTokens.findIndex((entry) => entry.token === body.refreshToken && entry.expiresAt > Date.now());
      const user = db.users.find((u) => u.id === db.refreshTokens[index]?.userId);
      if (!user) throw new Problem(401, 'Unauthorized', 'The refresh token is not valid.');
      db.refreshTokens.splice(index, 1);
      return startSession(c, db, user, body.expiresIn);
    },
  }),
  route({
    method: 'get', path: '/api/auth/me', tag, summary: 'Read the signed-in user', auth: 'bearer',
    responses: { 200: { description: 'The user', schema: publicUser }, 401: 'No valid token' },
    handler: async ({ c, db }) => c.json(present((await requireUser(c, db)).user)),
  }),
  route({
    method: 'get', path: '/api/auth/admin', tag, summary: 'Read something only admins can see', auth: 'bearer',
    responses: { 200: { description: 'The report', schema: z.object({ message: z.string(), users: z.int() }) }, 401: 'No valid token', 403: 'Signed in, but not an admin' },
    handler: async ({ c, db }) => {
      await requireUser(c, db, ['admin']);
      return c.json({ message: 'Only admins can read this.', users: db.users.length });
    },
  }),
  route({
    method: 'post', path: '/api/auth/logout', tag, summary: 'Sign out', description: 'Revokes the access token and clears the cookie.', auth: 'bearer',
    responses: { 204: 'Signed out', 401: 'No valid token' },
    handler: async ({ c, db }) => {
      deleteCookie(c, SESSION_COOKIE, { path: '/' });
      const { claims } = await requireUser(c, db);
      pushCapped(db.revoked, { jti: claims.jti, expiresAt: claims.exp * 1000 }, 100);
      return c.body(null, 204);
    },
  }),
  route({
    method: 'post', path: '/api/auth/forgot-password', tag, summary: 'Ask for a password reset email', description: 'Always answers 202, so it does not reveal which emails exist.',
    body: z.object({ email }), responses: { 202: 'Accepted' },
    handler: ({ c, db, body }) => {
      const user = db.users.find((u) => u.email.toLowerCase() === body.email.toLowerCase());
      if (user) sendMail(db, user.email, 'Reset your password', 'Open the link to choose a new password. It works for 15 minutes.', `/practice/reset-password?token=${oneTimeToken(db, user, 'reset', 15)}`);
      return c.json({ message: 'If that email is registered, a reset link is on its way.' }, 202);
    },
  }),
  route({
    method: 'post', path: '/api/auth/reset-password', tag, summary: 'Set a new password', body: z.object({ token: z.string(), password }),
    responses: { 200: 'Changed', 400: 'The token is not valid', 422: 'The password is too weak' },
    handler: async ({ c, db, body }) => {
      const user = takeToken(db, body.token, 'reset');
      user.passwordHash = await hashPassword(body.password);
      delete db.failedLogins[user.username];
      return c.json({ message: 'Your password has been changed.' });
    },
  }),
];

const mail = z.object({ id: z.int(), to: z.string(), subject: z.string(), body: z.string(), link: z.string().nullable(), sentAt: z.string(), read: z.boolean() });

export const mailRoutes: Definition[] = [
  route({
    method: 'get', path: '/api/mail', tag: 'Practice inbox', summary: 'List emails, newest first', query: z.object({ to: z.string().optional() }),
    responses: { 200: { description: 'The emails', schema: z.object({ items: z.array(mail) }) } },
    handler: ({ c, db, query }) => c.json({ items: db.mail.filter((m) => !query.to || m.to.toLowerCase() === query.to.toLowerCase()).reverse() }),
  }),
  route({
    method: 'get', path: '/api/mail/{id}', tag: 'Practice inbox', summary: 'Read an email', responses: { 200: { description: 'The email', schema: mail }, 404: 'No such email' },
    handler: ({ c, db, param }) => {
      const found = db.mail.find((m) => String(m.id) === param('id'));
      if (!found) throw new Problem(404, 'Not found', `Email ${param('id')} was not found.`);
      if (!found.read) { found.read = true; c.get('touch')(); }
      return c.json(found);
    },
  }),
  route({
    method: 'delete', path: '/api/mail', tag: 'Practice inbox', summary: 'Empty the inbox', responses: { 204: 'Emptied' },
    handler: ({ c, db }) => { db.mail = []; return c.body(null, 204); },
  }),
];
