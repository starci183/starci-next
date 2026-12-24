import { HarnessTrialsPage } from "@/features/pages/HarnessTrialsPage"

/** The document title of this page, from the catalog of the requested locale. */
export { harnessTrialsPageMetadata as generateMetadata } from "@/features/pages/HarnessTrialsPage"

/** The harness trials slot: it mounts its page and nothing else. */
const Page = () => <HarnessTrialsPage />

export default Page
