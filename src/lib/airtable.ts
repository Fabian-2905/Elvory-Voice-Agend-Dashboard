import type {
  AirtableConfig,
  AirtableRecord,
  AppointmentFields,
  ServiceFields,
  StaffMemberFields,
} from "@/types";

interface AirtableResponse<TFields> {
  records: AirtableRecord<TFields>[];
  offset?: string;
}

const buildHeaders = (config: AirtableConfig): HeadersInit => ({
  Authorization: `Bearer ${config.apiKey}`,
});

const buildBaseUrl = (config: AirtableConfig) => `https://api.airtable.com/v0/${config.baseId}`;

async function fetchAllRecords<TFields>(tableId: string, config: AirtableConfig) {
  const records: AirtableRecord<TFields>[] = [];
  let offset: string | undefined;

  do {
    const params = new URLSearchParams({ pageSize: "100" });
    if (offset) {
      params.set("offset", offset);
    }

    const response = await fetch(`${buildBaseUrl(config)}/${tableId}?${params.toString()}`, {
      headers: buildHeaders(config),
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(
        `Failed to fetch Airtable records for table ${tableId}: ${response.status} ${message}`,
      );
    }

    const data: AirtableResponse<TFields> = await response.json();
    records.push(...data.records);
    offset = data.offset;
  } while (offset);

  return records;
}

export const getAppointments = (config: AirtableConfig) =>
  fetchAllRecords<AppointmentFields>(config.appointmentsTable, config);
export const getStaff = (config: AirtableConfig) =>
  fetchAllRecords<StaffMemberFields>(config.staffTable, config);
export const getServices = (config: AirtableConfig) =>
  fetchAllRecords<ServiceFields>(config.servicesTable, config);
