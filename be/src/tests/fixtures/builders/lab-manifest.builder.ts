/**
 * The smallest `starci-lab.yaml` of a lab@2 lab the relay specs share: one happy case, one unhappy case with three hints, one inspect
 * view and a learner file under `services/orders`.
 */
export const LAB_MANIFEST_YAML: string = `
schema: starci-next-labs/lab@2
lab: shop-giay
lessonId: saga-compensation
concept: saga
requires: [transaction-acid]
stack:
  language: typescript
  runtime: node@22
  test: jest
  services:
    - { id: orders, port: 4001, db: orders, role: "orders" }
  deps:
    - { id: postgres, image: "postgres:17", role: "db" }
learnerFile: services/orders/src/checkout.ts
test:
  command: npm test
  cases: "npm test -- --cases {ids}"
  report: reports/junit.xml
  timeoutMs: 300000
happy:
  - { id: checkout-in-stock, title: { vi: "Con hang", en: "In stock" }, chaos: null, invariants: [order-confirmed] }
unhappy:
  - id: out-of-stock
    title: { vi: "Out of stock", en: "Out of stock" }
    chaos: { STOCK_OUT: on }
    invariants: [money-back]
    ref: c1-fix
    teaches: "Compensation"
    hints:
      - { vi: "Hint 1" }
      - { vi: "Hint 2" }
      - { vi: "Hint 3" }
    mcp: { explain: [saga], inspect: [wallet] }
ladder:
  base: c0-naive
  refs: [c1-fix]
  main: c1-fix
grader:
  file: grader/test.ts
  command: npm run test:grader
  matrix: { steps: [order], faults: [crash] }
mcp:
  inspect:
    - { id: wallet, url: "http://localhost:4002/wallets/{customerId}" }
`
