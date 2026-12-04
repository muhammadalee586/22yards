import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

const remotePatterns: RemotePattern[] = [
  {
    protocol: "http",
    hostname: "127.0.0.1",
    port: "8000",
    pathname: "/media/**",
  },
  {
    protocol: "http",
    hostname: "localhost",
    port: "8000",
    pathname: "/media/**",
  },
  {
    protocol: "https",
    hostname: "*.onrender.com",
    pathname: "/media/**",
  },
  {
    protocol: "https",
    hostname: "*.vercel.app",
    pathname: "/media/**",
  },
];

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (apiUrl) {
  try {
    const parsed = new URL(apiUrl);
    const protocol = parsed.protocol.replace(":", "");
    if (protocol === "http" || protocol === "https") {
      const alreadyListed = remotePatterns.some(
        (p) =>
          p.protocol === protocol &&
          p.hostname === parsed.hostname &&
          (p.port || "") === parsed.port
      );
      if (!alreadyListed) {
        remotePatterns.push({
          protocol,
          hostname: parsed.hostname,
          ...(parsed.port ? { port: parsed.port } : {}),
          pathname: "/media/**",
        });
      }
    }
  } catch {
    // Ignore malformed NEXT_PUBLIC_API_URL during config evaluation
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(process.env.VERCEL !== "1" ? { output: "standalone" as const } : {}),
  images: {
    remotePatterns,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
