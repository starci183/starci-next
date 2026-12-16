import { failing } from "./failure"

type OperationResult<T> = { readonly data?: T | null | undefined }

/** The data of an operation; an answer with no data is a defect, never an empty result. */
export const answeredData = async <T>(
    call: Promise<OperationResult<T>>,
    operation: string,
): Promise<NonNullable<T>> => {
    const { data } = await call
    if (data === undefined || data === null) throw new Error(`${operation} answered no data`)
    return data
}

/** Runs a GraphQL query through `failing`, throws when `data` is missing, and projects the result. */
export const readOrThrow = async <TQuery, TResult>(
    run: () => Promise<OperationResult<TQuery>>,
    select: (data: TQuery) => TResult,
    name: string,
): Promise<TResult> => {
    const { data } = await failing(run)
    if (data === undefined || data === null) throw new Error(`${name} answered no data`)
    return select(data)
}
