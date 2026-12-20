/** A Vietnamese display name, so the name spec proves letters outside ASCII are kept as typed. */
export const DISPLAY_NAME_VI = "Nguyễn An"

/** A Vietnamese letter that is one character but two UTF-8 bytes, so the length limit is shown to count characters. */
export const ONE_CHARACTER_LETTER = "ă"

/** A full Vietnamese name with a d-stroke, which the CV slug must fold to `nguyen-van-duc`. */
export const CV_NAME_VI = "Nguyễn Văn Đức"

/** Symbols with no ASCII folding, so nothing survives and the CV slug falls back. */
export const UNFOLDABLE_SYMBOLS = "★★"
