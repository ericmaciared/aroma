import { entityPage } from "@/components/catalog";

const { generateStaticParams, generateMetadata, Page } = entityPage("house");
export { generateStaticParams, generateMetadata };
export default Page;
