/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['192.168.57.231', '192.168.*', '10.*', '172.*', 'localhost', '127.0.0.1'],
  images: {
    unoptimized: true,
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
