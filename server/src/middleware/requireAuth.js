import jwt from 'jsonwebtoken';

export const AUTH_COOKIE = 'sweety_token';

export function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];

  if (!token) {
    return res.status(401).json({ errors: { auth: 'Please log in to continue' } });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return next(new Error('JWT_SECRET is not set'));
  }

  try {
    const payload = jwt.verify(token, secret);
    const userId = Number(payload.sub);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ errors: { auth: 'Please log in to continue' } });
    }

    req.userId = userId;
    return next();
  } catch (error) {
    return res.status(401).json({ errors: { auth: 'Please log in to continue' } });
  }
}
