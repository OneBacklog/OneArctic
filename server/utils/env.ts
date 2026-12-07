/** Read a mandatory environment variable, failing with a clear message when it is missing. */
export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} environment variable is required.`)
  }
  return value
}
