import dns from "node:dns";
import net from "node:net";

/**
 * LOCAL DEVELOPMENT WORKAROUND - not for production.
 *
 * Some networks' DNS servers refuse to resolve Neon hostnames
 * (`*.neon.tech`), which makes every query fail with P1001
 * "Can't reach database server". This returns a socket factory for `pg` that
 * resolves the database host through the given public DNS servers instead of
 * the operating system's resolver.
 *
 * Only the IP lookup changes. The socket still connects using the real
 * hostname, so TLS SNI (which Neon uses for routing) and certificate
 * verification behave exactly as before.
 *
 * Enabled by setting `DATABASE_DNS_SERVERS` (e.g. "1.1.1.1,8.8.8.8") in
 * `.env.local`; see `src/lib/db.ts`.
 */
export function createPublicDnsStream(servers: string[]) {
  const resolver = new dns.Resolver();
  resolver.setServers(servers);

  const lookup: net.LookupFunction = (hostname, options, callback) => {
    resolver.resolve4(hostname, (err4, ipv4) => {
      if (!err4 && ipv4.length > 0) {
        return reply(ipv4, 4);
      }
      resolver.resolve6(hostname, (err6, ipv6) => {
        if (!err6 && ipv6.length > 0) {
          return reply(ipv6, 6);
        }
        // Fall back to the system resolver so non-blocked hosts still work.
        dns.lookup(hostname, options, callback);
      });
    });

    function reply(addresses: string[], family: 4 | 6) {
      if (options.all) {
        callback(null, addresses.map((address) => ({ address, family })));
      } else {
        callback(null, addresses[0], family);
      }
    }
  };

  return () => {
    const socket = new net.Socket();
    const connect = socket.connect.bind(socket) as (
      options: net.TcpSocketConnectOpts
    ) => net.Socket;

    // pg calls `stream.connect(port, host)`; route it through our lookup.
    socket.connect = ((port: number, host: string) =>
      connect({ port, host, lookup })) as typeof socket.connect;

    return socket;
  };
}
