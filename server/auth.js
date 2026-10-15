import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from './models.js';
import { credentials, field, check } from './validation.js';

const profile = ({ _id, name, email, role }) => ({ _id, name, email, role });
const cookie = {
  httpOnly: true,
  sameSite: 'strict',
  path: '/api',
  secure: process.env.COOKIE_SECURE === 'true',
};

export function access(role) {
  return (req, res, next) => {
    check(req.user, 401, 'Please sign in again.');
    check(req.user.role === role, 403, 'This account cannot perform that action.');
    next();
  };
}

export function auth(secret) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    skipSuccessfulRequests: true,
    message: { message: 'Too many attempts. Try again in 15 minutes.' },
  });

  function signIn(user, res) {
    const token = jwt.sign({ sub: user.id }, secret, { algorithm: 'HS256', expiresIn: '8h' });
    res.cookie('sk_session', token, { ...cookie, maxAge: 8 * 3600000 }).json(profile(user));
  }

  router.post('/auth/register', limit, async (req, res) => {
    const { email, password } = credentials(req.body);
    const name = field(req.body.name, 'Name', 60, 2);
    // Never accept a role from the registration form.
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
    signIn(user, res.status(201));
  });
  router.post('/auth/login', limit, async (req, res) => {
    const { email, password } = credentials(req.body);
    const user = await User.findOne({ email }).select('+password');
    check(
      user && (await bcrypt.compare(password, user.password)),
      401,
      'Email or password is incorrect.',
    );
    signIn(user, res);
  });
  router.post('/auth/logout', (req, res) => res.clearCookie('sk_session', cookie).sendStatus(204));

  router.use(async (req, res, next) => {
    if (req.cookies.sk_session) {
      let payload;
      try {
        payload = jwt.verify(req.cookies.sk_session, secret, { algorithms: ['HS256'] });
      } catch {
        res.clearCookie('sk_session', cookie);
      }
      if (payload) req.user = await User.findById(payload.sub);
    }
    next();
  });
  router.get('/auth/me', (req, res) => res.json(req.user ? profile(req.user) : null));
  return router;
}
