import { api } from './api.js';

// Server-signed direct upload: the client fetches a short-lived signature,
// then posts the file straight to Cloudinary.
export async function uploadImage(file) {
  const signature = await api.get('/uploads/signature');

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.apiKey);
  form.append('timestamp', String(signature.timestamp));
  form.append('folder', signature.folder);
  form.append('signature', signature.signature);

  const response = await fetch(signature.uploadUrl, { method: 'POST', body: form });

  if (!response.ok) {
    throw new Error('Image upload failed');
  }

  const data = await response.json();
  return { url: data.secure_url, publicId: data.public_id };
}
