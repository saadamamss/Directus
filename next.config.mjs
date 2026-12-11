/** @type {import('next').NextConfig} */

// Backend origin for the dev proxy. API_PROXY_URL wins if set; otherwise we
// derive the origin from NEXT_PUBLIC_API_URL (…/api/v1) or default to :5000.
// Must never be undefined — Next.js hard-fails the build on an invalid rewrite.
const backendOrigin =
  process.env.API_PROXY_URL ??
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, "") ??
  "http://localhost:5000";

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
