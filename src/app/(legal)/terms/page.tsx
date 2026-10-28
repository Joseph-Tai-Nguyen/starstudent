import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p className="text-sm text-ink-soft">Last updated {formatDate(site.legalLastUpdated)}</p>

      <p>
        These terms apply to your use of {site.name}, operated by {site.owner}. By creating an account or using the app,
        you agree to them. Please also read our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Accounts</h2>
      <ul>
        <li>You must be an adult (the age of majority where you live) to create an account.</li>
        <li>
          You are responsible for the child profiles you create and for supervising your children&apos;s use of the
          child view.
        </li>
        <li>Keep your password and parent PIN private. You&apos;re responsible for activity on your account.</li>
        <li>Only add information you have the right to share.</li>
      </ul>

      <h2>Stars and rewards</h2>
      <p>
        Stars are a family motivation tool. They have no cash value, can&apos;t be bought, sold, or transferred, and
        rewards are decided and provided by your family, not by us.
      </p>

      <h2>Acceptable use</h2>
      <p>Don&apos;t:</p>
      <ul>
        <li>try to access another family&apos;s data or anyone else&apos;s account;</li>
        <li>disrupt, overload, or attempt to break the service&apos;s security;</li>
        <li>use the app for anything unlawful or harmful.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>

      <h2>The service</h2>
      <p>
        {site.name} is provided &quot;as is&quot; and &quot;as available&quot;. We work to keep it reliable, but we
        can&apos;t promise it will always be available or error-free, and features may change. To the extent the law
        allows, we aren&apos;t liable for indirect losses or for loss of data, and our total liability is limited to the
        amount you paid us for the service (currently nothing).
      </p>

      <h2>Your content</h2>
      <p>
        You own what you enter. You allow us to store and display it only so the app can work for your family.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can stop using the app at any time and ask us to delete your account by emailing{" "}
        <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>

      <h2>Ownership</h2>
      <p>
        The app, its name, design, and code are © {new Date().getFullYear()} {site.owner}. All rights reserved.
      </p>

      <h2>Changes</h2>
      <p>
        We may update these terms. We&apos;ll change the date above, and for important changes we&apos;ll let you know
        in the app or by email. Continuing to use the app means you accept the updated terms.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
    </>
  );
}
