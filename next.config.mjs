/** @type {import('next').NextConfig} */
const external = ['exceljs', 'imapflow', 'nodemailer', 'mailparser'];
const nextConfig = { serverExternalPackages: external, experimental: { serverComponentsExternalPackages: external } };
export default nextConfig;
