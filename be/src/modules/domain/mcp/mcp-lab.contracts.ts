/** How a case of a lab stands for the learner. */
export type McpLabCaseStatus = "locked" | "open" | "red" | "green" | "error"

/** One switch a case turns on. */
export interface McpLabChaos {
    /** The switch key. */
    readonly key: string
    /** The switch value, as text. */
    readonly value: string
}

/** One hint the learner opened in the app. */
export interface McpLabHint {
    /** The level, 1 to 3. */
    readonly level: number
    /** The hint text. */
    readonly text: string
}

/** The system before the fix of a case. */
export interface McpLabBefore {
    /** The steps it runs. */
    readonly steps: ReadonlyArray<string>
    /** What comes out. */
    readonly result: string
    /** What it costs the customer. */
    readonly damage: string
}

/** The fix of a case, present only once the page shows it. */
export interface McpLabFix {
    /** The steps the system runs after the fix. */
    readonly steps: ReadonlyArray<string>
    /** What comes out. */
    readonly result: string
    /** What the customer gains. */
    readonly gain: string
    /** How the fix goes, or null. */
    readonly fix: string | null
    /** The one idea the case proves, or null. */
    readonly idea: string | null
}

/** One case of the lab as the learner's AI reads it. */
export interface McpLabCase {
    /** The case id. */
    readonly id: string
    /** Happy or unhappy. */
    readonly kind: "happy" | "unhappy"
    /** The title. */
    readonly title: string
    /** Where the learner stands on it. */
    readonly status: McpLabCaseStatus
    /** The situation the case creates, or null. */
    readonly situation: string | null
    /** The interviewer's question the case answers, or null. */
    readonly question: string | null
    /** The switches the case runs under. */
    readonly chaos: ReadonlyArray<McpLabChaos>
    /** The ids of the invariants the case must keep. */
    readonly invariants: ReadonlyArray<string>
    /** The command the learner runs in the folder of the lab. */
    readonly command: string
    /** The hint levels the learner opened; a closed level is not here. */
    readonly hints: ReadonlyArray<McpLabHint>
    /** The system before the fix, or null when the lab gives none. */
    readonly before: McpLabBefore | null
    /** The fix; null until the case is revealed on the page. */
    readonly after: McpLabFix | null
}

/** One invariant of the lab. */
export interface McpLabInvariant {
    /** The invariant id. */
    readonly id: string
    /** The statement. */
    readonly text: string
}

/** One service of the lab. */
export interface McpLabServiceEntry {
    /** The service id. */
    readonly id: string
    /** The port it listens on. */
    readonly port: number
    /** Its own database, or null. */
    readonly db: string | null
    /** What it does. */
    readonly role: string
}

/** One readable page of a lab, written out as markdown. */
export interface McpLabSection {
    /** The number `lesson://<id>/section/<n>` uses. */
    readonly n: number
    /** The section id (`opening`, `architecture`, `case-<id>`…). */
    readonly id: string
    /** The title. */
    readonly title: string
    /** The markdown body. */
    readonly body: string
}

/** The lab of a lesson as the learner's AI reads it: what the lesson page shows this learner now. */
export interface McpLab {
    /** The lesson id. */
    readonly id: string
    /** The version served. */
    readonly version: string
    /** The locale of the text; a text without an English version stays Vietnamese. */
    readonly locale: string
    /** The title. */
    readonly title: string
    /** The interviewer's question that opens the lesson, or empty. */
    readonly description: string
    /** What the learner can do at the end. */
    readonly outcomes: ReadonlyArray<string>
    /** The file the learner edits. */
    readonly learnerFile: string
    /** The services the lab runs. */
    readonly services: ReadonlyArray<McpLabServiceEntry>
    /** The invariants. */
    readonly invariants: ReadonlyArray<McpLabInvariant>
    /** The case to work on now, or null when every case was green once. */
    readonly currentCaseId: string | null
    /** Every case in the order they open. */
    readonly cases: ReadonlyArray<McpLabCase>
    /** The pages of the lab in reading order. */
    readonly sections: ReadonlyArray<McpLabSection>
}
