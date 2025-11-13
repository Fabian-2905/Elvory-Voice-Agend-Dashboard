export interface AirtableRecord<TFields> {
  id: string;
  createdTime: string;
  fields: TFields;
}

export interface AppointmentFields {
  Name: string;
  Phone?: string;
  Service?: string | string[];
  Date?: string;
  duration_in_min?: number;
  Status?: string;
  Source?: string;
  Staff?: string | string[];
}

export interface StaffMemberFields {
  Name: string;
  Active?: boolean;
  CalendarId?: string;
  Skills?: string[];
  Appointments?: string | string[];
}

export interface ServiceFields {
  Name: string;
  Duration?: number;
  Price?: number;
}

export interface AirtableConfig {
  apiKey: string;
  baseId: string;
  appointmentsTable: string;
  staffTable: string;
  servicesTable: string;
}

export interface CustomerAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  airtable: AirtableConfig;
  createdAt: string;
  mustChangePassword: boolean;
}

export type UserRole = "admin" | "customer";

export interface AuthUser {
  role: UserRole;
  email: string;
  name: string;
  customerId?: string;
  airtable?: AirtableConfig;
  mustChangePassword?: boolean;
}
