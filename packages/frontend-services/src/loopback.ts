/** A host as the value rules read it, and which hosts are loopback hosts. */
import { Result, Schema } from "effect"
import * as NetAddress from "effect/net/NetAddress"

/** A host: an IP address, or a name in lower case. */
export const Host = Schema.Union([
  Schema.TaggedStruct("IpAddress", { address: Schema.IpAddress }),
  Schema.TaggedStruct("Name", { name: Schema.String.check(Schema.isLowercased()) })
])

export type Host = typeof Host.Type

/**
 * Reads a host written without brackets. Text that is not an IP address is a name, lowercased; nothing else about it
 * is checked.
 */
export const hostFromText = (text: string): Host =>
  Result.match(NetAddress.ipFromString(text), {
    onFailure: () => ({ _tag: "Name", name: text.toLowerCase() }),
    onSuccess: (address) => ({ _tag: "IpAddress", address })
  })

/**
 * The loopback host of docs/spec/startup/system_configuration.md: the name `localhost`, `127.0.0.0/8` or `::1`. A
 * `*.localhost` name is not one.
 */
export const isLoopbackHost = (host: Host): boolean =>
  host._tag === "Name" ? host.name === "localhost" : NetAddress.isLoopback(host.address)
