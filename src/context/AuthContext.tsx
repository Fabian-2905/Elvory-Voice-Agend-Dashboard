import { createContext, useContext, useMemo, useState, useCallback } from "react";
import type { AirtableConfig, AuthUser, CustomerAccount } from "@/types";

interface CreateCustomerInput {
  name: string;
  email: string;
  password: string;
  airtable: AirtableConfig;
}

interface AuthContextValue {
  user: AuthUser | null;
  customers: CustomerAccount[];
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  createCustomer: (input: CreateCustomerInput) => CustomerAccount;
  completePasswordChange: (newPassword: string) => Promise<void>;
  requestPasswordReset: (
    email: string,
  ) => Promise<{
    resetLink: string;
    emailSent: boolean;
  }>;
  validateResetToken: (token: string) => Promise<{ email: string } | null>;
  resetPasswordWithToken: (token: string, newPassword: string) => Promise<void>;
}

const CUSTOMERS_STORAGE_KEY = "elvory_customers";
const USER_STORAGE_KEY = "elvory_current_user";
const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || "admin@elvory.local";
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || "changeme";
const PASSWORD_RESETS_ENDPOINT = import.meta.env.VITE_PASSWORD_RESETS_ENDPOINT;

const buildSeedCustomers = () => {
  const apiKey = import.meta.env.AIRTABLE_API_KEY;
  const baseId = import.meta.env.AIRTABLE_BASE_ID;
  const appointmentsTable = import.meta.env.AIRTABLE_APPOINTMENTS_TABLE;
  const staffTable = import.meta.env.AIRTABLE_STAFF_TABLE;
  const servicesTable = import.meta.env.AIRTABLE_SERVICES_TABLE;

  if (!apiKey || !baseId || !appointmentsTable || !staffTable || !servicesTable) {
    return [] as CustomerAccount[];
  }

  const demoEmail = import.meta.env.VITE_DEMO_CUSTOMER_EMAIL || "demo@elvory.local";
  const demoPassword = import.meta.env.VITE_DEMO_CUSTOMER_PASSWORD || "demo123";

  const sharedConfig: AirtableConfig = {
    apiKey,
    baseId,
    appointmentsTable,
    staffTable,
    servicesTable,
  };

  const demoCustomer: CustomerAccount = {
    id: "default-customer",
    name: "Demo Kunde",
    email: demoEmail,
    password: demoPassword,
    createdAt: new Date().toISOString(),
    mustChangePassword: true,
    airtable: sharedConfig,
  };

  const realTestCustomer: CustomerAccount = {
    id: "elvory-digital-test",
    name: "Elvory Digital QA",
    email: "elvory.digital@gmail.com",
    password: "test1234",
    createdAt: new Date().toISOString(),
    mustChangePassword: false,
    airtable: sharedConfig,
  };

  return [demoCustomer, realTestCustomer];
};

const readStorage = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const persist = <T,>(key: string, value: T) => {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
};

const generateId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const ensureCustomerShape = (customer: CustomerAccount): CustomerAccount => ({
  ...customer,
  mustChangePassword:
    typeof customer.mustChangePassword === "boolean" ? customer.mustChangePassword : false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [customers, setCustomers] = useState<CustomerAccount[]>(() => {
    const stored = readStorage<CustomerAccount[]>(CUSTOMERS_STORAGE_KEY, []);
    if (stored.length === 0) {
      const seeds = buildSeedCustomers().map(ensureCustomerShape);
      if (seeds.length > 0) {
        persist(CUSTOMERS_STORAGE_KEY, seeds);
        return seeds;
      }
    }
    return stored.map(ensureCustomerShape);
  });

  const [user, setUser] = useState<AuthUser | null>(() =>
    readStorage<AuthUser | null>(USER_STORAGE_KEY, null),
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();

      if (normalizedEmail === ADMIN_EMAIL.toLowerCase() && password === ADMIN_PASSWORD) {
        const adminUser: AuthUser = {
          role: "admin",
          email: ADMIN_EMAIL,
          name: "Administrator",
        };
        setUser(adminUser);
        persist(USER_STORAGE_KEY, adminUser);
        return;
      }

      const customer = customers.find(
        (c) => c.email.toLowerCase() === normalizedEmail && c.password === password,
      );

      if (!customer) {
        throw new Error("Ungültige E-Mail oder Passwort");
      }

      const customerUser: AuthUser = {
        role: "customer",
        email: customer.email,
        name: customer.name,
        customerId: customer.id,
        airtable: customer.airtable,
        mustChangePassword: customer.mustChangePassword,
      };
      setUser(customerUser);
      persist(USER_STORAGE_KEY, customerUser);
    },
    [customers],
  );

  const logout = useCallback(() => {
    setUser(null);
    persist(USER_STORAGE_KEY, null);
  }, []);

  const createCustomer = useCallback(
    (input: CreateCustomerInput) => {
      const emailExists = customers.some(
        (customer) => customer.email.toLowerCase() === input.email.trim().toLowerCase(),
      );

      if (emailExists || input.email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        throw new Error("Diese E-Mail-Adresse ist bereits vergeben.");
      }

      const newCustomer: CustomerAccount = {
        id: generateId(),
        name: input.name,
        email: input.email.trim().toLowerCase(),
        password: input.password,
        airtable: input.airtable,
        createdAt: new Date().toISOString(),
        mustChangePassword: true,
      };

      const updatedCustomers = [...customers, newCustomer];
      setCustomers(updatedCustomers);
      persist(CUSTOMERS_STORAGE_KEY, updatedCustomers);
      return newCustomer;
    },
    [customers],
  );

  const requestPasswordReset = useCallback(
    async (email: string) => {
      if (!PASSWORD_RESETS_ENDPOINT) {
        throw new Error("Passwort-Reset-Endpunkt ist nicht konfiguriert.");
      }

      const normalizedEmail = email.trim().toLowerCase();
      const customer = customers.find((c) => c.email.toLowerCase() === normalizedEmail);

      if (!customer) {
        throw new Error("Kein Konto mit dieser E-Mail gefunden.");
      }

      const resetUrl =
        typeof window !== "undefined"
          ? `${window.location.origin.replace(/\/$/, "")}/reset-password`
          : undefined;

      const response = await fetch(PASSWORD_RESETS_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: customer.email,
          customerName: customer.name,
          resetUrl,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Passwort-Reset konnte nicht angefordert werden.");
      }

      return (await response.json()) as { resetLink: string; emailSent: boolean };
    },
    [customers],
  );

  const validateResetToken = useCallback(
    async (token: string) => {
      if (!token || !PASSWORD_RESETS_ENDPOINT) {
        return null;
      }

      try {
        const response = await fetch(`${PASSWORD_RESETS_ENDPOINT}/${token}`);
        if (!response.ok) {
          return null;
        }
        return (await response.json()) as { email: string };
      } catch {
        return null;
      }
    },
    [],
  );

  const completePasswordChange = useCallback(
    async (newPassword: string) => {
      if (!user || user.role !== "customer" || !user.customerId) {
        throw new Error("Kein Kunde angemeldet.");
      }

      const updatedCustomers = customers.map((customer) =>
        customer.id === user.customerId
          ? { ...customer, password: newPassword, mustChangePassword: false }
          : customer,
      );

      setCustomers(updatedCustomers);
      persist(CUSTOMERS_STORAGE_KEY, updatedCustomers);

      const updatedUser: AuthUser = {
        ...user,
        mustChangePassword: false,
      };
      setUser(updatedUser);
      persist(USER_STORAGE_KEY, updatedUser);
    },
    [customers, user],
  );

  const resetPasswordWithToken = useCallback(
    async (token: string, newPassword: string) => {
      if (!token || !PASSWORD_RESETS_ENDPOINT) {
        throw new Error("Passwort-Reset-Endpunkt ist nicht konfiguriert.");
      }

      const response = await fetch(`${PASSWORD_RESETS_ENDPOINT}/${token}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ newPassword }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Der Reset-Link ist ungültig oder abgelaufen.");
      }

      const { email } = (await response.json()) as { email: string };

      const updatedCustomers = customers.map((customer) =>
        customer.email.toLowerCase() === email.toLowerCase()
          ? { ...customer, password: newPassword, mustChangePassword: false }
          : customer,
      );

      setCustomers(updatedCustomers);
      persist(CUSTOMERS_STORAGE_KEY, updatedCustomers);

      if (user && user.email.toLowerCase() === email.toLowerCase()) {
        const updatedUser: AuthUser = { ...user, mustChangePassword: false };
        setUser(updatedUser);
        persist(USER_STORAGE_KEY, updatedUser);
      }
    },
    [customers, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      customers,
      login,
      logout,
      createCustomer,
      completePasswordChange,
      requestPasswordReset,
      validateResetToken,
      resetPasswordWithToken,
    }),
    [
      user,
      customers,
      login,
      logout,
      createCustomer,
      completePasswordChange,
      requestPasswordReset,
      validateResetToken,
      resetPasswordWithToken,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
