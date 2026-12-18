import type { NextConfig } from 'next';

function extractHostname(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

const dynamicDevOrigins = [
  extractHostname(process.env.APP_URL),
  extractHostname(process.env.NEXT_PUBLIC_APP_URL),
].filter((h): h is string => Boolean(h));

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    '**.run.app',
    '*.run.app',
    '**.aistudio.google.com',
    'localhost',
    '127.0.0.1',
    ...dynamicDevOrigins,
  ],
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['@prisma/client', '@prisma/adapter-neon'],
};

export default nextConfig;
