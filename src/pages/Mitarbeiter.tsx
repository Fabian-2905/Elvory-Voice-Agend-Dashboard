import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getStaff, getAppointments } from "@/lib/airtable";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Calendar, Clock, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DateRange } from "react-day-picker";
import { parseAirtableDate, toArray } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

export default function Mitarbeiter() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const { user } = useAuth();
  const airtableConfig = user?.role === "customer" ? user.airtable : undefined;
  const { data: staffData = [], isLoading: staffLoading } = useQuery({
    queryKey: ["staff", airtableConfig?.baseId, airtableConfig?.staffTable],
    queryFn: () => {
      if (!airtableConfig) {
        throw new Error("Airtable-Konfiguration fehlt");
      }
      return getStaff(airtableConfig);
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
          Bitte hinterlegen Sie Airtable-Zugangsdaten über den Admin-Bereich.
        </CardContent>
      </Card>
    );
  }

  const staff = staffData;
  const allAppointments = appointmentsData;

  // Determine date range - use selected range or default to this week
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  const effectiveStartDate = dateRange?.from ? new Date(dateRange.from) : startOfWeek;
  const effectiveEndDate = dateRange?.to ? new Date(dateRange.to) : endOfWeek;
  
  effectiveStartDate.setHours(0, 0, 0, 0);
  effectiveEndDate.setHours(23, 59, 59, 999);

  // Filter appointments by date range
  const appointments = allAppointments.filter(apt => {
    const aptDate = parseAirtableDate(apt.fields.Date);
    if (!aptDate) return false;
    return aptDate >= effectiveStartDate && aptDate <= effectiveEndDate;
  });

  const getStaffStats = (staffName: string) => {
    const staffAppointments = appointments.filter(apt =>
      toArray(apt.fields.Staff).includes(staffName)
    );

    // Already filtered by date range above
    const weekAppointments = staffAppointments;

    const confirmedAppointments = weekAppointments.filter(apt =>
      apt.fields.Status?.toLowerCase() === "confirmed"
    );

    const avgDuration = weekAppointments.length > 0
      ? Math.round(
          weekAppointments.reduce((sum, apt) => sum + (apt.fields.duration_in_min || 0), 0) /
          weekAppointments.length
        )
      : 0;

    const confirmationRate = weekAppointments.length > 0
      ? Math.round((confirmedAppointments.length / weekAppointments.length) * 100)
      : 0;

    return {
      totalWeek: weekAppointments.length,
      confirmed: confirmedAppointments.length,
      avgDuration,
      confirmationRate,
    };
  };

  if (staffLoading || appointmentsLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Mitarbeiter</h1>
          <p className="text-muted-foreground">
            Übersicht aller aktiven Mitarbeiter und deren KPIs
            {dateRange ? " im gewählten Zeitraum" : " (diese Woche)"}
          </p>
        </div>
        <DateRangeFilter 
          dateRange={dateRange} 
          onDateRangeChange={setDateRange}
        />
      </div>

      {staff.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-8 text-muted-foreground">
              Keine aktiven Mitarbeiter gefunden.
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {staff.map((member) => {
            const stats = getStaffStats(member.fields.Name);
            
            return (
              <Card key={member.id} className="overflow-hidden">
                <CardHeader className="bg-gradient-to-br from-primary/10 to-accent/10 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                      <Users className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{member.fields.Name}</CardTitle>
                      <Badge variant="outline" className="mt-1">
                        Aktiv
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>Im Zeitraum</span>
                      </div>
                      <span className="text-lg font-semibold text-foreground">
                        {stats.totalWeek}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircle className="h-4 w-4" />
                        <span>Bestätigt</span>
                      </div>
                      <span className="text-lg font-semibold text-success">
                        {stats.confirmationRate}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        <span>Ø Dauer</span>
                      </div>
                      <span className="text-lg font-semibold text-foreground">
                        {stats.avgDuration} min
                      </span>
                    </div>

                    {member.fields.Skills && member.fields.Skills.length > 0 && (
                      <div className="pt-2 border-t border-border">
                        <p className="text-xs text-muted-foreground mb-2">Fähigkeiten</p>
                        <div className="flex flex-wrap gap-1">
                          {member.fields.Skills.map((skill, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
