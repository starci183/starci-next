const PROFILE_SAVED_KEY = "starci.profile.saved"

/** Marks that the learner just saved their profile so the profile hub can show a confirmation notice once. */
export const markProfileSaved = (): boolean => {
    if (typeof window === "undefined") return false
    try {
        window.sessionStorage.setItem(PROFILE_SAVED_KEY, "1")
        return true
    } catch {
        return false
    }
}

/** Reads and clears the one-shot profile-saved flag from session storage. */
export const consumeProfileSaved = (): boolean => {
    if (typeof window === "undefined") return false
    try {
        if (window.sessionStorage.getItem(PROFILE_SAVED_KEY) === null) return false
        window.sessionStorage.removeItem(PROFILE_SAVED_KEY)
        return true
    } catch {
        return false
    }
}
