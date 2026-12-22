import { z } from 'zod';
import {
  authenticate,
  changePassword as changePasswordService,
  issueToken,
  updateProfile as updateProfileService,
} from '../services/auth.service.js';

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const profileSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128),
});

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: { message: 'Username and password are required' } });
    }

    const user = await authenticate(parsed.data.username, parsed.data.password);

    if (!user) {
      return res.status(401).json({ error: { message: 'Invalid username or password' } });
    }

    user.lastLoginAt = new Date();
    await user.save();

    return res.json({ token: issueToken(user), user: user.toJSON() });
  } catch (error) {
    return next(error);
  }
}

export function me(req, res) {
  res.json({ user: req.user.toJSON() });
}

export async function updateProfile(req, res, next) {
  try {
    const parsed = profileSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: { message: 'Validation failed' } });
    }

    const user = await updateProfileService(req.user, parsed.data);
    return res.json({ user: user.toJSON() });
  } catch (error) {
    return next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const parsed = passwordSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: { message: 'Validation failed' } });
    }

    const ok = await changePasswordService(req.user, parsed.data);

    if (!ok) {
      return res.status(400).json({ error: { message: 'Current password is incorrect' } });
    }

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}
