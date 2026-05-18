/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow the frontend to call the backend running on a different port (localhost:3000)
  // during development without CORS issues — Next.js proxies the request server-side.
  //
  // HOW IT WORKS:
  //   Browser calls: GET /api-proxy/orders
  //   Next.js rewrites this to: GET http://localhost:3000/api/orders
  //   The backend responds to Next.js (same server), not the browser → no CORS issue
  async rewrites() {
    return [
      {
        source:      '/api-proxy/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/:path*`
      }
    ];
  }
};

export default nextConfig;
