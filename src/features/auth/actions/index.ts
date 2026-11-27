"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db";


export async function onBoardUser() {
    const { userId } = await auth();

    if (!userId) return;

    const clerkUser = await currentUser();

    if (!clerkUser) return;

    const email =
        clerkUser.primaryEmailAddress?.emailAddress ??
        clerkUser.emailAddresses[0]?.emailAddress ??
        null;

    const name =
        clerkUser.fullName ??
        ([clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null);

    await prisma.user.upsert({
        where: {
            clerkId: userId,
        },
        create: {
            clerkId: userId,
            email,
            firstName: clerkUser.firstName,
            lastName: clerkUser.lastName,
            name,
            imageUrl: clerkUser.imageUrl,
        },
        update: {
            email,
            firstName: clerkUser.firstName,
            lastName: clerkUser.lastName,
            name,
            imageUrl: clerkUser.imageUrl,
        }
    })
}

export const getCurrentUser = async () => {
    try {
      const { userId } = await auth();

      if (!userId) {
        return null;
      }

      let dbUser = await prisma.user.findUnique({
        where: {
          clerkId: userId,
        },
        select: {
          id: true,
          email: true,
          name: true,
          imageUrl: true,
          clerkId: true,
        },
      });

      // Keep the local user row in sync if a signed-in Clerk user reaches an
      // action before the dashboard layout has completed onboarding.
      if (!dbUser) {
        await onBoardUser();
        dbUser = await prisma.user.findUnique({
          where: { clerkId: userId },
          select: {
            id: true,
            email: true,
            name: true,
            imageUrl: true,
            clerkId: true,
          },
        });
      }
  
      return dbUser;
    } catch (error) {
      console.error("❌ Error fetching current user:", error);
      return null;
    }
  };
  
