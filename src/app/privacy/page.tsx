import Link from "next/link";
import { Blank, ContactEmail, LegalPage, LegalSection, legalMetadata } from "@/components/legal";
import { LEGAL } from "@/lib/legal";

export const metadata = legalMetadata("/privacy", "Privacy", "What Aroma knows about you, why, who else handles it, and how to have it deleted.");

/** Describes what the code does. Change it in the same pull request as anything that stores or shares personal data. */
export default function PrivacyPage() {
  return (
    <LegalPage href="/privacy" title="Your" emphasis="privacy." lead="You can use the whole directory without an account. If you open one, we keep what it needs to work, and we don’t sell it or use it for advertising.">
      <LegalSection id="who" title="Who is responsible">
        <p>Aroma is run by <Blank value={LEGAL.owner} name="full name or company" />, in <Blank value={LEGAL.country} name="country" />, who decides how your data is used (the “controller”). For anything about your data, write to <ContactEmail />.</p>
      </LegalSection>

      <LegalSection id="what" title="What we keep, and why">
        <dl>
          <div>
            <dt>Your account</dt>
            <dd>Your email address, a scrambled (hashed) version of your password if you use one, and when you signed up and last signed in. If you use Google, we receive your name, email address, profile picture and Google account ID, and never your Google password. We need this to give you the account you asked for.</dd>
          </div>
          <div>
            <dt>Your profile and collection</dt>
            <dd>The name, username and text about you that you choose to add, your signature scent, and the perfumes in your collection with the date you added each one. If you sign up with Google, your name starts as the one on your Google account, and you can change or remove it. We need this to show you your account and shelf.</dd>
          </div>
          <div>
            <dt>Sign-in and server records</dt>
            <dd>Your IP address, your browser type, the pages requested and when. Every website’s server receives these. We have a legitimate interest in using them to keep Aroma secure and working.</dd>
          </div>
          <div>
            <dt>Emails you send us</dt>
            <dd>Your address and what you write, so we can answer. We have a legitimate interest in replying to you, or a legal duty when you are using your data rights.</dd>
          </div>
          <div>
            <dt>Daily counts</dt>
            <dd>How many times a day a perfume is viewed or added to a collection, and which words are searched. The counts don’t record who did it: no account, IP address, cookie or device. Searches that look like they contain an email address or a long number aren’t counted.</dd>
          </div>
        </dl>
        <p>You don’t have to give us any of this to browse. Without an email address we can’t open an account for you. We make no automated decisions about you that have legal or similarly important effects.</p>
      </LegalSection>

      <LegalSection id="public" title="What other people can see">
        <p>Treat your name, username, text about you, signature scent and collection as public. Aroma has no public profile pages yet, but this information can be read through the site’s database connection by someone who looks for it. Your email address and password can’t.</p>
        <p>Please leave out of your profile anything you wouldn’t want a stranger to read.</p>
      </LegalSection>

      <LegalSection id="who-else" title="Who else handles it">
        <p>These companies process data for us, under contracts that limit what they can do with it:</p>
        <ul>
          <li><strong>Supabase</strong> runs our database and sign-in. The database is in Ireland. Supabase is based in Singapore, with a company in the United States, and may handle some data there under the European Commission’s standard contractual clauses.</li>
          <li><strong>Vercel</strong> hosts the site. Our pages are produced in Ireland and delivered from the location nearest you. Vercel is based in the United States and takes part in the EU–US Data Privacy Framework.</li>
        </ul>
        <p><strong>Google</strong> takes part only if you choose “Continue with Google”. It then knows you signed in to Aroma, and handles that under its own <a href="https://policies.google.com/privacy" rel="noreferrer">privacy policy</a>.</p>
        <p>We share data with authorities only when the law requires it. You can ask us for a copy of the safeguards for transfers outside Europe.</p>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies and browser storage">
        <p>We use only what signing in and saving perfumes need. There are no advertising or tracking cookies.</p>
        <dl>
          <div>
            <dt>Sign-in cookies (names starting “sb-”)</dt>
            <dd>Set when you sign in or start to. They keep you signed in on this browser until you sign out, or for up to 400 days after your last visit.</dd>
          </div>
          <div>
            <dt>“aroma-add”, in your browser’s storage</dt>
            <dd>Remembers the perfume you wanted to add while you sign in. It’s used only within an hour, and removed the next time your collection loads.</dd>
          </div>
        </dl>
        <p>You can delete both in your browser’s settings. You’ll be signed out, and the directory will still work.</p>
      </LegalSection>

      <LegalSection id="how-long" title="How long we keep it">
        <ul>
          <li>Your account, profile and collection: until you ask us to delete your account. You can remove perfumes and clear your profile yourself at any time.</li>
          <li>Server records: for the short time our hosts keep them before deleting them automatically.</li>
          <li>Emails: until your question is settled, and longer only if the law requires it.</li>
          <li>Backups: deleted data may stay in them until they are replaced.</li>
        </ul>
      </LegalSection>

      <LegalSection id="rights" title="Your rights">
        <p>You can ask us for a copy of your data, to correct it, to delete it, to limit how we use it, or to send it to you or someone else in a common format. You can also object to anything we do on the basis of legitimate interest.</p>
        <p>To use any of these, or to delete your account, write to <ContactEmail /> from the address you signed up with. It’s free, and we answer within one month.</p>
        <p>If you think we’ve got it wrong, you can complain to {LEGAL.authority ? <a href={LEGAL.authority.url} rel="noreferrer">{LEGAL.authority.name}</a> : <Blank value={null} name="data protection authority" />}, or to the authority where you live or work.</p>
      </LegalSection>

      <LegalSection id="perfumers" title="If you are a perfumer">
        <p>We list perfumers by name with the perfumes credited to them and, for some, a short professional description. This comes from publicly available sources, and we have a legitimate interest in crediting perfumes to the people who made them. To correct it or object to it, write to <ContactEmail />.</p>
      </LegalSection>

      <LegalSection id="age" title="Age">
        <p>You must be at least {LEGAL.minimumAge} to open an account. If you think someone younger has one, tell us and we’ll delete it.</p>
      </LegalSection>

      <LegalSection id="changes" title="Changes">
        <p>When this page changes, so does the date at the top. If a change matters to how your data is used, we’ll email account holders before it takes effect. The rules for using Aroma are in the <Link href="/terms">terms</Link>.</p>
      </LegalSection>
    </LegalPage>
  );
}
