import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  additionalPrecacheEntries: [
    { url: "/manifest.json", revision: null },
    { url: "/~offline", revision: null },
  ],
  disable: process.env.NODE_ENV === "development",
  register: true,
  reloadOnOnline: true,
  scope: "/",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3000/api/:path*',
      },
      {
        source: '/socket.io',
        destination: 'http://localhost:3000/socket.io',
      },
      {
        source: '/socket.io/:path*',
        destination: 'http://localhost:3000/socket.io/:path*',
      },
    ];
  },
};

export default withSerwist(nextConfig);
