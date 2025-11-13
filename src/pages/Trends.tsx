import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAppointments } from "@/lib/airtable";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import KPICard from "@/components/KPICard";
import { Calendar, TrendingUp, Clock, AlertCircle } from "lucide-react";
import { DateRange } from "react-day-picker";
import { parseAirtableDate, toArray } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

export default function Trends() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const { user } = useAuth();
  const airtableConfig = user?.role === "customer" ? user.airtable : undefined;
  const { data: appointmentsData = [], isLoading } = useQuery({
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
          KPIs werden angezeigt, sobald eine gültige Airtable-Anbindung hinterlegt ist.
        </CardContent>
      </Card>
    );
  }

  const allAppointments = appointmentsData;

  // Calculate KPIs - use date range or default to this week
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  const effectiveStartDate = dateRange?.from ? new Date(dateRange.from) : startOfWeek;
  const effectiveEndDate = dateRange?.to ? new Date(dateRange.to) : endOfWeek;
  
  effectiveStartDate.setHours(0, 0, 0, 0);
  effectiveEndDate.setHours(23, 59, 59, 999);

  const weekAppointments = allAppointments.filter(apt => {
    const aptDate = parseAirtableDate(apt.fields.Date);
    if (!aptDate) return false;
    return aptDate >= effectiveStartDate && aptDate <= effectiveEndDate;
  });

  const canceledCount = weekAppointments.filter(apt =>
    apt.fields.Status?.toLowerCase() === "canceled" || apt.fields.Status?.toLowerCase() === "cancelled"
  ).length;

  const cancellationRate = weekAppointments.length > 0
    ? Math.round((canceledCount / weekAppointments.length) * 100)
    : 0;

  const avgDuration = weekAppointments.length > 0
    ? Math.round(
        weekAppointments.reduce((sum, apt) => sum + (apt.fields.duration_in_min || 0), 0) /
        weekAppointments.length
      )
    : 0;

  // Most popular service
  const serviceCounts = weekAppointments.reduce((acc, apt) => {
    toArray(apt.fields.Service).forEach(service => {
      acc[service] = (acc[service] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  const mostPopularService = Object.entries(serviceCounts).reduce(
    (prev, current) => (current[1] > prev[1] ? current : prev),
    ["Keine Daten", 0]
  )[0];

  // Prepare data for daily chart in selected range
  const getDaysInRange = () => {
    const days = [];
    const start = new Date(effectiveStartDate);
    const end = new Date(effectiveEndDate);
    const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const displayDays = Math.min(daysDiff + 1, 30); // Cap at 30 days for readability
    
    for (let i = 0; i < displayDays; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      
      const dayAppointments = allAppointments.filter(apt => {
        const aptDate = parseAirtableDate(apt.fields.Date);
        if (!aptDate) return false;
        return aptDate >= dayStart && aptDate <= dayEnd;
      });

      days.push({
        date: date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }),
        termine: dayAppointments.length,
        confirmed: dayAppointments.filter(apt => apt.fields.Status?.toLowerCase() === "confirmed").length,
        canceled: dayAppointments.filter(apt => 
          apt.fields.Status?.toLowerCase() === "canceled" || apt.fields.Status?.toLowerCase() === "cancelled"
        ).length,
      });
    }
    return days;
  };
  
  const dailyData = getDaysInRange();

  // Prepare service distribution data
  const serviceDistribution = Object.entries(serviceCounts).map(([name, count]) => ({
    name: name.length > 20 ? name.substring(0, 20) + "..." : name,
    buchungen: count,
  })).sort((a, b) => b.buchungen - a.buchungen).slice(0, 5);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-4">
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
      <div>
        <h1 className="text-3xl font-bold text-foreground">KPIs & Trends</h1>
        <p className="text-muted-foreground">Wichtige Kennzahlen und Entwicklungen</p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Termine diese Woche"
          value={weekAppointments.length}
          subtitle="Gesamt"
          icon={Calendar}
        />
        <KPICard
          title="Abbruchrate"
          value={`${cancellationRate}%`}
          subtitle={`${canceledCount} von ${weekAppointments.length} storniert`}
          icon={AlertCircle}
          trend={cancellationRate > 20 ? "down" : cancellationRate < 10 ? "up" : "neutral"}
        />
        <KPICard
          title="Ø Termindauer"
          value={`${avgDuration} min`}
          subtitle="Durchschnitt diese Woche"
          icon={Clock}
        />
        <KPICard
          title="Top Service"
          value={mostPopularService}
          subtitle="Am häufigsten gebucht"
          icon={TrendingUp}
        />
      </div>

      {/* Trends Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Tägliche Termine</CardTitle>
        </CardHeader>
        <CardContent>
          {dailyData.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Keine Daten verfügbar.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis 
                  dataKey="date" 
                  className="text-xs" 
                  stroke="hsl(var(--muted-foreground))"
                />
                <YAxis 
                  className="text-xs" 
                  stroke="hsl(var(--muted-foreground))"
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Line 
                  type="monotone" 
                  dataKey="termine" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={2}
                  name="Gesamt"
                />
                <Line 
                  type="monotone" 
                  dataKey="confirmed" 
                  stroke="hsl(var(--success))" 
                  strokeWidth={2}
                  name="Bestätigt"
                />
                <Line 
                  type="monotone" 
                  dataKey="canceled" 
                  stroke="hsl(var(--destructive))" 
                  strokeWidth={2}
                  name="Storniert"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Service Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Top 5 Services (diese Woche)</CardTitle>
        </CardHeader>
        <CardContent>
          {serviceDistribution.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Keine Service-Daten verfügbar.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={serviceDistribution}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis 
                  dataKey="name" 
                  className="text-xs" 
                  stroke="hsl(var(--muted-foreground))"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis 
                  className="text-xs" 
                  stroke="hsl(var(--muted-foreground))"
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Bar 
                  dataKey="buchungen" 
                  fill="hsl(var(--primary))"
                  radius={[8, 8, 0, 0]}
                  name="Buchungen"
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
