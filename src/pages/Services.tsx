import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getServices, getAppointments } from "@/lib/airtable";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Briefcase, TrendingUp, Clock, DollarSign } from "lucide-react";
import KPICard from "@/components/KPICard";
import { DateRange } from "react-day-picker";
import { parseAirtableDate, toArray, toNumber } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

export default function Services() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const { user } = useAuth();
  const airtableConfig = user?.role === "customer" ? user.airtable : undefined;
  const { data: servicesData = [], isLoading: servicesLoading } = useQuery({
    queryKey: ["services", airtableConfig?.baseId, airtableConfig?.servicesTable],
    queryFn: () => {
      if (!airtableConfig) {
        throw new Error("Airtable-Konfiguration fehlt");
      }
      return getServices(airtableConfig);
    },
    enabled: Boolean(airtableConfig),
    refetchInterval: 5 * 60 * 1000,
  });

  const { data: appointmentsData = [], isLoading: appointmentsLoading } = useQuery({
    queryKey: ["appointments-all", airtableConfig?.baseId, airtableConfig?.appointmentsTable],
    queryFn: () => {
      if (!airtableConfig) {
        throw new Error("Airtable-Konfiguration fehlt");
      }
      return getAppointments(airtableConfig);
    },
    enabled: Boolean(airtableConfig),
    refetchInterval: 5 * 60 * 1000,
  });

  if (!airtableConfig) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Airtable-Konfiguration fehlt</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          Bitte melden Sie sich mit einem Kundenkonto an oder konfigurieren Sie Airtable im Admin-Bereich.
        </CardContent>
      </Card>
    );
  }

  const services = servicesData;
  const allAppointments = appointmentsData;

  // Filter appointments by date range
  const rangeStart = dateRange?.from ? new Date(dateRange.from) : null;
  const rangeEnd = dateRange?.to ? new Date(dateRange.to) : null;

  if (rangeStart) rangeStart.setHours(0, 0, 0, 0);
  if (rangeEnd) rangeEnd.setHours(23, 59, 59, 999);

  const appointments = rangeStart && rangeEnd
    ? allAppointments.filter(apt => {
        const aptDate = parseAirtableDate(apt.fields.Date);
        if (!aptDate) return false;
        return aptDate >= rangeStart && aptDate <= rangeEnd;
      })
    : allAppointments.filter(apt => Boolean(parseAirtableDate(apt.fields.Date)));

  const getServiceStats = (service: (typeof services)[number]) => {
    const identifiers = new Set([service.id, service.fields.Name].filter(Boolean));
    const serviceAppointments = appointments.filter(apt =>
      toArray(apt.fields.Service).some(entry => identifiers.has(entry))
    );

    const price = toNumber(service.fields.Price);
    const estimatedRevenue = serviceAppointments.length * price;

    const avgDuration = serviceAppointments.length > 0
      ? Math.round(
          serviceAppointments.reduce((sum, apt) => sum + (apt.fields.duration_in_min || 0), 0) /
          serviceAppointments.length
        )
      : toNumber(service.fields.Duration);

    return {
      bookings: serviceAppointments.length,
      avgDuration,
      estimatedRevenue,
    };
  };

  const totalBookings = appointments.length;
  const totalRevenue = services.reduce((sum, service) => {
    const stats = getServiceStats(service);
    return sum + stats.estimatedRevenue;
  }, 0);

  const mostPopularService = services.length > 0
    ? services.reduce((prev, current) => {
        const prevStats = getServiceStats(prev);
        const currentStats = getServiceStats(current);
        return currentStats.bookings > prevStats.bookings ? current : prev;
      })
    : null;

  if (servicesLoading || appointmentsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          {[...Array(3)].map((_, i) => (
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
          <h1 className="text-3xl font-bold text-foreground">Services</h1>
          <p className="text-muted-foreground">
            Übersicht aller angebotenen Dienstleistungen
            {dateRange ? " im gewählten Zeitraum" : ""}
          </p>
        </div>
        <DateRangeFilter 
          dateRange={dateRange} 
          onDateRangeChange={setDateRange}
        />
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <KPICard
          title="Gesamt Buchungen"
          value={totalBookings}
          subtitle="Über alle Services"
          icon={Briefcase}
        />
        <KPICard
          title="Beliebtester Service"
          value={mostPopularService?.fields.Name || "-"}
          subtitle={
            mostPopularService
              ? `${getServiceStats(mostPopularService).bookings} Buchungen`
              : "0 Buchungen"
          }
          icon={TrendingUp}
        />
        <KPICard
          title="Geschätzter Umsatz"
          value={`€${totalRevenue.toLocaleString("de-DE")}`}
          subtitle="Basierend auf Preisliste"
          icon={DollarSign}
        />
      </div>

      {/* Services Table */}
      <Card>
        <CardHeader>
          <CardTitle>Service Details</CardTitle>
        </CardHeader>
        <CardContent>
          {services.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Keine Services gefunden.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Buchungen</TableHead>
                    <TableHead>Ø Dauer</TableHead>
                    <TableHead>Preis</TableHead>
                    <TableHead>Geschätzter Umsatz</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((service) => {
                    const stats = getServiceStats(service);
                    
                    return (
                      <TableRow key={service.id}>
                        <TableCell className="font-medium">
                          {service.fields.Name}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-muted-foreground" />
                            {stats.bookings}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            {stats.avgDuration} min
                          </div>
                        </TableCell>
                        <TableCell>
                          €{toNumber(service.fields.Price).toLocaleString("de-DE")}
                        </TableCell>
                        <TableCell className="font-semibold text-success">
                          €{stats.estimatedRevenue.toLocaleString("de-DE")}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
