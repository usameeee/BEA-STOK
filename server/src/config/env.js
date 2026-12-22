import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/bea_stok',
  jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '30d',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  adminUsername: process.env.ADMIN_USERNAME ?? 'admin',
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  adminDisplayName: process.env.ADMIN_DISPLAY_NAME ?? 'Administrateur',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY ?? '',
    apiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
    folder: process.env.CLOUDINARY_FOLDER ?? 'bea-stok/products',
  },
};

export const isProduction = env.nodeEnv === 'production';
