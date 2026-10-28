import Link from "next/link";
import { signOut } from "@/features/auth/actions";
import { PinPad } from "@/features/kid/kid-buttons";

export const metadata = { title: "Grown-ups only" };

export default function ExitChildView() {
  return (
    <div className="space-y-6 text-center text-white">
      <div>
        <h1 className="text-2xl font-black">Grown-ups only 🔒</h1>
        <p className="mt-1 text-white/80">Enter the parent PIN to go back to the family dashboard.</p>
      </div>
      <PinPad />
      <Link href="/kid" className="inline-block font-bold text-white/80 underline hover:text-white">
        Back to my missions
      </Link>
      {/* Signing back in needs the account password, so this is a safe way out. */}
      <form action={signOut} className="border-t border-white/15 pt-4 text-sm text-white/70">
        Forgot the PIN?{" "}
        <button className="font-bold text-white/90 underline hover:text-white">Sign out</button> and sign back in with
        your password, then set a new PIN in Settings.
      </form>
    </div>
  );
}
