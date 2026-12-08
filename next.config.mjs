/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ['@sodax/wallet-sdk-react', '@sodax/wallet-sdk-core', '@sodax/sdk', '@sodax/types'],
  webpack: (config) => {
    // Chain SDKs reference node core modules the browser never needs.
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false };
    return config;
  },
};

export default nextConfig;
