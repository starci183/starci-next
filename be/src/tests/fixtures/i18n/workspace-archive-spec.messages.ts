/** A workspace path with Vietnamese letters, so the zip spec proves entry names are written as UTF-8. */
export const VIETNAMESE_FILE_PATH = "src/Dịch vụ.ts"

/** A source line holding a letter outside ASCII, so the zip spec proves file text survives a round trip. */
export const ACCENTED_SOURCE_TEXT = "export const a = 'é'\n"
