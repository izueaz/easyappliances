/** Thrown when a service is called but its settings are missing — the message says which ones. */
export class ConfigError extends Error {
  constructor(service: string, vars: string[]) {
    super(`${service} is not configured: set ${vars.join(', ')} in the app's .env file (see .env.example).`);
    this.name = 'ConfigError';
  }
}
