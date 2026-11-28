import {PrismaPg} from "@prisma/adapter-pg";
import {PrismaClient} from "@/generated/prisma/client";
import {createPublicDnsStream} from "@/lib/db-dns-workaround";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function createPrismaClient(){
    const url = process.env.DATABASE_URL;
    if(!url){
        throw new Error("DATABASE_URL is not defined");
    }

    // Local-dev workaround for networks whose DNS blocks *.neon.tech.
    // Set DATABASE_DNS_SERVERS in .env.local to enable; ignored in production.
    const dnsServers = process.env.DATABASE_DNS_SERVERS
        ?.split(",")
        .map((server) => server.trim())
        .filter(Boolean);
    const useDnsWorkaround =
        process.env.NODE_ENV !== "production" && !!dnsServers?.length;

    const adapter = new PrismaPg({
        connectionString: url,
        ...(useDnsWorkaround && { stream: createPublicDnsStream(dnsServers!) }),
    });
    return new PrismaClient({adapter});
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if(process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
