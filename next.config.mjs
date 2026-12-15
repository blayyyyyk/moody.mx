/** @type {import('next').NextConfig} */
const nextConfig = {
    distDir: process.env.NEXT_DIST_DIR ?? '.next',
    images: {
        remotePatterns: [
          {
            protocol: 'https',
            hostname: 'www.moody.mx',
            port: '',
            pathname: '/**',
          },
          {
            protocol: 'https',
            hostname: 'drive.google.com',
            port: '',
            pathname: '/**'
          },
          {
            protocol: 'https',
            hostname: 'www.googleapis.com',
            port: '',
            pathname: '/**'
          },
          {
            // Google's resized copies of Drive photos, fetched by the image optimizer for the gallery
            protocol: 'https',
            hostname: 'lh3.googleusercontent.com',
            port: '',
            pathname: '/**'
          }
        ],
      },
};

export default nextConfig;
