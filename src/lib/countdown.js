export function formatCountdown(ms) {
  const value = Number(ms);
  const total = Number.isFinite(value) ? Math.max(0, Math.floor(value / 1000)) : 0;
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  return days > 0 ? `${days}d ${clock}` : clock;
}
