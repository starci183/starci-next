"use client"

import { useState } from "react"
import type { ReviewerWrite } from "./useReviewerWrite"

/** The teacher's two reviewer forms. */
type ReviewerFormName = "appoint" | "assign"

/** Which form is open, and how one is opened, closed and sent. */
export interface ReviewerForm {
    readonly openForm: ReviewerFormName | undefined
    readonly open: (form: ReviewerFormName) => void
    readonly close: () => void
    /** Runs a form's write and closes the form once the server accepts it; a refusal keeps the form open. */
    readonly send: (work: () => Promise<unknown>, done: string) => void
}

/** Holds the one open reviewer form over the shared write. */
export const useReviewerForm = (write: ReviewerWrite): ReviewerForm => {
    const [openForm, setOpenForm] = useState<ReviewerFormName>()
    const close = (): void => setOpenForm(undefined)
    return {
        openForm,
        close,
        open: (form) => {
            write.clear()
            setOpenForm(form)
        },
        send: (work, done) =>
            void write.run(work, done).then((isDone) => {
                if (isDone) close()
            }),
    }
}
