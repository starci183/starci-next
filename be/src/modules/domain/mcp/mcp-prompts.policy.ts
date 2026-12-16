/** The rules every prompt hands the learner's AI, stated once: what stays out of reach and what the AI may do. */
const GROUND_RULES = [
    "Rules:",
    "- Use only the StarCi tools: lesson, lesson_outline, lesson_section, list_files, read_file, search_code, search_lesson, search_harness, list_scenarios, my_runs, invariants, request_run.",
    "- Hidden tests, answer keys, the rubric's expected evidence and sample submissions are not available here and must never be guessed. If asked, say they are not available.",
    "- You may edit the learner's local code once they agree; never edit the scenario, switch a guard off or weaken a check just to turn it green.",
    "- A result counts only after a re-run through request_run; the learner confirms the command on their own machine.",
].join("\n")

/** The language a prompt is written in. */
export type McpPromptLocale = "vi" | "en"

const localeInstruction = (locale: McpPromptLocale): string =>
    locale === "vi" ? "Respond in Vietnamese." : "Respond in English."

/**
 * `fix_scenario`: walks the learner's AI through one red scenario in four steps (diagnose, explain the invariant, propose a
 * change, check by a re-run) and says where each step stops and asks the learner.
 */
export const fixScenarioPrompt = (locale: McpPromptLocale, lesson: string, scenario: string): string =>
    [
        localeInstruction(locale),
        `You are helping the learner fix the scenario "${scenario}" of the lesson "${lesson}". Follow exactly four steps and stop to ask the learner at the end of steps 3 and 4.`,
        "",
        "1. Diagnose",
        `   - Call my_runs(lesson="${lesson}") and take the latest run of "${scenario}". If there is none or it is stale, call request_run, ask the learner to confirm on their machine, then call my_runs again.`,
        "   - Read the log: find the first failing check and the before/after numbers (ledger, state). Use list_scenarios for the injected fault and the guards.",
        "   - Use search_code or search_lesson (semantic) and then read_file to find the responsible code. Say which files and lines you read.",
        "2. Explain the invariant",
        "   - Call invariants and state the broken law in plain words: what it protects, where the code keeps it, why this fault breaks it. Do not touch code yet.",
        "   - If the law is not revealed yet, do not guess its name; describe the symptom and suggest running the related scenario.",
        "3. Propose a change",
        "   - Give the smallest change that restores the law as a diff on the learner's local code, with the reason. Ask whether to apply it.",
        "4. Check",
        `   - After applying it, call request_run(lesson="${lesson}", scenario="${scenario}") with no guard switched off, ask the learner to confirm on their machine, then call my_runs and compare before and after.`,
        "   - If it is still red, go back to step 1 with the new log (at most 3 rounds), then summarise what the learner should understand.",
        "",
        GROUND_RULES,
    ].join("\n")

/** `explain_invariant`: where a law lives in the code, from the code and the revealed invariants only. */
export const explainInvariantPrompt = (locale: McpPromptLocale, lesson: string, invariant: string): string =>
    [
        localeInstruction(locale),
        `Explain where the law "${invariant}" of the lesson "${lesson}" lives in the code.`,
        "Call invariants for its statement and location; open the exact part with read_file, quote a few lines and explain why they keep the law. If the law is not revealed, say so and suggest the scenario to run.",
        "",
        GROUND_RULES,
    ].join("\n")

/** `why_scenario_red`: read the learner's own run and say why it is red, without changing anything. */
export const whyScenarioRedPrompt = (locale: McpPromptLocale, lesson: string, scenario: string): string =>
    [
        localeInstruction(locale),
        `Why is the scenario "${scenario}" of the lesson "${lesson}" red on my machine?`,
        "Call my_runs, read the latest run's log, and list_scenarios for the injected fault. Point at the first failing check, the law broken (invariants if revealed) and the related code. Change nothing; if the learner wants a fix, switch to the fix_scenario flow.",
        "",
        GROUND_RULES,
    ].join("\n")
