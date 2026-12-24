import type { MessageBundle } from "@modules/platform/i18n"

/** Display text of purchase errors, Vietnamese and English. */
export const PURCHASE_MESSAGES: MessageBundle = {
    vi: {
        "errors.PURCHASE_PLAN_UNKNOWN": "Gói Premium này không tồn tại.",
        "errors.PURCHASE_CHECKOUT_REFUSED": "Không tạo được phiên thanh toán; hãy thử lại.",
        "errors.PURCHASE_CONFIRMATION_REFUSED": "Nhà cung cấp thanh toán không xác thực được thông báo này.",
        "errors.PURCHASE_DELIVERY_MALFORMED": "Thông báo thanh toán không đúng định dạng.",
        "errors.PURCHASE_NOT_PAYABLE": "Đơn hàng không còn ở trạng thái có thể thanh toán.",
        "errors.PURCHASE_MISSING": "Không thể lưu giao dịch Premium.",
        "errors.PURCHASE_RAIL_UNKNOWN": "Cổng thanh toán này không được hỗ trợ.",
        "errors.PURCHASE_ORDER_NOT_FOUND": "Không tìm thấy đơn hàng này.",
        "errors.PURCHASE_PAYMENT_NOT_HELD": "Khoản thanh toán này không đang bị giữ, hoặc đã bị hủy.",
    },
    en: {
        "errors.PURCHASE_PLAN_UNKNOWN": "This Premium plan does not exist.",
        "errors.PURCHASE_CHECKOUT_REFUSED": "The payment checkout could not be created; please try again.",
        "errors.PURCHASE_CONFIRMATION_REFUSED": "The payment provider could not authenticate this notification.",
        "errors.PURCHASE_DELIVERY_MALFORMED": "The payment notification is malformed.",
        "errors.PURCHASE_NOT_PAYABLE": "The order is no longer payable.",
        "errors.PURCHASE_MISSING": "Could not save the Premium purchase.",
        "errors.PURCHASE_RAIL_UNKNOWN": "This payment rail is not supported.",
        "errors.PURCHASE_ORDER_NOT_FOUND": "This order was not found.",
        "errors.PURCHASE_PAYMENT_NOT_HELD": "This payment is not held, or it was voided.",
    },
}
