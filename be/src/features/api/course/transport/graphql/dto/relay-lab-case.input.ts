import { Field, Float, InputType, Int } from "@nestjs/graphql"
import { Type } from "class-transformer"
import {
    ArrayMaxSize,
    ArrayMinSize,
    IsArray,
    IsBoolean,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    Matches,
    Max,
    MaxLength,
    Min,
    MinLength,
    ValidateNested,
} from "class-validator"
import {
    CASE_INVARIANTS_MAX,
    CASE_KINDS,
    CASE_MESSAGE_MAX,
    CASE_STATUSES,
    CASE_VALUE_MAX,
    TRACE_EVENTS_MAX,
    TRACE_KINDS,
    TRACE_TEXT_MAX,
} from "@modules/platform/relay-protocol"

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/u
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/u
const COMMIT = /^[0-9a-f]{40}$/u
const CHAOS_KEY = /^[A-Z][A-Z0-9_]{0,63}$/u

@InputType()
/** The queue envelope every case upload carries: the client event id and the task of the lab (`course:<course>/<lesson>`). */
export class RelayLabCaseEnvelopeInput {
    /** The client event id (uuid); a resend of the same id stores nothing twice. */
    @Field(() => String)
    @IsUUID()
    @MaxLength(36)
    eventId!: string

    /** The task of the lab's manifests, `course:<course>/<lesson>`. */
    @Field(() => String)
    @IsString()
    @MaxLength(200)
    taskId!: string
}

@InputType()
/** One chaos switch of a case run, on the wire as key and value text. */
export class RelayLabCaseChaosInput {
    /** The switch name, upper snake case. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(CHAOS_KEY)
    key!: string

    /** The switch value as text. */
    @Field(() => String)
    @IsString()
    @MaxLength(200)
    value!: string
}

@InputType()
/** How one case of a run ended. */
export class RelayLabCaseUpToInput {
    /** The case id. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    caseId!: string

    /** green, red or error. */
    @Field(() => String)
    @MaxLength(16)
    @IsIn(CASE_STATUSES)
    status!: string
}

@InputType()
/** Why a case failed: the invariant that broke and the assertion's words. */
export class RelayLabCaseFailureInput {
    /** The invariant id, or null when the run did not name one. */
    @Field(() => String, { nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    invariant?: string | null

    /** Every invariant id the run reported broken, in report order. */
    @Field(() => [String], { nullable: true })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(CASE_INVARIANTS_MAX)
    @IsString({ each: true })
    @Matches(SLUG, { each: true })
    invariants?: Array<string> | null

    /** The assertion message. */
    @Field(() => String)
    @IsString()
    @MaxLength(CASE_MESSAGE_MAX)
    message!: string

    /** What was expected. */
    @Field(() => String, { nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(CASE_VALUE_MAX)
    expected?: string | null

    /** What happened. */
    @Field(() => String, { nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(CASE_VALUE_MAX)
    actual?: string | null
}

@InputType()
/** `case.result`: one run of a case and every case before it. */
export class RelayLabCaseResultInput extends RelayLabCaseEnvelopeInput {
    /** The lesson. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    lessonId!: string

    /** The case. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    caseId!: string

    /** happy or unhappy. */
    @Field(() => String)
    @MaxLength(16)
    @IsIn(CASE_KINDS)
    kind!: string

    /** green, red or error. */
    @Field(() => String)
    @MaxLength(16)
    @IsIn(CASE_STATUSES)
    status!: string

    /** When it ran, ISO 8601 in UTC. */
    @Field(() => String)
    @IsString()
    @MaxLength(32)
    @Matches(INSTANT)
    ranAt!: string

    /** How long it took, in milliseconds. */
    @Field(() => Int)
    @IsInt()
    @Min(0)
    @Max(86_400_000)
    durationMs!: number

    /** The commit the learner's checkout stood on (40 hex), or null when git did not say. */
    @Field(() => String, { nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(40)
    @Matches(COMMIT)
    learnerCommit?: string | null

    /** The chaos switches the case runs under. */
    @Field(() => [RelayLabCaseChaosInput])
    @IsArray()
    @ArrayMaxSize(50)
    @ValidateNested({ each: true })
    @Type(() => RelayLabCaseChaosInput)
    chaos!: Array<RelayLabCaseChaosInput>

    /** Every case the run covered, in teaching order, the asked case last. */
    @Field(() => [RelayLabCaseUpToInput])
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => RelayLabCaseUpToInput)
    upTo!: Array<RelayLabCaseUpToInput>

    /** Present exactly when the status is not green. */
    @Field(() => RelayLabCaseFailureInput, { nullable: true })
    @IsOptional()
    @ValidateNested()
    @Type(() => RelayLabCaseFailureInput)
    failed?: RelayLabCaseFailureInput | null
}

@InputType()
/** `case.hint`: one hint level opened. */
export class RelayLabCaseHintInput extends RelayLabCaseEnvelopeInput {
    /** The lesson. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    lessonId!: string

    /** The case. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    caseId!: string

    /** The level, 1 to 3. */
    @Field(() => Int)
    @IsInt()
    @Min(1)
    @Max(3)
    level!: number

    /** When it opened, ISO 8601 in UTC. */
    @Field(() => String)
    @IsString()
    @MaxLength(32)
    @Matches(INSTANT)
    at!: string
}

@InputType()
/** `case.reset`: the learner file was reset to a case's reference step. */
export class RelayLabCaseResetInput extends RelayLabCaseEnvelopeInput {
    /** The lesson. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    lessonId!: string

    /** The case. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    caseId!: string

    /** The branch the learner's own work was kept on. */
    @Field(() => String)
    @IsString()
    @MaxLength(200)
    stashedBranch!: string

    /** When it happened, ISO 8601 in UTC. */
    @Field(() => String)
    @IsString()
    @MaxLength(32)
    @Matches(INSTANT)
    at!: string
}

@InputType()
/** One event of a run's timeline: what the lab logged, `atMs` after the first event of the scenario. */
export class RelayLabCaseTraceEventInput {
    /** Milliseconds after the first event. */
    @Field(() => Int)
    @IsInt()
    @Min(0)
    @Max(86_400_000)
    atMs!: number

    /** The service that logged it, or `frontend`, `lab` or `check`. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    service!: string

    /** request, response, chaos or db. */
    @Field(() => String)
    @MaxLength(16)
    @IsIn(TRACE_KINDS)
    kind!: string

    /** What happened. */
    @Field(() => String)
    @IsString()
    @MinLength(1)
    @MaxLength(TRACE_TEXT_MAX)
    text!: string

    /** The money of the step in dong. */
    @Field(() => Float, { nullable: true })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(1_000_000_000_000)
    amount?: number | null

    /** The HTTP status of the step, 0 when no response came back. */
    @Field(() => Int, { nullable: true })
    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(999)
    status?: number | null

    /** True on the line where the case's condition broke. */
    @Field(() => Boolean, { nullable: true })
    @IsOptional()
    @IsBoolean()
    failed?: boolean | null
}

@InputType()
/** `case.trace`: the timeline of a run of a case that was not green. */
export class RelayLabCaseTraceInput extends RelayLabCaseEnvelopeInput {
    /** The lesson. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    lessonId!: string

    /** The case. */
    @Field(() => String)
    @IsString()
    @MaxLength(64)
    @Matches(SLUG)
    caseId!: string

    /** The `ranAt` of the `case.result` this timeline belongs to, ISO 8601 in UTC. */
    @Field(() => String)
    @IsString()
    @MaxLength(32)
    @Matches(INSTANT)
    ranAt!: string

    /** The events in time order. */
    @Field(() => [RelayLabCaseTraceEventInput])
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(TRACE_EVENTS_MAX)
    @ValidateNested({ each: true })
    @Type(() => RelayLabCaseTraceEventInput)
    events!: Array<RelayLabCaseTraceEventInput>
}
