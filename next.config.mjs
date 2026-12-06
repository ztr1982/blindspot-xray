/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  experimental: {
    // Load other routes on demand so they do not compete with the first request after a cold start.
    preloadEntriesOnStart: false,
  },
};

export default nextConfig;
