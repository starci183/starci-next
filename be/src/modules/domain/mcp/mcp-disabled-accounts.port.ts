import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Token of the disabled-accounts port consumed by the mcp capability. */
export const MCP_DISABLED_ACCOUNTS: unique symbol = Symbol("domain.mcp.disabled-accounts")

/** Whether an account is disabled, as the MCP asks it before it admits a token; the app binds the copy of its own database. */
export interface McpDisabledAccountsPort {
    /** Resolves true while the account is disabled. */
    getIsDisabled(accountId: string): Promise<boolean>
}

/** Injects the mcp disabled-accounts port. */
export const InjectMcpDisabledAccounts = (): TypedParameterDecorator<McpDisabledAccountsPort> =>
    injector<McpDisabledAccountsPort>(MCP_DISABLED_ACCOUNTS)
