import "./globals.css"
import { connection } from "next/server"
import { AppGlobalNotFoundPage } from "@/features/pages/AppGlobalNotFoundPage"

/** The root unknown-address slot: an address no locale segment caught (it brings its own document). */
const NotFound = async () => {
    // This route sits outside the dynamic locale layout and reads the deployment's public media origin.
    await connection()
    return <AppGlobalNotFoundPage />
}

export default NotFound
