import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // App Router is enabled by default in Next.js 14
  // Transpile local core simulation modules so their TS/ESM can be consumed
  transpilePackages: [],

  experimental: {
    // Enable typed routes for stricter href checking
    typedRoutes: false,
  },

  // Webpack customization: resolve @core/* aliases that mirror tsconfig paths
  webpack(config) {
    return config
  },

  // Allow SVG and other media from local sources
  images: {
    remotePatterns: [],
  },
}

export default nextConfig
