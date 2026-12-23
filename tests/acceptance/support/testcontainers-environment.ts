// What Testcontainers needs from the test runner's environment. None of it reaches the application.

import { execFileSync } from "node:child_process"

const contextEndpoint = () =>
  execFileSync("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], { encoding: "utf8" }).trim()

/** The endpoint schemes Testcontainers connects to when it is given the endpoint alone, as it is here. */
const supportedSchemes = ["http://", "tcp://", "unix://"]

/**
 * Testcontainers never reads the Docker CLI's current context, which is how colima and similar runtimes say where they
 * listen. Unless DOCKER_HOST is already set, this sets it to the context's endpoint, and throws if Testcontainers cannot
 * connect to that endpoint's scheme (such as ssh://). For a unix:// endpoint it also sets the socket path that the
 * cleanup container mounts, unless that is already set. It does not pass on the context's TLS files.
 */
const useDockerContext = () => {
  if (process.env.DOCKER_HOST !== undefined) {
    return
  }
  const endpoint = contextEndpoint()
  if (!supportedSchemes.some((scheme) => endpoint.startsWith(scheme))) {
    throw new Error(`Testcontainers cannot connect to the Docker context's endpoint: ${endpoint}`)
  }
  process.env.DOCKER_HOST = endpoint
  if (endpoint.startsWith("unix://")) {
    // The path as the daemon sees it rather than this machine.
    process.env.TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE ??= "/var/run/docker.sock"
  }
}

export const prepareTestcontainers = () => {
  useDockerContext()
  // The cleanup container (Ryuk) stays this long after the run ends before it removes what is left and itself.
  process.env.TESTCONTAINERS_RYUK_RECONNECTION_TIMEOUT ??= "1s"
}
