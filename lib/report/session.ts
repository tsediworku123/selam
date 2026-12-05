export type Survivor = {
  ref: string;
  region: string;
  woreda: string;
  kebele: string;
};

let current: Survivor | null = null;

export function setSession(survivor: Survivor): void {
  current = survivor;
}

export function hasSession(): boolean {
  return current !== null;
}

export function getSession(): Survivor | null {
  return current;
}

export function clearSession(): void {
  current = null;
}

