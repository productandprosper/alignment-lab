import { SignUp } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth";

export default function SignUpPage() {
  if (!clerkConfigured) {
    return (
      <main className="auth">
        <p>Sign-up isn’t configured yet. Add your Clerk keys.</p>
      </main>
    );
  }
  return (
    <main className="auth">
      <SignUp />
    </main>
  );
}
