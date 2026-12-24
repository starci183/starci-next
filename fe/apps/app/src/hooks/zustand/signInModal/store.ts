"use client"

import { create, type StoreApi, type UseBoundStore } from "zustand"

/** The sign-in modal's local UI state; it carries no session or server data. */
type SignInModalState = {
    readonly isOpen: boolean
    /** Where the reader goes on after signing in, or undefined for the page they are on. */
    readonly returnTo: string | undefined
    readonly setOpen: (isOpen: boolean) => void
    /** Opens the modal and keeps the exact place, query included, a full-page sign-in comes back to. */
    readonly openFor: (returnTo: string) => void
}

/** One store, shared by the header's sign-in entry and the modal that opens on it. */
export const useSignInModalStore: UseBoundStore<StoreApi<SignInModalState>> = create<SignInModalState>()((set) => ({
    isOpen: false,
    returnTo: undefined,
    setOpen: (isOpen) => set({ isOpen, returnTo: undefined }),
    openFor: (returnTo) => set({ isOpen: true, returnTo }),
}))
