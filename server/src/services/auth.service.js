import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export async function findUserByUsername(username) {
  return User.findOne({ username: String(username).trim().toLowerCase() });
}

export async function authenticate(username, password) {
  const user = await findUserByUsername(username);
  if (!user) return null;

  const matches = await user.verifyPassword(password);
  return matches ? user : null;
}

export function issueToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

// Updates the mutable profile fields of the signed-in user.
export async function updateProfile(user, { displayName }) {
  if (displayName !== undefined) user.displayName = displayName;
  await user.save();
  return user;
}

// Rotates the password after verifying the current one. Returns false when the
// current password does not match, true once the new hash is stored.
export async function changePassword(user, { currentPassword, newPassword }) {
  const matches = await user.verifyPassword(currentPassword);
  if (!matches) return false;

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();
  return true;
}
