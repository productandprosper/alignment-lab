import { auth, currentUser } from "@clerk/nextjs/server";

/**
 * Auth seam (Physics). Clerk owns identity; the engine only ever needs "who is
 * the current actor" so it can, later (T8), gate reads and derives on consent.
 *
 * Graceful degradation: if the Clerk publishable key is not configured (e.g. a
 * first Railway deploy before you have pasted your keys), the app still builds
 * and boots — it simply treats every request as signed-out. Add the Clerk
 * variables and full auth turns on with no code change.
 */

/** True when Clerk keys are present (inlined at build from NEXT_PUBLIC_…). */
export const clerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

/** The Clerk user id of the current request's actor, or null if signed out / unconfigured. */
export async function currentActorId(): Promise<string | null> {
  if (!clerkConfigured) return null;
  const { userId } = await auth();
  return userId ?? null;
}

/** True when the current request is authenticated. */
export async function isSignedIn(): Promise<boolean> {
  return (await currentActorId()) !== null;
}

/** The full current user record (email, name, …), or null when signed out / unconfigured. */
export async function currentActor() {
  if (!clerkConfigured) return null;
  return currentUser();
}
