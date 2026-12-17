export function shadowRuntimeVersion(script: string): string | undefined {
  return script.match(/\bconst\s+RUNTIME_CONTRACT\s*=\s*["']([a-zA-Z0-9-]+)["']/)?.[1];
}
