import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function isMediaConfigured() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
}

// Builds a Cloudinary signed-upload payload. The API secret never leaves the server;
// the client only receives a short-lived signature for a direct upload.
export function buildUploadSignature({ folder } = {}) {
  const { cloudName, apiKey, apiSecret, folder: defaultFolder } = env.cloudinary;
  const target = (folder || defaultFolder).trim();
  const timestamp = Math.floor(Date.now() / 1000);

  const params = { folder: target, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  const signature = crypto
    .createHash('sha1')
    .update(`${toSign}${apiSecret}`)
    .digest('hex');

  return {
    cloudName,
    apiKey,
    timestamp,
    folder: target,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}
