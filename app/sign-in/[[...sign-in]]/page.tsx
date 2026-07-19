import { SignIn } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth";

export default function SignInPage() {
  if (!clerkConfigured) {
    return (
      <main className="auth">
        <p>Sign-in isn’t configured yet. Add your Clerk keys.</p>
      </main>
    );
  }
  return (
    <main className="auth">
      <SignIn />
    </main>
  );
}
