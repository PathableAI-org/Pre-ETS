/**
 * A fake Redis (RESP over TCP), recording TCP and TLS servers and a fake OTLP HTTP collector on loopback, each released with the test's scope. They
 * record what they received and which connections are still open.
 */
import { Effect } from "effect"
import { execFile } from "node:child_process"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { createServer as createHttpServer } from "node:http"
import { type AddressInfo, connect, createServer as createTcpServer, type Server, type Socket } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createServer as createTlsServer } from "node:tls"
import { promisify } from "node:util"

/** Tracks a server's connections and closes it, with them, when the scope ends. */
const serve = (server: Server, requested = 0) => {
  const open = new Set<Socket>()
  let accepted = 0
  server.on("connection", (socket) => {
    accepted += 1
    open.add(socket)
    socket.on("error", () => {
      socket.destroy()
    })
    socket.on("close", () => open.delete(socket))
  })

  const listen = Effect.callback<number>((resume) => {
    server.listen(requested, "127.0.0.1", () => {
      resume(Effect.succeed((server.address() as AddressInfo).port))
    })
  })
  const close: Effect.Effect<void> = Effect.callback((resume) => {
    for (const socket of open) socket.destroy()
    server.close(() => {
      resume(Effect.void)
    })
  })

  /** Completes once every connection has closed. A test's timeout bounds the wait. */
  const closed = Effect.gen(function*() {
    while (open.size > 0) yield* Effect.sleep("10 millis")
  })

  return Effect.map(Effect.acquireRelease(listen, () => close), (port) => ({
    closed,
    connections: () => accepted,
    port
  }))
}

/** A loopback port that nothing listens on. */
export const unusedPort: Effect.Effect<number> = Effect.callback<number>((resume) => {
  const server = createTcpServer()
  server.listen(0, "127.0.0.1", () => {
    const { port } = server.address() as AddressInfo
    server.close(() => {
      resume(Effect.succeed(port))
    })
  })
})

export interface FakeRedisOptions {
  /** How it answers data commands. `"garbage"` replies with another protocol. */
  readonly behavior?: "garbage" | "rejects" | "unavailable" | undefined
  /** Receives `"redis"` for each connection and each command, to compare the order of contacts across servers. */
  readonly contacts?: string[] | undefined
  /** Holds back the reply to the first `PING` until the next command arrives, then sends both in order. */
  readonly holdFirstPing?: boolean | undefined
  /** The port to listen on, to bring a stopped server back on the same address. */
  readonly port?: number | undefined
  /** When set, the server asks for this password. When not, it refuses any password it is given. */
  readonly password?: string | undefined
}

const bulk = (value: string): string => `$${Buffer.byteLength(value).toString()}\r\n${value}\r\n`

/** Reads a RESP length line, `*n` or `$n`, at `start`; undefined while the buffer holds only part of it. */
const readLength = (buffer: string, start: number, marker: "$" | "*") => {
  const line = /(\$|\*)(\d+)\r\n/y
  line.lastIndex = start
  const match = line.exec(buffer)
  return match?.[1] === marker ? { end: line.lastIndex, length: Number(match[2]) } : undefined
}

/** Reads one command, a RESP array of bulk strings, at `start`; undefined while any of it is missing. */
const readCommand = (buffer: string, start: number) => {
  const array = readLength(buffer, start, "*")
  if (array === undefined) return undefined
  const args: string[] = []
  let end = array.end
  while (args.length < array.length) {
    const bulkString = readLength(buffer, end, "$")
    if (bulkString === undefined || buffer.length < bulkString.end + bulkString.length + 2) return undefined
    args.push(buffer.slice(bulkString.end, bulkString.end + bulkString.length))
    end = bulkString.end + bulkString.length + 2
  }
  return { args, end }
}

/** Splits the complete commands off a buffer. */
const parseCommands = (buffer: string): { readonly commands: string[][]; readonly rest: string } => {
  const commands: string[][] = []
  let end = 0
  for (let command = readCommand(buffer, end); command !== undefined; command = readCommand(buffer, end)) {
    commands.push(command.args)
    end = command.end
  }
  return { commands, rest: buffer.slice(end) }
}

const wrongPassword = "-WRONGPASS invalid username-password pair or user is disabled.\r\n"
const noAuthentication = "-NOAUTH Authentication required.\r\n"

const refusals = {
  rejects: "-ERR unknown command\r\n",
  unavailable: "-LOADING Redis is loading the dataset in memory\r\n"
} as const

/** One connection's replies. Only the data commands a test sends are implemented. */
const redisSession = (options: FakeRedisOptions, store: Map<string, string>) => {
  let authenticated = options.password === undefined

  const authenticate = (password: string | undefined): boolean => {
    authenticated = password === options.password
    return authenticated
  }

  const hello = ([, protocol, keyword, , password]: readonly string[]): string => {
    if (keyword?.toUpperCase() === "AUTH" && !authenticate(password)) return wrongPassword
    if (!authenticated) return noAuthentication
    const fields = `${bulk("server")}${bulk("redis")}${bulk("proto")}:${protocol ?? "2"}\r\n`
    return protocol === "3" ? `%2\r\n${fields}` : `*4\r\n${fields}`
  }

  const dataReplies = new Map<string, (key: string, value: string) => string>([
    ["GET", (key) => {
      const stored = store.get(key)
      return stored === undefined ? "$-1\r\n" : bulk(stored)
    }],
    ["PING", () => "+PONG\r\n"],
    ["SET", (key, value) => {
      store.set(key, value)
      return "+OK\r\n"
    }]
  ])

  const data = ([name, key = "", value = ""]: readonly string[]): string => {
    if (options.behavior === "rejects" || options.behavior === "unavailable") return refusals[options.behavior]
    return dataReplies.get(name?.toUpperCase() ?? "")?.(key, value) ?? "+OK\r\n"
  }

  return (command: readonly string[]): string => {
    const name = command[0]?.toUpperCase()
    if (name === "HELLO") return hello(command)
    if (name === "AUTH") return authenticate(command.at(-1)) ? "+OK\r\n" : wrongPassword
    if (!authenticated) return noAuthentication
    return name === "CLIENT" ? "+OK\r\n" : data(command)
  }
}

export const fakeRedis = Effect.fnUntraced(function*(options: FakeRedisOptions = {}) {
  const commands: string[][] = []
  const store = new Map<string, string>()
  let lastContact: number | undefined
  let hold = options.holdFirstPing === true
  let held = ""
  const server = createTcpServer((socket) => {
    options.contacts?.push("redis")
    const reply = redisSession(options, store)
    let buffer = ""
    socket.setEncoding("utf8")
    socket.on("data", (chunk) => {
      if (options.behavior === "garbage") {
        socket.end("HTTP/1.1 400 Bad Request\r\n\r\n")
        return
      }
      const parsed = parseCommands(buffer + chunk.toString())
      buffer = parsed.rest
      for (const command of parsed.commands) {
        options.contacts?.push("redis")
        lastContact = performance.now()
        commands.push(command)
        const answer = reply(command)
        if (hold && command[0]?.toUpperCase() === "PING") {
          hold = false
          held = answer
          continue
        }
        socket.write(held + answer)
        held = ""
      }
    })
  })
  const running = yield* serve(server, options.port)
  /** When the last command arrived, on the `performance.now()` clock. */
  const lastContactAt = () => lastContact
  return { ...running, commands, lastContactAt, url: new URL(`redis://127.0.0.1:${running.port.toString()}`) }
})

/** A server that records the bytes each connection sends and replies with `reply`, or never replies. */
export const recordingServer = Effect.fnUntraced(function*(reply?: string) {
  const received: Buffer[] = []
  const server = createTcpServer((socket) => {
    socket.on("data", (chunk: Buffer) => {
      received.push(chunk)
      if (reply !== undefined) socket.end(reply)
    })
  })
  const running = yield* serve(server)
  return { ...running, received: () => Buffer.concat(received) }
})

/** A self-signed certificate for one DNS name, and its key, made with `openssl` so that no key is committed. */
export const selfSignedCertificate = Effect.fnUntraced(function*(name: string) {
  const directory = yield* Effect.acquireRelease(
    Effect.promise(() => mkdtemp(join(tmpdir(), "certificate-"))),
    (path) => Effect.promise(() => rm(path, { force: true, recursive: true }))
  )
  const key = join(directory, "key")
  const cert = join(directory, "certificate")
  yield* Effect.promise(() =>
    promisify(execFile)("openssl", [
      ...["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "1"],
      ...["-keyout", key, "-out", cert, "-subj", `/CN=${name}`, "-addext", `subjectAltName=DNS:${name}`]
    ])
  )
  return yield* Effect.promise(async () => ({ cert: await readFile(cert, "utf8"), key: await readFile(key, "utf8") }))
})

/** A TLS server that records what it is sent once decrypted, and hands each connection to `plain`, when given. */
export const tlsServer = Effect.fnUntraced(function*(
  certificate: { readonly cert: string; readonly key: string },
  plain?: number
) {
  const received: Buffer[] = []
  const serverNames: (false | string | null)[] = []
  const server = createTlsServer(certificate, (socket) => {
    serverNames.push(socket.servername)
    socket.on("error", () => socket.destroy())
    socket.on("data", (chunk: Buffer) => {
      received.push(chunk)
    })
    if (plain === undefined) return
    const upstream = connect(plain, "127.0.0.1")
    socket.on("close", () => upstream.destroy())
    socket.pipe(upstream).pipe(socket)
  })
  const running = yield* serve(server)
  return { ...running, received: () => Buffer.concat(received).toString(), serverNames }
})

interface CollectorRequest {
  readonly body: Buffer
  readonly bytes: number
  readonly headers: Readonly<Record<string, string | string[] | undefined>>
  readonly path: string
}

export interface FakeCollectorOptions {
  /**
   * A status to reply with. `"garbage"` replies with something that is not HTTP; `"silent-after-first"` accepts the
   * first request and never replies to a later one.
   */
  readonly behavior?: "garbage" | "silent-after-first" | number | undefined
  /** Receives `"collector:<path>"` for each request, to compare the order of contacts across servers. */
  readonly contacts?: string[] | undefined
}

export const fakeCollector = Effect.fnUntraced(function*(options: FakeCollectorOptions = {}) {
  const behavior = options.behavior ?? 200
  const requests: CollectorRequest[] = []
  const server = createHttpServer((request, response) => {
    options.contacts?.push(`collector:${request.url ?? ""}`)
    let bytes = 0
    const chunks: Buffer[] = []
    request.on("data", (chunk: Buffer) => {
      bytes += chunk.length
      chunks.push(chunk)
    })
    request.on("end", () => {
      requests.push({ body: Buffer.concat(chunks), bytes, headers: request.headers, path: request.url ?? "" })
      if (behavior === "silent-after-first" && requests.length > 1) return
      if (behavior === "garbage") {
        request.socket.end("+PONG\r\n")
        return
      }
      response.writeHead(behavior === "silent-after-first" ? 200 : behavior, {
        "content-type": "application/x-protobuf"
      })
      response.end()
    })
  })
  const running = yield* serve(server)
  return { ...running, requests, url: new URL(`http://127.0.0.1:${running.port.toString()}`) }
})
