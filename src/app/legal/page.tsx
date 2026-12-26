import Link from "next/link";
import { Blank, ContactEmail, LegalPage, LegalSection, legalMetadata } from "@/components/legal";
import { LEGAL } from "@/lib/legal";
import { SITE_URL } from "@/lib/site";

export const metadata = legalMetadata("/legal", "Legal notice", "Who runs Aroma and how to reach them.");

export default function LegalNoticePage() {
  return (
    <LegalPage href="/legal" title="Legal" emphasis="notice." lead="Who runs Aroma, and how to reach them.">
      <LegalSection id="owner" title="Who runs Aroma">
        <dl>
          <div><dt>Owner</dt><dd><Blank value={LEGAL.owner} name="full name or company" /></dd></div>
          <div><dt>Tax number</dt><dd><Blank value={LEGAL.taxId} name="tax number" /></dd></div>
          <div><dt>Address</dt><dd><Blank value={LEGAL.address} name="postal address" /></dd></div>
          <div><dt>Email</dt><dd><ContactEmail /></dd></div>
          <div><dt>Website</dt><dd>{SITE_URL.host}</dd></div>
        </dl>
      </LegalSection>

      <LegalSection id="money" title="How Aroma makes money">
        <p>It doesn’t. There are no ads, paid placements or referral links. If that changes, we’ll say so here and next to anything that is paid for.</p>
      </LegalSection>

      <LegalSection id="rights" title="Names and images">
        <p>Perfume names, logos and bottle images belong to their houses. To report something that shouldn’t be here, see <Link href="/terms#rights">names, images and rights</Link>.</p>
      </LegalSection>

      <LegalSection id="more" title="Rules and data">
        <p>Using Aroma is covered by the <Link href="/terms">terms</Link>, and your data by the <Link href="/privacy">privacy policy</Link>.</p>
      </LegalSection>
    </LegalPage>
  );
}
