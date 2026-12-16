// Writes <concept>.prompt.yaml (and <concept>.prompt.txt for codex) from bases.explainer of media.yaml plus each subject.
// Run with statics/art/explainers as the working folder (the paths below are relative to it): node ../../../.starcistacks/brand/explainers/subjects.mts
import { readFileSync, writeFileSync } from "node:fs"
import { parse, stringify } from "yaml"

interface ExplainerBase {
  readonly version: number
  readonly text: string
}

interface MediaManifest {
  readonly bases: {
    readonly explainer: ExplainerBase
  }
}

const manifest = parse(readFileSync("../../../.starcistacks/brand/media.yaml", "utf8")) as MediaManifest
const base: ExplainerBase = manifest.bases.explainer
const canvas = "Canvas: 1672x941 pixels, landscape."
const subjects: Readonly<Record<string, string>> = {
  "idempotency-key": `Title: "Idempotency key". Description: "orders gửi lại bao nhiêu lần, payments vẫn chỉ trừ tiền một lần".
Actors, left to right: a helper at a small desk with a laptop, label "orders (backend)"; a helper behind a counter, label "payments", with an open ledger beside it labelled "bảng khóa" whose one row reads "A → đã trừ 100k"; under the counter a wallet labelled "ví: trừ 1 lần" with a green check.
Steps: 1 (violet arrow from orders to payments, carrying an envelope with a violet key tag "A"): "trừ tiền · khóa A". 2 (violet, payments writes into the ledger): "ghi khóa + câu trả lời". 3 (grey dashed arrow from payments back to orders, broken in the middle by a red zigzag): "câu trả lời rớt". 4 (violet arrow from orders to payments, the same envelope with the same key tag "A"): "gửi lại · khóa A". 5 (green arrow from the ledger back to orders): "khóa đã có → trả kết quả cũ".
Checklist: "Mỗi lệnh một khóa", "Lưu khóa cùng câu trả lời", "Gửi lại → trả kết quả cũ".`,
  "saga": `Title: "Saga". Description: "Một bước hỏng thì các bước đã xong được bù lại, order không dở dang".
Actors: on the left a browser window on a laptop, label "frontend". In the middle a helper at a desk with a small notebook labelled "log các bước", label "order service". On the right, stacked top to bottom, three helpers each behind a small counter: "payment service", "stock service", "notify service".
Steps: 1 (violet arrow from frontend to order service): "POST /orders". 2 (violet arrow from order service to payment service, payment service shows a small green check): "trừ tiền". 3 (violet arrow from order service to stock service, ending at a red cross on stock service's counter): "tạo reservation · hết hàng". 4 (green arrow from order service back to payment service, curved on the right side of the first one): "bước bù: refund". 5 (green arrow from order service back to frontend): "backend trả 409: order cancelled, đã refund". The notify service counter stays grey and quiet with a small grey tag "không gửi email".
Checklist: "Mỗi bước có một bước bù", "Ghi log các bước sau mỗi bước", "Bước chốt (email) để cuối".`,
  "transaction-acid": `Title: "Transaction (ACID)". Description: "Năm câu ghi của một đơn: hoặc ghi đủ cả năm, hoặc không ghi gì".
Actors: on the left a browser window on a laptop, label "frontend". In the middle a helper at a desk, label "orders (backend)". On the right a large light-grey database cylinder labelled "Postgres"; in front of it a violet-outlined box labelled "một transaction" holding five stacked rows labelled, top to bottom, "đơn", "dòng hàng", "lượt dùng mã", "ví", "kho".
Steps: 1 (violet arrow from frontend to orders): "POST /orders". 2 (violet arrow from orders into the transaction box): "BEGIN · ghi 5 câu". 3 (a red cross on the last row "kho"): "kho hết hàng". 4 (green arrow from the transaction box back to orders; the five rows are drawn faded and struck through together): "ROLLBACK: cả 5 câu cùng huỷ". 5 (green arrow from orders back to frontend): "409: hết hàng, không có đơn dở".
Checklist: "Một đơn, một transaction", "Lỗi ở đâu cũng huỷ hết", "Luật nằm trong ràng buộc của bảng".`,
  "request-lifecycle": `Title: "Request lifecycle". Description: "Một request đi qua những chặng nào, và hỏng ở chặng nào thì tiền đã đi chưa".
Actors, left to right: a browser window on a laptop, label "frontend"; a helper at a desk with a small Postgres cylinder beside it, label "order service"; above the middle a small server rack, label "DNS server"; on the right a helper behind a counter with its own small Postgres cylinder, label "payment service".
Steps: 1 (violet, order service writes into its Postgres cylinder): "ghi order". 2 (violet arrow from order service up to DNS server, a grey dashed answer arrow coming back): "hỏi DNS: tên → IP". 3 (violet arrow from order service towards payment service): "mở TCP cổng 4443". 4 (violet arrow from order service to payment service, a small padlock on it): "TLS handshake: kiểm certificate". 5 (green arrow from payment service back to order service): "POST /charges → status code".
Checklist: "Mỗi chặng một code lỗi", "Trước HTTP thì tiền chưa đi", "4xx là user, 5xx là backend".`,
  "data-modeling": `Title: "Data modeling". Description: "Chọn bảng, khoá và quan hệ để dữ liệu không tự mâu thuẫn".
Actors: on the left a browser window on a laptop, label "frontend". In the middle a helper at a desk, label "order service". On the right a large light-grey database cylinder labelled "Postgres" holding four small table cards laid out in a square: "users", "products", "orders", "order_items", each card listing two or three column names.
Steps (numbered violet circles on the links between the table cards, one flow reading clockwise): 1 (on the "users" card): "mỗi bảng một primary key". 2 (on the "users" card's email column): "email: unique, chữ thường". 3 (link from "order_items" to "products"): "order_items REFERENCES products". 4 (link from "orders" to "users"): "orders.user_id, không chép email". 5 (on the "order_items" card, a price column): "order item giữ giá lúc mua".
Checklist: "Mỗi bảng một khoá chính", "Quan hệ là khoá ngoại", "Giá lúc mua nằm trong order item".`,
  "timeout": `Title: "Timeout". Description: "Mỗi request có hạn chờ, một service chậm không giữ chân cả checkout".
Actors, left to right: a browser window on a laptop, label "frontend"; a helper at a desk, label "order service"; on the right, stacked top to bottom, a helper behind a counter labelled "stock service", and two helpers behind counters under one bracket labelled "payments-1" and "payments-2".
Steps: 1 (violet arrow from order service to payments-1, payments-1 drawn slow with a red cross, a small stopwatch on the arrow): "connect timeout 200 ms". 2 (violet arrow from order service to stock service with a small stopwatch): "read timeout 2 giây". 3 (a violet bracket spanning the whole checkout, from order service across its calls, with a clock): "deadline 2,5 giây cho cả checkout". 4 (green arrow from order service to payments-2, carrying a small envelope with a violet tag): "X-Deadline-Ms đi theo request".
Checklist: "Mỗi request có read timeout", "Connect timeout ngắn, tách riêng", "Cả checkout một deadline", "Gửi thời gian còn lại theo request".`,
  "retry": `Title: "Retry có backoff". Description: "Gửi lại lỗi tạm thời, chờ lâu dần và có giới hạn, để vượt qua mà không dội thêm tải".
Actors, left to right: a helper at a desk, label "order service"; a helper behind a counter, label "payment service", with a wallet beside it labelled "wallet c-minh".
Steps: 1 (violet arrow from order service to payment service, the reply a grey dashed arrow ending in a red cross): "POST /charges → 503". 2 (violet arrow, a small hourglass on it): "chờ, rồi gửi lại". 3 (violet arrow, a bigger hourglass on it, a red cross on the reply again): "503 lần nữa → chờ lâu hơn + jitter". 4 (green arrow from payment service back to order service, the wallet shows a green check): "200 → order confirmed". Beside the arrows a small grey tag with a stop sign: "402: không retry".
Checklist: "Chỉ retry lỗi tạm thời", "Chờ lâu dần, có jitter", "Giới hạn số lần".`,
  "service-boundary": `Title: "Service boundary". Description: "Mỗi service giữ database của riêng nó, service khác chỉ đi qua API".
Actors: on the left a browser window on a laptop, label "frontend". In the middle a helper at a desk with its own small Postgres cylinder labelled "orders db", label "order service". On the right, stacked top to bottom, a helper behind a counter with its own cylinder "stock db", label "stock service", and a helper behind a counter with its own cylinder "payments db", label "payment service". A dashed violet boundary line around each service with its database.
Steps: 1 (violet arrow from frontend to order service): "POST /checkout". 2 (violet arrow from order service to stock service): "POST /reservations". 3 (violet arrow from order service to payment service): "POST /charges". 4 (violet, order service writes into orders db): "order ghi done_steps".
Checklist: "Chỉ đọc ghi bảng của mình", "Đi qua API của service khác", "Chép giá lúc mua vào order", "Commit order trước, ghi từng bước".`,
  "race-condition": `Title: "Race condition". Description: "Hai request cùng đọc rồi cùng ghi một dòng, một lần ghi biến mất".
Actors: on the left two browser windows stacked, labels "c-minh" and "c-an". In the middle a helper at a desk, label "order service". On the right a light-grey database cylinder labelled "Postgres" holding one small table row card "stock sku-42: 1".
Steps: 1 (two violet arrows, one from each browser to order service): "POST /checkout". 2 (two violet arrows from the row card back to order service): "cả hai đọc stock = 1". 3 (two violet arrows from order service to the row card, the card now reading "stock sku-42: 0"): "cả hai ghi stock = 0". 4 (two green arrows from order service back to both browsers, each ending at a small green check): "cả hai nhận 201". Beside the row card a small red cross with a note tag: "2 order, stock chỉ giảm 1".
Checklist: "Đọc rồi ghi là hai bước", "Request khác chen vào giữa", "Số ghi xuống là số đã cũ".`,
  "atomic-update": `Title: "Atomic conditional update". Description: "Luật nằm trong WHERE của câu UPDATE, chỉ một user mua được unit cuối".
Actors: on the left five small browser windows stacked, label "5 user". In the middle a helper at a desk, label "order service". On the right a light-grey database cylinder labelled "Postgres" holding one small table row card "stock sku-42: 1".
Steps: 1 (five violet arrows merging into one, from the five browsers to order service): "5 request: POST /checkout". 2 (one violet arrow from order service to the row card; above the arrow a white code card, 2 px outline, radius 12, two lines in IBM Plex Sans medium 24 px: "UPDATE stock SET qty = qty - 1" and "WHERE sku = 'sku-42' AND qty >= 1"): "một câu: kiểm và ghi". 3 (green arrow from the row card back to order service, a small green check): "rowCount 1 → 201". 4 (grey dashed arrow from the row card back to order service, a small red cross): "rowCount 0 → 422 OUT_OF_STOCK, 4 user".
Checklist: "Luật nằm trong WHERE", "rowCount 0 là bị từ chối", "Tính trên giá trị mới nhất".`,
}
for (const [name, subject] of Object.entries(subjects)) {
  const prompt = `${base.text}\n\n${canvas}\n\n${subject}`
  writeFileSync(`${process.env.PROMPT_DIR ?? "."}/${name}.prompt.txt`, `Generate one image with your image generation tool and save it as ${name}.png in the current folder. Use the attached picture only as a style reference for line, colour and shading.\n\n${prompt}\n`)
  writeFileSync(`${name}.prompt.yaml`, `# Explainer base v${base.version} (owner 2026-11-27): media.yaml bases.explainer, then the canvas and the subject.\n` + stringify({
    basePrompt: { name: "explainer", version: base.version }, subject, prompt, output: `statics/art/explainers/${name}.webp`,
    model: "codex image generation (codex-cli 0.164.0), style picture statics/art/v2/lesson-outbox-idempotency.webp attached",
    seed: null, ratio: "16:9", aiGenerated: true, approvedBy: "pending-owner" }, { lineWidth: 140 }))
}
