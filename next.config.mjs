/** @type {import('next').NextConfig} */
const nextConfig = { serverExternalPackages: ['exceljs'], experimental: { serverComponentsExternalPackages: ['exceljs'] } };
export default nextConfig;
