import type { MessageBundle } from "@modules/platform/i18n"

/** Display text of the career-api integration errors, Vietnamese and English. */
export const CAREER_API_MESSAGES: MessageBundle = {
    vi: {
        "errors.CAREER_API_UNAVAILABLE": "Dịch vụ thiết bị, dự án và kinh nghiệm chưa phản hồi; hãy thử lại sau ít phút.",
        "errors.CAREER_API_DEVICE_REFUSED": "Thiết bị này không còn được ghép; hãy ghép lại.",
    },
    en: {
        "errors.CAREER_API_UNAVAILABLE": "The device, project and experience service did not answer; try again in a few minutes.",
        "errors.CAREER_API_DEVICE_REFUSED": "This device is no longer paired; pair it again.",
    },
}
