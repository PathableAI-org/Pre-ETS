// What Testcontainers needs from the test runner's environment. None of it reaches the application.

import { execFileSync } from "node:child_process"

const contextEndpoint = () =>
  execFileSync("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], { encoding: "utf8" }).trim()

/**
 * Testcontainers looks for Docker at its usual sockets and never reads the Docker CLI's current context, which is how
 * colima and similar runtimes say where they listen. This gives it the CLI's answer.
 */
const useDockerContext = () => {
  if (process.env.DOCKER_HOST !== undefined) {
    return
  }
  const endpoint = contextEndpoint()
  if (endpoint.startsWith("unix://")) {
    process.env.DOCKER_HOST = endpoint
    // The path the cleanup container mounts, as the daemon sees it rather than this machine.
    process.env.TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE ??= "/var/run/docker.sock"
  }
}

export const prepareTestcontainers = () => {
  useDockerContext()
  // The cleanup container (Ryuk) stays this long after the run ends before it removes what is left and itself.
  process.env.TESTCONTAINERS_RYUK_RECONNECTION_TIMEOUT ??= "1s"
}
