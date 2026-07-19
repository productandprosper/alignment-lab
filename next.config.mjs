/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The engine has zero domain config here on purpose (Physics vs Society).
  // Society (systems, life-areas, questions, tunables) lives in packs/, never in build config.
};

export default nextConfig;
