import type { Metadata } from "next";
import { formatDate } from "@/lib/dates";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy" };

// Plain-language policy describing what the app actually does today. Keep it in
// sync with the code (data collected, cookies, providers) and have it reviewed
// before launch.
export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-sm text-ink-soft">Last updated {formatDate(site.legalLastUpdated)}</p>

      <p>
        {site.name} is operated by {site.owner} (&quot;we&quot;). This policy explains what information the app
        collects, why, and the choices you have. We keep it short because we collect as little as we can.
      </p>

      <h2>Who uses the app</h2>
      <p>
        Accounts are for parents and guardians (adults). Children don&apos;t create accounts and don&apos;t give us an
        email address. A parent creates and manages each child profile and decides when a child can use the child view
        on their device.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Adult account:</strong> your email address, the name you choose to display, and your password (stored
          only as a secure hash by our authentication provider).
        </li>
        <li>
          <strong>Family settings:</strong> family name, timezone, and a parent PIN (stored only as a secure hash).
        </li>
        <li>
          <strong>Child profiles:</strong> a name or nickname, an avatar emoji, and a colour, all chosen by the parent.
          We don&apos;t ask for a child&apos;s surname, birth date, photo, school, or location.
        </li>
        <li>
          <strong>Activity:</strong> missions, when they were marked done and reviewed, notes you write, star history,
          rewards, and reward requests.
        </li>
        <li>
          <strong>Technical data:</strong> our hosting providers keep standard server logs (such as IP address and
          request time) for security and troubleshooting.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        Only to run the app: signing you in, showing your family&apos;s missions and stars, sending account emails
        (confirmation and password reset), keeping the service secure, and fixing problems. We don&apos;t sell your
        information, we don&apos;t show ads, and we don&apos;t use analytics or tracking tools.
      </p>

      <h2>Cookies</h2>
      <p>We use only cookies the app needs to work:</p>
      <ul>
        <li>Sign-in cookies that keep you logged in.</li>
        <li>A child-view cookie that remembers which child&apos;s view is open on a device.</li>
      </ul>
      <p>We don&apos;t use advertising or third-party tracking cookies.</p>

      <h2>Who else processes the data</h2>
      <p>We use these service providers to host the app. They process data on our behalf:</p>
      <ul>
        <li>
          <strong>Supabase</strong> — database and account sign-in.
        </li>
        <li>
          <strong>Vercel</strong> — web hosting.
        </li>
        <li>An email delivery provider for account emails.</li>
      </ul>
      <p>
        These providers may store or process data outside your province or country. Data is only visible to the adults
        in your family account; other families can&apos;t see it.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your family&apos;s information while your account is active. Archived child profiles and missions are
        kept so your star history stays accurate until you ask us to delete your account.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>You can edit names and family settings in the app at any time.</li>
        <li>
          To get a copy of your data or to delete your account and all family data, email{" "}
          <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>. We&apos;ll respond within 30 days.
        </li>
      </ul>

      <h2>Children&apos;s privacy</h2>
      <p>
        {site.name} is designed to be used by parents and guardians together with their children. We collect only what
        a parent enters about a child, and we don&apos;t knowingly let children create accounts. If you believe a child
        has created an account, contact us and we&apos;ll delete it.
      </p>

      <h2>Security</h2>
      <p>
        Each family&apos;s data is separated at the database level, passwords and PINs are hashed, and connections are
        encrypted. No system is perfectly secure, so please use a strong password and keep your parent PIN private.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy, we&apos;ll update the date above. For important changes we&apos;ll let you know in the
        app or by email.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
    </>
  );
}
