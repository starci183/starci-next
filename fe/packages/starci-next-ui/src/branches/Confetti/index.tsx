"use client"

import { useEffect, useRef } from "react"
import { Fragment } from "@starci/grammar/common"
import { CONFETTI_CANVAS_CLASS_NAME } from "./classNames"
import "./confetti.fragment.css"

const TOKEN_VARS: ReadonlyArray<string> = ["--accent", "--success", "--warning", "--danger", "--foreground"]

const PIECES = 160
const DURATION_MS = 2600

type Piece = {
    x: number
    y: number
    vx: number
    vy: number
    size: number
    angle: number
    spin: number
    color: string
}

/** Deterministic unit float in [0, 1) from an integer seed for confetti motion. */
const unitNoise = (seed: number): number => (((seed * 1664525 + 1013904223) >>> 0) % 10000) / 10000

const paletteOf = (): ReadonlyArray<string> => {
    const styles = window.getComputedStyle(document.documentElement)
    const resolved = TOKEN_VARS.map((name) => styles.getPropertyValue(name).trim()).filter((value) => value !== "")
    return resolved.length > 0 ? resolved : ["currentColor"]
}

const piecesOf = (width: number, height: number, colors: ReadonlyArray<string>): Piece[] =>
    Array.from({ length: PIECES }, (_, index) => {
        const fromLeft = index % 2 === 0
        const speed = 9 + unitNoise(index * 5 + 1) * 9
        const angle = (fromLeft ? -60 : -120) * (Math.PI / 180) + (unitNoise(index * 5 + 2) - 0.5) * 0.7
        return {
            x: fromLeft ? width * 0.1 : width * 0.9,
            y: height,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed * 1.6,
            size: 6 + unitNoise(index * 5 + 3) * 6,
            angle: unitNoise(index * 5 + 4) * Math.PI,
            spin: (unitNoise(index * 5 + 5) - 0.5) * 0.3,
            color: colors[index % colors.length] ?? "currentColor",
        }
    })

const drawStep = (context: CanvasRenderingContext2D, pieces: ReadonlyArray<Piece>, elapsed: number): void => {
    context.clearRect(0, 0, window.innerWidth, window.innerHeight)
    context.globalAlpha = Math.max(0, Math.min(1, (DURATION_MS - elapsed) / (DURATION_MS / 3)))
    for (const piece of pieces) {
        piece.vy += 0.35
        piece.vx *= 0.99
        piece.x += piece.vx
        piece.y += piece.vy
        piece.angle += piece.spin
        context.save()
        context.translate(piece.x, piece.y)
        context.rotate(piece.angle)
        context.fillStyle = piece.color
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2)
        context.restore()
    }
}

type ConfettiProps = {
    /** The moment to celebrate: the burst fires when this turns true while the page is open. */
    readonly when: boolean
}

/**
 * BRANCH - `Confetti`: one burst of paper over the page when something the learner waited for
 * finishes. It draws nothing in the tree; the burst is a canvas above the page that cleans itself up.
 */
export const Confetti = (props: ConfettiProps) => {
    const { when } = props
    const previous = useRef(when)
    useEffect(() => {
        const shouldBurst = when && !previous.current
        previous.current = when
        if (!shouldBurst || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined
        const canvas = document.createElement("canvas")
        canvas.setAttribute("aria-hidden", "true")
        canvas.className = CONFETTI_CANVAS_CLASS_NAME
        const ratio = window.devicePixelRatio || 1
        canvas.width = window.innerWidth * ratio
        canvas.height = window.innerHeight * ratio
        document.body.appendChild(canvas)
        const context = canvas.getContext("2d")
        if (context === null) {
            canvas.remove()
            return undefined
        }
        context.scale(ratio, ratio)
        const pieces = piecesOf(window.innerWidth, window.innerHeight, paletteOf())
        const started = performance.now()
        let handle = 0
        const frame = (now: number): void => {
            const elapsed = now - started
            drawStep(context, pieces, elapsed)
            if (elapsed < DURATION_MS) handle = window.requestAnimationFrame(frame)
            else canvas.remove()
        }
        handle = window.requestAnimationFrame(frame)
        return () => {
            window.cancelAnimationFrame(handle)
            canvas.remove()
        }
    }, [when])
    return <Fragment reason="external: canvas-confetti">{null}</Fragment>
}
