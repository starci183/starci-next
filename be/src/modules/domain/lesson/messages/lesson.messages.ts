import type { MessageBundle } from "@modules/platform/i18n"

/** Display text of lesson errors, Vietnamese and English. */
export const LESSON_MESSAGES: MessageBundle = {
    vi: {
        "errors.LESSON_NOT_FOUND": "Không tìm thấy mảnh kiến thức này.",
        "errors.LESSON_TOPIC_NOT_FOUND": "Không tìm thấy topic này.",
        "errors.LESSON_VERSION_IMMUTABLE": "Phiên bản này đã được xuất bản với nội dung khác và không thể đổi.",
        "errors.LESSON_CONTENT_INVALID":
            "Nội dung nguồn có lỗi nên không được nhập; xem nhật ký để biết tệp và trường.",
        "errors.LESSON_IMPORT_REJECTED":
            "Không thể nhập nội dung: thiếu thư mục hoặc nhãn phiên bản, hoặc thư mục không tồn tại.",
        "errors.LESSON_PREMIUM_REQUIRED": "Nội dung này cần gói Premium.",
        "errors.LESSON_CONTENT_STORE_MISSING": "Ứng dụng chưa có kho lưu trữ đối tượng để giữ nội dung bài học.",
        "prompt.writtenExplanation":
            "Giải thích ngắn (3 đến 5 câu) như đang trả lời phỏng vấn: vì sao lựa chọn của bạn giữ được lời hứa của hệ thống?",
    },
    en: {
        "errors.LESSON_NOT_FOUND": "This knowledge lesson was not found.",
        "errors.LESSON_TOPIC_NOT_FOUND": "This topic was not found.",
        "errors.LESSON_VERSION_IMMUTABLE": "This version is already published with other content and cannot change.",
        "errors.LESSON_CONTENT_INVALID":
            "The source content has problems and was not imported; the log names the files and fields.",
        "errors.LESSON_IMPORT_REJECTED":
            "The content cannot be imported: the directory or the version label is missing, or a folder does not exist.",
        "errors.LESSON_PREMIUM_REQUIRED": "This content needs a Premium plan.",
        "errors.LESSON_CONTENT_STORE_MISSING": "The app has no object storage to hold the lesson content.",
        "prompt.writtenExplanation":
            "Explain briefly (3 to 5 sentences), as in an interview: why does your choice keep the system's promise?",
    },
}

/** The Topic page copy of the teacher's topic catalog (descriptions, prerequisites and the Vietnamese titles and origins), by key and locale. */
export const LESSON_TOPIC_COPY: MessageBundle = {
    vi: {
        "topic.backend-framework.description":
            "Framework backend tổ chức request thế nào: các tầng, cấu hình, log và cách trả lỗi để hệ thống dễ đoán khi chạy thật.",
        "topic.backend-framework.prerequisite.1": "Đọc được hàm TypeScript, Promise và lỗi throw.",
        "topic.backend-framework.prerequisite.2": "Phân biệt HTTP request, status và handler.",
        "topic.server-state.description":
            "Dữ liệu từ server trên giao diện là một bản sao có tuổi: khi nào dùng lại, khi nào tải lại và cách đồng bộ sau khi ghi.",
        "topic.server-state.prerequisite.1": "React component, hook và state cơ bản.",
        "topic.server-state.prerequisite.2": "Gọi HTTP API từ trình duyệt.",
        "topic.communication-patterns.description":
            "Các dịch vụ nói chuyện với nhau thế nào: đồng bộ, bất đồng bộ, sự kiện, saga và tách mô hình đọc khỏi mô hình ghi.",
        "topic.communication-patterns.prerequisite.1": "Một request đi qua backend thế nào (topic Backend framework).",
        "topic.communication-patterns.prerequisite.2": "Giao dịch và index trong database.",
        "topic.testing-strategy.description":
            "Test nào bảo vệ được hành vi: unit, HTTP e2e, UI e2e và mock mạng, mỗi loại bắt được lỗi gì.",
        "topic.testing-strategy.prerequisite.1": "Viết được hàm TypeScript và chạy lệnh npm.",
        "topic.kubernetes.from": "System Design module 2 và DevOps module 18",
        "topic.kubernetes.description":
            "Từ pod tới control plane: Kubernetes quyết định chạy, nối mạng, kiểm tra sức khoẻ và cập nhật ứng dụng thế nào.",
        "topic.kubernetes.prerequisite.1": "Container và image.",
        "topic.kubernetes.prerequisite.2": "Đọc được YAML và lệnh shell cơ bản.",
        "topic.cloud-networking.description":
            "Một gói tin đi trong cloud thế nào: VPC, subnet, route table, gateway và chính sách mạng trên AWS, GCP, Azure và DigitalOcean.",
        "topic.cloud-networking.prerequisite.1": "Địa chỉ IP, CIDR và cổng.",
        "topic.llm-agents.from": "Fullstack module 20 và AI/LLM module 0",
        "topic.llm-agents.description":
            "Gọi model đúng cách rồi bọc nó trong một harness: context, công cụ, quyền, ngân sách và kiểm chứng kết quả.",
        "topic.llm-agents.prerequisite.1": "Gọi HTTP API và đọc JSON.",
        "topic.databases.title": "Cơ sở dữ liệu",
        "topic.databases.description":
            "Giao dịch, mức cô lập, index và kế hoạch truy vấn: dữ liệu vẫn đúng và truy vấn vẫn nhanh khi nhiều yêu cầu chạy cùng lúc.",
        "topic.databases.prerequisite.1": "Biết SQL cơ bản: SELECT, UPDATE, INSERT.",
        "topic.api-reliability.title": "Độ tin cậy của API",
        "topic.api-reliability.description":
            "Cùng một yêu cầu gửi lại nhiều lần chỉ được tạo một kết quả: khóa idempotency, retry và lưu kết quả đã trả.",
        "topic.api-reliability.prerequisite.1": "Một yêu cầu HTTP đi qua backend thế nào (topic Backend framework).",
    },
    en: {
        "topic.backend-framework.description":
            "How a backend framework organises a request: the layers, configuration, logging and how errors are returned so the system stays predictable in production.",
        "topic.backend-framework.prerequisite.1": "Can read a TypeScript function, a Promise and a thrown error.",
        "topic.backend-framework.prerequisite.2": "Can tell an HTTP request, a status and a handler apart.",
        "topic.server-state.description":
            "Server data on the screen is a copy with an age: when to reuse it, when to fetch it again and how to sync after a write.",
        "topic.server-state.prerequisite.1": "Basic React components, hooks and state.",
        "topic.server-state.prerequisite.2": "Calling an HTTP API from the browser.",
        "topic.communication-patterns.description":
            "How services talk to each other: synchronous, asynchronous, events, sagas and splitting the read model from the write model.",
        "topic.communication-patterns.prerequisite.1":
            "How a request travels through the backend (the Backend framework topic).",
        "topic.communication-patterns.prerequisite.2": "Transactions and indexes in a database.",
        "topic.testing-strategy.description":
            "Which tests protect behaviour: unit, HTTP e2e, UI e2e and network mocks, and what bug each kind catches.",
        "topic.testing-strategy.prerequisite.1": "Can write a TypeScript function and run an npm command.",
        "topic.kubernetes.from": "System Design module 2 and DevOps module 18",
        "topic.kubernetes.description":
            "From pod to control plane: how Kubernetes decides what runs, connects the network, checks health and updates applications.",
        "topic.kubernetes.prerequisite.1": "Containers and images.",
        "topic.kubernetes.prerequisite.2": "Can read YAML and basic shell commands.",
        "topic.cloud-networking.description":
            "How a packet travels in the cloud: VPC, subnets, route tables, gateways and network policy on AWS, GCP, Azure and DigitalOcean.",
        "topic.cloud-networking.prerequisite.1": "IP addresses, CIDR and ports.",
        "topic.llm-agents.from": "Fullstack module 20 and AI/LLM module 0",
        "topic.llm-agents.description":
            "Calling the model the right way and then wrapping it in a harness: context, tools, permissions, budget and checking the result.",
        "topic.llm-agents.prerequisite.1": "Calling an HTTP API and reading JSON.",
        "topic.databases.title": "Databases",
        "topic.databases.description":
            "Transactions, isolation levels, indexes and query plans: the data stays correct and queries stay fast when many requests run at once.",
        "topic.databases.prerequisite.1": "Basic SQL: SELECT, UPDATE, INSERT.",
        "topic.api-reliability.title": "API reliability",
        "topic.api-reliability.description":
            "The same request sent many times creates only one result: idempotency keys, retries and storing the answer already returned.",
        "topic.api-reliability.prerequisite.1":
            "How an HTTP request travels through the backend (the Backend framework topic).",
    },
}
