import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { buildSchema, getNamedType, isInputObjectType, isInterfaceType, isObjectType, parse, validate, type GraphQLType } from "graphql"

interface FieldDefinition {
    readonly name: string
    readonly type: GraphQLType
}

const services = ["identity-api", "commerce-api", "learning-api", "career-api"]
const schemas = services.map((service) =>
    buildSchema(readFileSync(resolve(__dirname, "../../../../contracts", service, "schema.graphql"), "utf8")),
)
const types = schemas.flatMap((schema) => Object.values(schema.getTypeMap()).filter((type) => !type.name.startsWith("__")))
const fields = types.flatMap((type) => {
    if (!isObjectType(type) && !isInterfaceType(type) && !isInputObjectType(type)) return []
    const definitions: ReadonlyArray<FieldDefinition> = Object.values(type.getFields())
    return definitions.map((field) => ({
        owner: type.name,
        name: field.name,
        target: getNamedType(field.type).name,
    }))
})

const distinct = (items: Array<string>): Array<string> => [...new Set(items)].sort((left, right) => left.localeCompare(right))

const operation = (field: string) =>
    parse("query Lesson($input: CourseLessonInput!) { courseLesson(input: $input) { " + field + " } }")

describe("Lab files stay on the server across all four GraphQL contracts", () => {
    it("only exposes learner mirrors and public file links", () => {
        expect(distinct(types.map((type) => type.name).filter((name) => /LabFiles?|LabSource|LabHidden|LabFramework|LabGrader/iu.test(name)))).toEqual([
            "CourseLabFileType",
            "RelayLabFileInput",
            "RelayLabFilesInput",
        ])
        const references = fields.filter((field) =>
            /^(Course|RelayLab)/u.test(field.owner) && (/File/u.test(field.target) || field.name === "files"),
        )
        expect(distinct(references.map((field) => field.owner + "." + field.name + " -> " + field.target))).toEqual([
            "CourseArchitectureType.files -> CourseArchitectureFileType",
            "CourseLabType.files -> CourseLabFileType",
            "CourseProductionType.files -> CourseProductionFileType",
            "RelayLabFilesInput.files -> RelayLabFileInput",
        ])
        const completeFiles = types.filter((type) => isObjectType(type) && /^(Course|RelayLab)/u.test(type.name)
            && ["path", "text", "sha256"].every((key) => key in type.getFields()))
        expect(distinct(completeFiles.map((type) => type.name))).toEqual(["CourseLabFileType"])
    })

    it("keeps hidden data off every field, including types repeated across services", () => {
        const reserved = new Set(["source", "hidden", "framework", "cells", "rungs"])
        expect(distinct(fields.filter((field) => reserved.has(field.name)).map((field) => field.owner + "." + field.name))).toEqual([
            "LessonEssentialType.source",
            "PracticeSolveInput.source",
            "ProjectSlotType.source",
            "PublicCvLineType.source",
            "RecallItemSummaryType.source",
            "RecallItemType.source",
        ])
    })

    it.each([
        { name: "CourseProductionFileType", keys: ["path", "url"] },
        { name: "CourseArchitectureFileType", keys: ["excerpt", "marks", "path", "role"] },
        { name: "CourseGraderType", keys: ["faults", "steps"] },
        { name: "CourseReferenceType", keys: ["checked", "command", "commit", "lang", "libs", "note", "repo", "shows", "stack", "url", "variants"] },
    ])("exposes only public fields of $name", ({ name, keys }) => {
        const definitions = types.filter((type) => type.name === name)
        expect(definitions.length).toBeGreaterThan(0)
        for (const type of definitions) expect(isObjectType(type) ? Object.keys(type.getFields()).sort((left, right) => left.localeCompare(right)) : []).toEqual(keys)
    })

    it("accepts a lesson read but rejects each private field on that same query", () => {
        const learning = schemas.find((schema) => schema.getQueryType()?.getFields().courseLesson)
        expect(learning).toBeDefined()
        if (!learning) return
        expect(validate(learning, operation("__typename"))).toHaveLength(0)
        for (const field of ["hidden", "source", "framework", "cells", "rungs"]) {
            const errors = validate(learning, operation(field))
            expect(errors).toHaveLength(1)
            expect(errors[0]?.message).toContain('Cannot query field "' + field + '" on type "CourseLessonType"')
        }
    })
})
