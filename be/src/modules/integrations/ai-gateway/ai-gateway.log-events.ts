/** Content-free telemetry event identities of the AI gateway: ids, providers, models, timings and outcomes, never a prompt or an answer. */
export enum AiGatewayLogEvent {
    /** One attempt of the pool against a provider key and model finished. */
    AttemptRecorded = "ai_gateway.attempt_recorded",
}
