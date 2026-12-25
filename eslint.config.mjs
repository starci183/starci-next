import { loadPackagesHfs as loadBePackages, starciBePackagesConfig } from "@starci/eslint-canon-be"
import { loadPackagesHfs as loadFePackages, starciFePackagesConfig } from "@starci/eslint-canon-fe"
import { grammarPackagesConfig } from "@starci/eslint-grammar"

const be = loadBePackages(import.meta.url)
const fe = loadFePackages(import.meta.url)

export default [
    ...(await starciBePackagesConfig({ hfs: be })),
    ...starciFePackagesConfig({ hfs: fe }),
    ...grammarPackagesConfig({ hfs: fe }),
]
