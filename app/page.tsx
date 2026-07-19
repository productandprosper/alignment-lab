import { UserButton } from "@clerk/nextjs";
import { currentActorId } from "@/lib/auth";

// This shell is per-user (it reads the current actor), so it is rendered per
// request, never statically prerendered at build time.
export const dynamic = "force-dynamic";

/**
 * The signed-in empty shell.
 *
 * Wave 1 deliberately shows almost nothing: one line, one control. The
 * intake, blueprint, and alignment screens arrive in later waves, grounded in
 * the T4 screen-anatomy contract — never improvised here. Minimal on purpose.
 */
export default async function Home() {
  const actorId = await currentActorId();
  if (actorId) {
    console.log(`[auth] user ${actorId} session start`);
  }

  return (
    <main className="shell">
      <header className="shell__bar">
        <span className="shell__mark">The Alignment Engine</span>
        <UserButton />
      </header>
      <section className="shell__body">
        <p className="shell__line">You&rsquo;re in.</p>
      </section>
    </main>
  );
}
