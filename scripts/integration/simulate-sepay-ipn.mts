// simulate-sepay-ipn.mts - DEV ONLY: stands in for SePay after "Tiep tuc thanh toan" in the local dev stack.
// The dev SePay secrets are sandbox placeholders, so the real gateway can never call back. This posts the IPN the gateway would
// post (ORDER_PAID, authenticated by the `x-secret-key` header, which the sepay client compares with the IPN secret key) to the
// webhook door of commerce-api (through the loopback ingress), so the pending order settles and the learner becomes Premium.
//
// Usage (from the repo root):  node scripts/integration/simulate-sepay-ipn.mts [--order-code <code> | --order-id <uuid>] [--core http://localhost:3280]
// With no order argument it picks the newest pending sepay order in the dev database.
// Refuses anything but a loopback api origin, the dev environment's custody and a loopback database. Prints no secret.
import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import pg from "pg"
import { databaseUrl, DEV_INGRESS, devSecretFile, loopbackUrl } from "./dev-stack.mts"

interface PurchaseOrderRow {
    readonly order_code: string
    readonly amount_vnd: number | string
    readonly status: string
    readonly currency: string
}

const fail = (message: string): never => {
    console.error(`simulate-sepay-ipn: ${message}`)
    process.exit(1)
}

const args: ReadonlyArray<string> = process.argv.slice(2)
const known = new Set<string>(["--order-code", "--order-id", "--core"])
for (const [i, a] of args.entries()) {
    if (a.startsWith("--") && !known.has(a)) fail(`unknown option ${a}`)
    if (!a.startsWith("--") && !known.has(args[i - 1] ?? "")) fail(`unexpected argument ${a}`)
}
const option = (name: string): string | undefined => {
    const at = args.indexOf(name)
    return at === -1 ? undefined : args[at + 1]
}

const core = loopbackUrl(option("--core") ?? DEV_INGRESS, "the api origin")
if (core.protocol !== "http:") fail(`refusing ${core.origin}: only plain http on loopback is allowed`)
if (process.env.NODE_ENV === "production") fail("refusing to run with NODE_ENV=production")

const secretKey = readFileSync(devSecretFile("sepay", "SEPAY_IPN_SECRET_KEY"), "utf8").trim()

const orderCode = option("--order-code")
const orderId = option("--order-id")
const db = new pg.Client({ connectionString: databaseUrl("commerce") })
await db.connect()
let order: PurchaseOrderRow | undefined
try {
    const filters: Array<string> = ["rail = 'sepay'"]
    const params: Array<string> = []
    if (orderCode) {
        params.push(orderCode)
        filters.push(`order_code = $${params.length}`)
    } else if (orderId) {
        params.push(orderId)
        filters.push(`purchase_id = $${params.length}::uuid`)
    } else {
        filters.push("status = 'pending'")
    }
    const { rows } = await db.query<PurchaseOrderRow>(
        `select order_code, amount_vnd, status, currency from commerce.purchases where ${filters.join(" and ")} order by created_at desc limit 1`,
        params,
    )
    order = rows[0]
} finally {
    await db.end()
}
if (!order) fail("no matching sepay order (start checkout in the UI first; the rail must be sepay)")
if (order.currency !== "VND") fail(`order currency is ${order.currency}, expected VND`)

const body = {
    timestamp: Math.floor(Date.now() / 1000),
    notification_type: "ORDER_PAID",
    order: {
        order_invoice_number: order.order_code,
        order_amount: String(order.amount_vnd),
        order_status: "CAPTURED",
        order_currency: "VND",
    },
    transaction: {
        transaction_id: `dev-sim-${randomUUID()}`,
        transaction_type: "PAYMENT",
        payment_method: "BANK_TRANSFER",
        transaction_status: "APPROVED",
        transaction_amount: String(order.amount_vnd),
        transaction_currency: "VND",
    },
}
const response = await fetch(new URL("/webhooks/sepay", core), {
    method: "POST",
    headers: { "content-type": "application/json", "x-secret-key": secretKey },
    body: JSON.stringify(body),
})
console.log(
    `order ${order.order_code} (${order.amount_vnd} VND, was ${order.status}): the webhook door answered ${response.status}`,
)
if (response.status !== 200 && response.status !== 204)
    fail(`the webhook door refused the simulated IPN (${response.status}): ${(await response.text()).slice(0, 300)}`)
console.log("settled: /premium/result turns active within a few seconds")
