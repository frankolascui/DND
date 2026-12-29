// Recuerda los ajustes en este navegador. Puede estar bloqueado
// (modo privado): entonces el juego sigue igual, pero sin recordar.
export function leer(k: string): string | null { try { return localStorage.getItem(k); } catch { return memoria[k] ?? null; } }
export function guardar(k: string, v: string): void { memoria[k] = v; try { localStorage.setItem(k, v); } catch { /* sin guardar */ } }
const memoria: Record<string, string> = {};
