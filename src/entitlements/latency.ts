import type { Latency } from "./types.js";

const LATENCY_ORDER: Latency[] = ["real_time", "delayed", "eod"];

export function latencyRank(latency: Latency): number {
  return LATENCY_ORDER.indexOf(latency);
}

export function isLatencyEntitled(
  requested: Latency,
  allowedScope: Latency[],
): boolean {
  return allowedScope.includes(requested);
}

export function isRealTimeData(latency: Latency): boolean {
  return latency === "real_time";
}
