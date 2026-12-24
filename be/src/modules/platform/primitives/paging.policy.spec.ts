import { Test } from "@nestjs/testing"
import { eachPage } from "./paging.policy"

/** The token the testing module provides the function under. */
const SUBJECT_TOKEN: unique symbol = Symbol("platform.primitives.each-page")

const loadSubject = async (): Promise<typeof eachPage> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: SUBJECT_TOKEN, useValue: eachPage }],
    }).compile()
    return moduleRef.get<typeof eachPage>(SUBJECT_TOKEN)
}

describe("eachPage", () => {
    it.each([
        [[], [""]],
        [["a"], [""]],
        [
            ["a", "b"],
            ["", "b"],
        ],
        [
            ["a", "b", "c"],
            ["", "b"],
        ],
    ])("reads %j in pages of two, each after the last key of the one before", async (rows, starts) => {
        const subject = await loadSubject()
        const asked: Array<string> = []
        const read = (after: string): Promise<ReadonlyArray<string>> => {
            asked.push(after)
            return Promise.resolve(rows.filter((row) => row > after).slice(0, 2))
        }

        await expect(subject({ first: "", size: 2, read, keyOf: (row) => row })).resolves.toBe(rows.length)
        expect(asked).toEqual(starts)
    })
})
