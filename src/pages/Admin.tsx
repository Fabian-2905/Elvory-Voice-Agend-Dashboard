import { useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { AirtableConfig } from "@/types";

const emptyConfig: AirtableConfig = {
  apiKey: "",
  baseId: "",
  appointmentsTable: "",
  staffTable: "",
  servicesTable: "",
};

export default function Admin() {
  const { customers, createCustomer } = useAuth();
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    password: "",
    airtable: { ...emptyConfig },
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleChange = (field: string, value: string, group?: "airtable") => {
    if (group === "airtable") {
      setFormState((prev) => ({
        ...prev,
        airtable: {
          ...prev.airtable,
          [field]: value,
        },
      }));
    } else {
      setFormState((prev) => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  const resetForm = () => {
    setFormState({
      name: "",
      email: "",
      password: "",
      airtable: { ...emptyConfig },
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      createCustomer({
        name: formState.name.trim(),
        email: formState.email.trim(),
        password: formState.password,
        airtable: formState.airtable,
      });
      setSuccessMessage("Kunde wurde erfolgreich angelegt.");
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde konnte nicht angelegt werden.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Admin-Übersicht</h1>
        <p className="text-muted-foreground">
          Verwalten Sie Kunden, Zugangsdaten und Airtable-Konfigurationen.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Neuen Kunden erstellen</CardTitle>
          <CardDescription>
            Hinterlegen Sie die Zugangsdaten sowie die spezifischen Airtable-Tabellen pro Kunde.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="customer-name">Kundenname</Label>
              <Input
                id="customer-name"
                value={formState.name}
                onChange={(event) => handleChange("name", event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="customer-email">E-Mail</Label>
              <Input
                id="customer-email"
                type="email"
                value={formState.email}
                onChange={(event) => handleChange("email", event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="customer-password">Passwort</Label>
              <Input
                id="customer-password"
                type="text"
                value={formState.password}
                onChange={(event) => handleChange("password", event.target.value)}
                required
              />
            </div>
            <div />

            <div className="space-y-2">
              <Label htmlFor="airtable-api-key">Airtable API Key</Label>
              <Input
                id="airtable-api-key"
                value={formState.airtable.apiKey}
                onChange={(event) => handleChange("apiKey", event.target.value, "airtable")}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="airtable-base-id">Base ID</Label>
              <Input
                id="airtable-base-id"
                value={formState.airtable.baseId}
                onChange={(event) => handleChange("baseId", event.target.value, "airtable")}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="appointments-table">Termine Tabelle</Label>
              <Input
                id="appointments-table"
                value={formState.airtable.appointmentsTable}
                onChange={(event) => handleChange("appointmentsTable", event.target.value, "airtable")}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="staff-table">Mitarbeiter Tabelle</Label>
              <Input
                id="staff-table"
                value={formState.airtable.staffTable}
                onChange={(event) => handleChange("staffTable", event.target.value, "airtable")}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="services-table">Services Tabelle</Label>
              <Input
                id="services-table"
                value={formState.airtable.servicesTable}
                onChange={(event) => handleChange("servicesTable", event.target.value, "airtable")}
                required
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {successMessage && (
                <Alert>
                  <AlertDescription>{successMessage}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Speichern..." : "Kunde erstellen"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bestehende Kunden</CardTitle>
          <CardDescription>
            Übersicht aller Kundenkonten inklusive Airtable-Konfiguration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {customers.length === 0 ? (
            <p className="text-muted-foreground text-sm">Noch keine Kunden angelegt.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kunde</TableHead>
                    <TableHead>E-Mail</TableHead>
                    <TableHead>Erstellt</TableHead>
                    <TableHead>Airtable Base</TableHead>
                    <TableHead>Tabellen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-semibold">{customer.name}</TableCell>
                      <TableCell>{customer.email}</TableCell>
                      <TableCell>
                        {new Date(customer.createdAt).toLocaleDateString("de-DE", {
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{customer.airtable.baseId}</TableCell>
                      <TableCell>
                        <div className="space-y-1 text-xs font-mono">
                          <div>
                            <Badge variant="outline" className="mr-2">Termine</Badge>
                            {customer.airtable.appointmentsTable}
                          </div>
                          <div>
                            <Badge variant="outline" className="mr-2">Mitarbeiter</Badge>
                            {customer.airtable.staffTable}
                          </div>
                          <div>
                            <Badge variant="outline" className="mr-2">Services</Badge>
                            {customer.airtable.servicesTable}
                          </div>
                        </div>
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
