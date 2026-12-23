import type { MessageBundle } from "@modules/platform/i18n"

/** Display text of the identity-api integration errors, Vietnamese and English. */
export const IDENTITY_API_MESSAGES: MessageBundle = {
    vi: {
        "errors.IDENTITY_API_UNAVAILABLE": "Dịch vụ tài khoản chưa phản hồi; hãy thử lại sau ít phút.",
        "errors.IDENTITY_API_UNAUTHENTICATED": "Phiên đăng nhập không còn hợp lệ; hãy đăng nhập lại.",
        "errors.IDENTITY_API_ACCOUNT_DISABLED": "Tài khoản này đã bị khóa.",
    },
    en: {
        "errors.IDENTITY_API_UNAVAILABLE": "The account service did not answer; try again in a few minutes.",
        "errors.IDENTITY_API_UNAUTHENTICATED": "The session is no longer valid; sign in again.",
        "errors.IDENTITY_API_ACCOUNT_DISABLED": "This account is disabled.",
    },
}
