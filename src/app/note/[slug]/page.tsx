import { entityPage } from "@/components/catalog";

const { generateStaticParams, generateMetadata, Page } = entityPage("note");
export { generateStaticParams, generateMetadata };
export default Page;
