/** A private-use character, which sorts after the supplementary-plane key in UTF-16 order but before it in code-point order. */
export const PRIVATE_USE_KEY = "\uE000"

/** A supplementary-plane character (an emoji), stored as a surrogate pair in UTF-16. */
export const SUPPLEMENTARY_KEY = "😀"

/** A Latin letter with an accent, a non-ASCII key from the Basic Multilingual Plane. */
export const ACCENTED_KEY = "é"
