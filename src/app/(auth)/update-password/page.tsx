import { redirect } from "next/navigation";

// Password changes now live in Settings (signed in, adult view only). This route
// used to be the landing page for emailed reset links, which the app can't send.
export default function UpdatePasswordPage() {
  redirect("/settings#password");
}
