/** Reading the OTLP protobuf bodies a collector received. */

/**
 * The string values a body gives an attribute. An attribute is a `KeyValue`: `0x0a`, the key's length and the key, then
 * `0x12` and the length of an `AnyValue`, whose string is `0x0a`, its length and the text. Only lengths under 128, which
 * take one byte, are read.
 */
export const resourceAttributeValues = (body: Buffer, key: string): readonly string[] => {
  const marker = Buffer.from([0x0a, key.length, ...Buffer.from(key), 0x12])
  const values: string[] = []
  for (let at = body.indexOf(marker); at !== -1; at = body.indexOf(marker, at + 1)) {
    const value = at + marker.length + 1
    if (body[value] !== 0x0a) continue
    const start = value + 2
    values.push(body.toString("utf8", start, start + (body[value + 1] ?? 0)))
  }
  return values
}

/** The bodies sent to `path`, as one. */
export const bodies = (collector: { readonly requests: readonly { body: Buffer; path: string }[] }, path: string) =>
  Buffer.concat(collector.requests.filter((request) => request.path === path).map(({ body }) => body))

/** How often `body` holds the protobuf string field `tag` with exactly `text`, which is shorter than 128 bytes. */
export const occurrences = (body: Buffer, tag: number, text: string) => {
  const field = Buffer.from([tag, text.length, ...Buffer.from(text)])
  let count = 0
  for (let at = body.indexOf(field); at !== -1; at = body.indexOf(field, at + 1)) count += 1
  return count
}

/** The tag of an `AnyValue`'s string, such as a log record's body. */
export const stringValueTag = 0x0a

/** The tag of a span's name. */
export const spanNameTag = 0x2a

/** The tag of the name of an event on a span. */
export const eventNameTag = 0x12

/** A span's status, when it is an error with no message. */
export const errorStatus = Buffer.from([0x7a, 0x02, 0x18, 0x02])
