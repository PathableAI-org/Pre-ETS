/**
 * A fake Redis (RESP over TCP) and a fake OTLP HTTP collector on loopback, each released with the test's scope. They
 * record what they received and which connections are still open.
 */
import { Effect } from "effect"
import { createServer as createHttpServer } from "node:http"
import { type AddressInfo, createServer as createTcpServer, type Server, type Socket } from "node:net"

/** Tracks a server's connections and closes it, with them, when the scope ends. */
const serve = (server: Server) => {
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
    server.listen(0, "127.0.0.1", () => {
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
        socket.write(reply(command))
      }
    })
  })
  const running = yield* serve(server)
  /** When the last command arrived, on the `performance.now()` clock. */
  const lastContactAt = () => lastContact
  return { ...running, commands, lastContactAt, url: new URL(`redis://127.0.0.1:${running.port.toString()}`) }
})

interface CollectorRequest {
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
    request.on("data", (chunk: Buffer) => {
      bytes += chunk.length
    })
    request.on("end", () => {
      requests.push({ bytes, headers: request.headers, path: request.url ?? "" })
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
