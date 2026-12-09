import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep E2E output separate from any other local instance of this panel.
  distDir: process.env.NODE_ENV !== 'production' && process.env.TEST_APP_PORT ? `.next-e2e-${process.env.TEST_APP_PORT}` : '.next',
  ...(process.env.NODE_ENV !== 'production' && process.env.TEST_APP_PORT ? {
    onDemandEntries: { maxInactiveAge: 60 * 60 * 1000, pagesBufferLength: 50 },
  } : {}),
  reactStrictMode: true,
  // O middleware lê o corpo das requisições; o padrão do Next corta em 10 MB e quebraria o envio de jogos/sites de até 40 MB (/enviar).
  experimental: { middlewareClientMaxBodySize: '45mb' },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      // CSP das páginas (não das rotas /api/: os jogos e sites enviados têm o próprio CSP rígido, que não pode ser substituído).
      {
        source: "/((?!api/).*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
          },
        ],
      },
      {
        source: "/api/games/:id/play",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      // jogo e site de aluno aparecem dentro da página pública (/<slug>)
      {
        source: "/api/p/:slug/:kind",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
        port: "",
        pathname: "/**", // This allows any path under the hostname
      },
    ],
  },
  output: "standalone",
  transpilePackages: ["motion"],
  webpack: (config, { dev }) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === "true") {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
