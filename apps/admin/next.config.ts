import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@mediconnect/shared-ui',
    '@mediconnect/shared-types',
    '@mediconnect/shared-utils',
    '@mediconnect/supabase',
  ],
};

export default nextConfig;
