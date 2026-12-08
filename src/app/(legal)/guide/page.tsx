import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "How to use" };

export default function GuidePage() {
  return (
    <>
      <h1>How to use {site.name}</h1>
      <p>
        {site.name} has two sides: a <strong>grown-up side</strong> for parents, guardians, and teachers, and a simple{" "}
        <strong>kids&apos; side</strong> for children and students. Jump to{" "}
        <a href="#grown-ups">For grown-ups</a> or <a href="#kids">For kids</a>.
      </p>

      <h2 id="grown-ups">For grown-ups (parents, guardians &amp; teachers)</h2>

      <h3>1. Get set up (about 5 minutes)</h3>
      <ol>
        <li>
          <Link href="/sign-up">Create an account</Link> with your email and a password.
        </li>
        <li>
          Name your family (or group), pick your timezone, and choose a <strong>parent PIN</strong> of 4–6 digits. The
          PIN is what lets you leave a child&apos;s view, so keep it to yourself.
        </li>
        <li>
          Go to <strong>Children</strong> and add each child with a nickname, an avatar, and a colour. No email or
          surname needed.
        </li>
      </ol>

      <h3>2. Create missions</h3>
      <ul>
        <li>
          Go to <strong>Missions → New mission</strong>. Keep titles short and clear, like &quot;Make your bed&quot; or
          &quot;Read for 15 minutes&quot;.
        </li>
        <li>
          Choose how often: <strong>one time</strong>, <strong>every day</strong>, or <strong>certain days</strong>{" "}
          (for example Mon and Thu for recycling).
        </li>
        <li>Set the stars (1–100) and pick which children it&apos;s for.</li>
        <li>Pause a mission any time by unticking &quot;Active&quot;, or archive it when it&apos;s no longer needed.</li>
      </ul>

      <h3>3. Set up rewards</h3>
      <ul>
        <li>
          Go to <strong>Rewards</strong> and add things your child can save for: picking the family movie, an extra
          bedtime story, a trip to the park.
        </li>
        <li>
          Leave <strong>&quot;Needs a grown-up&apos;s OK&quot;</strong> ticked for bigger rewards. Untick it for small
          ones your child can claim straight away.
        </li>
      </ul>

      <h3>4. Hand the device to your child</h3>
      <ul>
        <li>
          On <strong>Children</strong>, tap <strong>Open [name]&apos;s view</strong>. The screen switches to a simple,
          colourful view just for that child.
        </li>
        <li>While the child view is open, the grown-up pages are locked.</li>
        <li>
          To come back, tap <strong>Grown-ups</strong> in the top corner and enter your PIN.
        </li>
      </ul>

      <h3>5. Play &amp; Learn and daily time limits</h3>
      <ul>
        <li>
          Inside the child view, tap <strong>Play &amp; Learn</strong> for age-appropriate learning games: Math
          Challenges, Colouring Studio, English &amp; French Reading, and English &amp; French Writing &amp; Tracing
          (with Apple Pencil support on iPad). Progress saves automatically so children can stop and pick up right where
          they left off.
        </li>
        <li>
          On a child&apos;s <strong>Profile &amp; stars</strong> page, set separate <strong>weekday</strong> and{" "}
          <strong>weekend</strong> daily play limits (default: 30 minutes). Only time spent in Play &amp; Learn counts;
          Missions and Rewards stay open when play time finishes.
        </li>
        <li>
          Need a few extra minutes today? Tap <strong>Grown-up: Add more play time</strong> on the &quot;Time&apos;s
          up&quot; screen and enter your parent PIN to add 10, 15, or 30 minutes without leaving the child view.
        </li>
        <li>
          Finished rounds can send a <strong>Play &amp; Learn bonus</strong> request (up to the daily cap you choose;
          set it to 0 for trophies only). Like missions, bonus stars are only added after you approve them in{" "}
          <strong>Reviews</strong>.
        </li>
      </ul>

      <h3>6. Using an iPad or tablet (Add to Home Screen &amp; Guided Access)</h3>
      <ul>
        <li>
          <strong>Full-screen app:</strong> in Safari on iPad, tap the Share button →{" "}
          <strong>Add to Home Screen</strong>. Opening from the Home Screen hides browser bars and gives kids extra
          room to play.
        </li>
        <li>
          <strong>Guided Access (recommended for young kids):</strong> the child-view PIN keeps grown-up pages inside
          {site.name} out of reach, but iPadOS <strong>Guided Access</strong> (Settings → Accessibility → Guided
          Access) locks the iPad itself to this app so curious taps can&apos;t leave the screen.
        </li>
      </ul>

      <h3>7. Review and celebrate</h3>
      <ul>
        <li>
          When your child taps &quot;I did it!&quot;, it shows up in <strong>Reviews</strong> (a yellow dot tells you
          something is waiting).
        </li>
        <li>
          <strong>Approve</strong> to give the stars. You can change the number and add a short note like &quot;Your
          room looks amazing!&quot;. Your child will see it.
        </li>
        <li>
          Choose <strong>Not yet — try again</strong> if it isn&apos;t quite finished. The mission goes back to their
          list so they can have another go.
        </li>
        <li>Reward requests show up in Reviews too. Approving one spends the stars.</li>
      </ul>

      <h3>8. Check progress</h3>
      <ul>
        <li>
          The <strong>Dashboard</strong> shows missions completed, completion rate, and stars earned and spent for the
          last 7 days, 30 days, this month, or any dates you choose. Filter by child or see the whole family.
        </li>
        <li>
          Open a child&apos;s <strong>Profile &amp; stars</strong> page to see every star they&apos;ve earned or spent.
          Use <strong>Adjust stars</strong> for a bonus or to fix a mistake (a reason is always recorded).
        </li>
      </ul>

      <h3>Tips for a happy routine</h3>
      <ul>
        <li>Start small: 2–3 missions a day is plenty at first.</li>
        <li>Review the same day if you can. Quick, kind feedback means the most.</li>
        <li>Praise the effort, not just the result. Use the note to say what you noticed.</li>
        <li>Mix big rewards to save for with small ones that come quickly.</li>
        <li>Let your child help choose missions and rewards. They&apos;ll care more about them.</li>
        <li>Stars are for encouragement. Avoid taking stars away as a punishment.</li>
      </ul>

      <h3>For teachers</h3>
      <p>
        {site.name} is built for families today. A teacher can still try it with a small group: create a group in
        place of a family, add students by <strong>first name or nickname only</strong>, and use a classroom tablet for
        the kids&apos; view. Please follow your school&apos;s rules about student information and get permission
        before using it with a class. Features made for schools, such as classes, several teachers, and sharing with
        parents, aren&apos;t available yet.
      </p>

      <h2 id="kids">For kids 🌟</h2>
      <p>Hi there! Here&apos;s how to collect your stars:</p>

      <ol>
        <li>
          <strong>Look at your missions.</strong> Your grown-up opens your page. You&apos;ll see your avatar, your star
          count, and <strong>Today&apos;s missions</strong>.
        </li>
        <li>
          <strong>Do your mission.</strong> Make your bed, feed the fish, finish your homework. You can do it!
        </li>
        <li>
          <strong>Tap &quot;I did it! ✨&quot;</strong> when you&apos;re done. It says <em>Waiting for a grown-up to
          check</em>.
        </li>
        <li>
          <strong>Get your stars!</strong> When your grown-up says yes, you&apos;ll see <em>🌟 Done!</em> and the stars
          go into your jar. Sometimes they leave you a nice note too.
        </li>
        <li>
          <strong>&quot;Almost there&quot;?</strong> That just means try one more time. Have another go and tap
          &quot;I did it!&quot; again.
        </li>
        <li>
          <strong>Missed one yesterday?</strong> Look under <em>Still time to finish</em>. You can still do it.
          Every-day missions stay there for a week, and other missions for a month. Tap a day or month to open it.
        </li>
      </ol>

      <h3>Spending your stars 🎁</h3>
      <ul>
        <li>
          Tap <strong>Rewards</strong> to see what you can get. The yellow bar shows how close you are.
        </li>
        <li>
          When you have enough stars, tap <strong>Ask for this</strong>. Your grown-up will say yes or not this time.
        </li>
        <li>Changed your mind? Tap <strong>Never mind</strong> while it&apos;s still waiting.</li>
      </ul>

      <p>
        The <strong>Grown-ups</strong> button is just for grown-ups. It needs a secret PIN. Have fun, and be proud of
        every star you earn! ⭐
      </p>

      <p className="text-sm text-ink-soft">
        Questions? Read <Link href="/about">about the app</Link> or email{" "}
        <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
      </p>
    </>
  );
}
