import { createHash } from "node:crypto"

/** The folder every content-addressed object lives under. */
const CONTENT_FOLDER = "sha256"

const SHA256_HEX = /^[0-9a-f]{64}$/u

/** The lowercase hex SHA-256 of some bytes. */
export const contentSha256Of = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex")

/** The content-addressed key of a SHA-256: `sha256/<sha256>`. */
export const contentKeyOf = (sha256: string): string => `${CONTENT_FOLDER}/${sha256}`

/** True when a key is the content-addressed key of the SHA-256 given (and the SHA-256 is lowercase hex). */
export const isContentKeyOf = (key: string, sha256: string): boolean =>
    SHA256_HEX.test(sha256) && key === contentKeyOf(sha256)
