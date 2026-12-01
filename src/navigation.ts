export function resolveModule(hash: string): "home" | "performance" {
  return hash === "#/performance" ? "performance" : "home";
}
