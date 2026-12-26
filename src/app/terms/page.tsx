import Link from "next/link";
import { Blank, ContactEmail, LegalPage, LegalSection, legalMetadata } from "@/components/legal";
import { LEGAL } from "@/lib/legal";

export const metadata = legalMetadata("/terms", "Terms", "The rules for using Aroma and for having an account.");

export default function TermsPage() {
  return (
    <LegalPage href="/terms" title="Terms of" emphasis="use." lead="The rules for using Aroma, kept as short as we can. By opening an account you agree to them.">
      <LegalSection id="aroma" title="What Aroma is">
        <p>Aroma is a free directory of perfumes, run by <Blank value={LEGAL.owner} name="full name or company" />. We don’t make or sell perfume, and we aren’t connected to the houses we list unless a page says so.</p>
      </LegalSection>

      <LegalSection id="account" title="Your account">
        <ul>
          <li>You must be at least {LEGAL.minimumAge} years old.</li>
          <li>Give an email address that’s yours, and keep your password to yourself.</li>
          <li>You can stop using Aroma at any time. To delete your account, write to <ContactEmail />.</li>
        </ul>
      </LegalSection>

      <LegalSection id="yours" title="What you add">
        <p>Your name, the text about you and your collection stay yours. You allow us to store and show them on Aroma, for as long as they are here, so the site can work.</p>
        <p>Don’t add anything that is illegal, hateful, threatening or misleading, that pretends to be someone else, or that you have no right to share.</p>
      </LegalSection>

      <LegalSection id="fair" title="Fair use of the site">
        <p>Don’t try to break into Aroma or other people’s accounts, overload the site, or copy large parts of the directory by automated means without asking us. Search engines may index the pages that our robots.txt allows.</p>
      </LegalSection>

      <LegalSection id="breaking" title="If someone breaks these rules">
        <p>We may remove what they added, or suspend or close the account. We’ll tell them what we did and why, unless the law stops us. If you think we got it wrong, write to <ContactEmail /> and a person will look at it again.</p>
      </LegalSection>

      <LegalSection id="information" title="The information here">
        <p>We try to keep the directory right, but notes, accords, scores and lasting times can be incomplete, out of date or wrong. How a perfume smells and lasts also differs from one person to the next.</p>
        <p><strong>Don’t rely on Aroma for allergies.</strong> The notes describe a smell. They are not a list of ingredients. Check the packaging or ask the maker.</p>
      </LegalSection>

      <LegalSection id="rights" title="Names, images and rights">
        <p>Perfume names, logos and bottle images belong to their houses, and we use them to identify the perfumes. Aroma’s own design, code, text and illustrations may not be reused without permission, except where the law allows it.</p>
        <p>If something here is yours and shouldn’t be, write to <ContactEmail /> with the page’s address, what is yours, and how to reach you. We’ll look into it promptly and remove what needs removing.</p>
      </LegalSection>

      <LegalSection id="responsibility" title="Our responsibility">
        <p>Aroma is free and offered as it is. It may change, pause or close. As far as the law allows, we aren’t responsible for losses that come from relying on the directory or from the site being unavailable. Nothing here limits responsibility that can’t be limited by law, or the rights you have as a consumer.</p>
      </LegalSection>

      <LegalSection id="law" title="Changes and law">
        <p>If we change these terms in a way that matters, we’ll email account holders before the change takes effect. If you don’t agree, you can delete your account.</p>
        <p>These terms follow the law of <Blank value={LEGAL.country} name="country" />. If you’re a consumer, you keep the protection of the law where you live, and can go to the courts there.</p>
        <p>How we handle your data is in the <Link href="/privacy">privacy policy</Link>.</p>
      </LegalSection>
    </LegalPage>
  );
}
