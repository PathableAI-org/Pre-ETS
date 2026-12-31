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
