/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    '10.90.247.167',
    '10.*.*.*',
    '192.168.*.*',
    '172.*.*.*',
  ],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/legacy/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, max-age=0',
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: '/perizinan/api/get_tickets.php', destination: '/api/tickets' },
      { source: '/perizinan/api/create_ticket.php', destination: '/api/tickets' },
      { source: '/perizinan/api/update_ticket.php', destination: '/api/tickets/update' },
      { source: '/perizinan/api/delete_ticket.php', destination: '/api/tickets/delete' },
      { source: '/perizinan/api/users.php', destination: '/api/users' },
      { source: '/perizinan/api/notifications.php', destination: '/api/notifications' },
    ];
  },
};

export default nextConfig;
