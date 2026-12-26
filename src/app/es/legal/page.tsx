import { LegalPage, legalMetadata } from "@/components/legal";

const page = { page: "legal", language: "es" } as const;
export const metadata = legalMetadata(page);

export default function Page() {
  return <LegalPage {...page} />;
}
