import type { MessageBundle } from "@modules/platform/i18n"

/** Display text of course errors, Vietnamese and English. */
export const COURSE_MESSAGES: MessageBundle = {
    vi: {
        "errors.COURSE_PREMIUM_REQUIRED": "Phòng lab của bài thuộc phần cần Premium.",
        "errors.COURSE_LESSON_NOT_FOUND": "Bài này chưa có phòng lab.",
        "errors.COURSE_CASE_NOT_FOUND": "Phòng lab không có ca này.",
        "errors.COURSE_CASE_LOCKED": "Ca này chưa mở: hãy làm xanh ca đứng trước nó.",
        "errors.COURSE_HINT_OUT_OF_ORDER": "Hãy mở gợi ý ở mức thấp hơn trước khi mở mức này.",
        "errors.COURSE_HINT_NEEDS_RUN": "Chạy lại ca sau khi sửa code để mở gợi ý tiếp theo.",
        "errors.COURSE_HINT_NOT_FOUND": "Ca này không có gợi ý ở mức đó.",
        "errors.COURSE_PREDICT_NOT_FOUND": "Ca này không có câu dự đoán, hoặc lựa chọn không thuộc ca.",
        "errors.COURSE_PREDICT_CLOSED": "Ca này đã chạy rồi nên không dự đoán được nữa.",
        "errors.COURSE_PAYLOAD_INVALID":
            "Dữ liệu gửi lên từ máy không hợp lệ hoặc nêu một ca không có trong phòng lab.",
        "errors.COURSE_RUNG_LOCKED": "Bản sửa tham chiếu của ca này chỉ mở sau khi StarCi đã ghi nhận ca xanh.",
        "errors.COURSE_RUNG_NOT_FOUND": "Ca này không có bậc tham chiếu đó.",
        "errors.COURSE_NOT_FOUND": "Không có khóa học này.",
        "errors.COURSE_CONCEPT_GRAPH_NOT_FOUND": "Bản đồ khái niệm của Essentials chưa có.",
        "reference.saga-compensation":
            "Bản chuẩn StarCi của bài Saga, đủ bảy tình huống. Khác code của bạn ở ca hết hàng sau khi đã trừ tiền: order dừng ở trạng thái chờ xử lý, users nhận thông báo thật, tiền chỉ refund khi admin huỷ order; lúc đó các bước bù chạy ngược như thường, mỗi bước có retry riêng.",
        "reference.checkout-transaction":
            "Bản chuẩn StarCi của bài Transaction, đủ bốn tình huống. Khác code của bạn ở chỗ BEGIN, COMMIT, ROLLBACK và việc trả connection nằm trong một hàm transaction dùng chung, code checkout không tự mở transaction; ROLLBACK mà cũng lỗi thì connection bị bỏ hẳn, không trả về pool. SAVEPOINT của voucher cũng là hàm dùng chung, còn lỗi constraint đi qua một error class riêng để thành 422.",
        "reference.payment-idempotency":
            "Bản chuẩn StarCi của bài Idempotency key, đủ sáu tình huống. Khác code của bạn ở chỗ phần key là một store dùng chung mà service nào cũng gọi được: key đi kèm tên operation, fingerprint tính từ method, path và body, còn lỗi mất connection database trả 503 để order service retry.",
        "case.failedBeforeTarget":
            "Ca này chưa qua trong lần chạy tới ca {target}. Chạy riêng starci-relay case run {caseId} để xem lý do.",
    },
    en: {
        "errors.COURSE_PREMIUM_REQUIRED": "The lab of this lesson belongs to a part that needs Premium.",
        "errors.COURSE_LESSON_NOT_FOUND": "This lesson has no lab yet.",
        "errors.COURSE_CASE_NOT_FOUND": "The lab has no such case.",
        "errors.COURSE_CASE_LOCKED": "This case is not open yet: make the case before it green first.",
        "errors.COURSE_HINT_OUT_OF_ORDER": "Open the hint of the level below before opening this one.",
        "errors.COURSE_HINT_NEEDS_RUN": "Run the case again after changing your code to open the next hint.",
        "errors.COURSE_HINT_NOT_FOUND": "This case has no hint at that level.",
        "errors.COURSE_PREDICT_NOT_FOUND": "This case asks no prediction, or the option is not one of its own.",
        "errors.COURSE_PREDICT_CLOSED": "This case already ran, so it can no longer be predicted.",
        "errors.COURSE_PAYLOAD_INVALID":
            "The data sent from your machine is not valid or names a case the lab does not have.",
        "errors.COURSE_RUNG_LOCKED": "The reference fix of this case opens once StarCi has recorded the case green.",
        "errors.COURSE_RUNG_NOT_FOUND": "This case has no such reference rung.",
        "errors.COURSE_NOT_FOUND": "There is no such course.",
        "errors.COURSE_CONCEPT_GRAPH_NOT_FOUND": "The Essentials concept map is not there yet.",
    },
}
