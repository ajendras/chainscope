import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  assetPrefix: '',
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  // Ensure Monaco Editor workers are handled correctly in standalone bundle
  webpack: (config, { isServer, dev }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
      };

      // Monaco editor requires special handling for workers in production
      config.module.rules.push({
        test: /monaco-editor/,
        use: 'null-loader',
        include: /worker\.js$/,
      });
    }

    return config;
  },
  // Optimize for local CLI usage
  experimental: {
    optimizePackageImports: ['@monaco-editor/react', 'zustand'],
  },
};

export default nextConfig;
