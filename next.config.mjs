/** @type {import('next').NextConfig} */
const nextConfig = {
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
