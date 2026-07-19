import { auth, currentUser } from "@clerk/nextjs/server";

/**
 * Auth seam (Physics). Clerk owns identity; the engine only ever needs "who is
 * the current actor" so it can, later (T8), gate reads and derives on consent.
 *
 * No domain logic here.
 */

/** The Clerk user id of the current request's actor, or null if signed out. */
export async function currentActorId(): Promise<string | null> {
  const { userId } = await auth();
  return userId ?? null;
}

/** True when the current request is authenticated. */
export async function isSignedIn(): Promise<boolean> {
  return (await currentActorId()) !== null;
}

/** The full current user record (email, name, …), or null when signed out. */
export async function currentActor() {
  return currentUser();
}
