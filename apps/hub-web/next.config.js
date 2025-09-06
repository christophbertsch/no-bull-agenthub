/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@hub/types'],
  experimental: {
    appDir: true,
  },
  env: {
    HUB_API_URL: process.env.HUB_API_URL || 'http://localhost:8787',
  },
}

module.exports = nextConfig