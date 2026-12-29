import { createSeedData, type DemoDb } from "./seed";

let db: DemoDb = createSeedData();

export const getDb = (): DemoDb => db;

export const resetDemoDb = (): void => {
  db = createSeedData();
};

export const genId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
