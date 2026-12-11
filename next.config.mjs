/** @type {import('next').NextConfig} */
// Next.js 14: these server-only packages are loaded from node_modules instead of being bundled.
const nextConfig = { experimental: { serverComponentsExternalPackages: ['exceljs', 'imapflow', 'nodemailer', 'mailparser'] } };
export default nextConfig;
