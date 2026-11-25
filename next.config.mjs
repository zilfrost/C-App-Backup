/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [],
  experimental: {
    typedRoutes: false,
  },
  webpack(config) {
    return config;
  },
  images: {
    remotePatterns: [],
  },
};

export default nextConfig;
