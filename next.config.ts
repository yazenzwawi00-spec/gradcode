import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The data/ folder is read at runtime, so include it in the server bundle on Vercel.
  // PGlite (the in-memory Postgres used when no DATABASE_URL is set) loads its .wasm/.data files at runtime.
  outputFileTracingIncludes: { '/**': ['./data/**/*', './db/migrations/**/*', './node_modules/@electric-sql/pglite/dist/**/*'] },
  serverExternalPackages: ['@electric-sql/pglite'],
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        // Only our own pages may frame the site (the 3D campus map is our own page shown inside the site).
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
      ],
    }];
  },
};
export default config;
