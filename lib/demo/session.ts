import { DEMO_ADMIN_ID, DEMO_VOLUNTEER_ID } from "./seed";

export const DEMO_ACCOUNTS = {
  volunteer: {
    id: DEMO_VOLUNTEER_ID,
    email: "demo@ecovolunteer.app",
    password: "demo1234",
  },
  admin: {
    id: DEMO_ADMIN_ID,
    email: "admin@ecovolunteer.app",
    password: "admin1234",
  },
} as const;

/** email -> password for accounts created via demo registration */
export const demoCredentials = new Map<string, string>([
  [DEMO_ACCOUNTS.volunteer.email, DEMO_ACCOUNTS.volunteer.password],
  [DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password],
]);

let currentUserId: string | null = null;

export const getDemoUserId = (): string | null => currentUserId;

export const setDemoUserId = (id: string | null): void => {
  currentUserId = id;
};
