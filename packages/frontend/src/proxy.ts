import type { NextProxy } from "next/server"

import { createProtectionProxy } from "@pathableai/pre-ets-frontend-services"

import {
  actionDenialResponse,
  forbiddenDocumentResponse,
  recoveryDocumentResponse,
  tenantFailureResponse
} from "./features/access-responses.ts"

/**
 * Every matched request passes the default protection gate before any page, route handler, or Server Action. A session
 * for another tenant gets the 403 forbidden page as the proxy's own response, not a rewrite: Next normalizes loopback
 * hosts to `localhost`, so a rewrite would become an external proxy when Next binds `127.0.0.1`.
 */
export const proxy: NextProxy = createProtectionProxy({
  actionDenial: actionDenialResponse,
  forbiddenDocument: forbiddenDocumentResponse,
  recoveryDocument: recoveryDocumentResponse,
  tenantFailure: tenantFailureResponse
})

/** Only framework build assets and development tooling bypass the gate (asset designation pending finding F-1). */
export const config = {
  matcher: ["/((?!_next/static/|_next/webpack-hmr|__nextjs).*)"]
}
