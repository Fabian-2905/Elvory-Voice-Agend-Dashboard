import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAppointments } from "@/lib/airtable";
import KPICard from "@/components/KPICard";
import StatusBadge from "@/components/StatusBadge";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { Calendar, Users, Clock, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DateRange } from "react-day-picker";
import { parseAirtableDate, toArray } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

export default function Dashboard() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: today,
    to: tomorrow,
  });

  const { user } = useAuth();
  const airtableConfig = user?.role === "customer" ? user.airtable : undefined;

  const { data: appointmentRecords = [], isLoading } = useQuery({
    queryKey: ["appointments-all", airtableConfig?.baseId, airtableConfig?.appointmentsTable],
    queryFn: () => {
      if (!airtableConfig) {
        throw new Error("Airtable-Konfiguration fehlt");
      }
      return getAppointments(airtableConfig);
    },
    enabled: Boolean(airtableConfig),
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });
  const allAppointments = appointmentRecords;

  if (!airtableConfig) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Airtable-Konfiguration fehlt</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          Bitte melden Sie sich mit einem Kundenkonto an oder wenden Sie sich an den Administrator,
          um eine Airtable-Verbindung zu hinterlegen.
        </CardContent>
      </Card>
    );
  }
  
  const hasCustomRange = dateRange?.from && dateRange?.to;
  const rangeStart = hasCustomRange ? new Date(dateRange!.from!) : null;
  const rangeEnd = hasCustomRange ? new Date(dateRange!.to!) : null;

  if (rangeStart) rangeStart.setHours(0, 0, 0, 0);
  if (rangeEnd) rangeEnd.setHours(23, 59, 59, 999);

  // Filter appointments by date range
  const appointments = allAppointments.filter(apt => {
    const aptDate = parseAirtableDate(apt.fields.Date);
    if (!aptDate) return false;

    if (rangeStart && rangeEnd) {
      return aptDate >= rangeStart && aptDate <= rangeEnd;
    }

    return true;
  });

  const confirmedCount = appointments.filter(apt => 
    apt.fields.Status?.toLowerCase() === "confirmed"
  ).length;

  const avgDuration = appointments.length > 0
    ? Math.round(
        appointments.reduce((sum, apt) => sum + (apt.fields.duration_in_min || 0), 0) / 
        appointments.length
      )
    : 0;

  const uniqueStaff = new Set(
    appointments.flatMap(apt => toArray(apt.fields.Staff))
  ).size;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">Übersicht Ihrer Termine</p>
        </div>
        <DateRangeFilter 
          dateRange={dateRange} 
          onDateRangeChange={setDateRange}
        />
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Termine"
          value={appointments.length}
          subtitle="Im gewählten Zeitraum"
          icon={Calendar}
        />
        <KPICard
          title="Bestätigte Termine"
          value={confirmedCount}
          subtitle={`${Math.round((confirmedCount / (appointments.length || 1)) * 100)}% Bestätigungsrate`}
          icon={TrendingUp}
        />
        <KPICard
          title="Aktive Mitarbeiter"
          value={uniqueStaff}
          subtitle="Mit Terminen heute/morgen"
          icon={Users}
        />
        <KPICard
          title="Ø Dauer"
          value={`${avgDuration} min`}
          subtitle="Durchschnittliche Termindauer"
          icon={Clock}
        />
      </div>

      {/* Appointments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Termine im gewählten Zeitraum</CardTitle>
        </CardHeader>
        <CardContent>
          {appointments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Keine Termine im gewählten Zeitraum gefunden.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Datum</TableHead>
                    <TableHead>Dauer</TableHead>
                    <TableHead>Mitarbeiter</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appointments.map((appointment) => (
                    <TableRow key={appointment.id}>
                      <TableCell className="font-medium">
                        {appointment.fields.Name}
                      </TableCell>
                      <TableCell>
                        {Array.isArray(appointment.fields.Service) 
                          ? appointment.fields.Service.join(", ") 
                          : appointment.fields.Service || "-"}
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const parsedDate = parseAirtableDate(appointment.fields.Date);
                          return parsedDate
                            ? parsedDate.toLocaleDateString("de-DE", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "-";
                        })()}
                      </TableCell>
                      <TableCell>
                        {appointment.fields.duration_in_min
                          ? `${appointment.fields.duration_in_min} min`
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {Array.isArray(appointment.fields.Staff) 
                          ? appointment.fields.Staff.join(", ") 
                          : appointment.fields.Staff || "-"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={appointment.fields.Status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
