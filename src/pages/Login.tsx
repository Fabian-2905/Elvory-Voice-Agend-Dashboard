import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      if (user.role === "admin") {
        navigate("/admin", { replace: true });
      } else if (user.mustChangePassword) {
        navigate("/password-change", { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    }
  }, [user, navigate]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login fehlgeschlagen");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-card flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Elvory Dashboard Login</h1>
          <p className="text-muted-foreground">
            Melden Sie sich mit Ihrem Kundenzugang oder mit Admin-Daten an, um Kunden zu verwalten.
          </p>
        </div>

        <Card className="shadow-lg border border-border/60">
          <CardHeader>
            <CardTitle>Anmeldung</CardTitle>
            <CardDescription>Bitte geben Sie Ihre Zugangsdaten ein.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="email">E-Mail</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="kunde@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Passwort</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Anmeldung..." : "Einloggen"}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                <Link to="/forgot-password" className="text-primary underline underline-offset-4">
                  Passwort vergessen?
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>

        <Card className="shadow-lg border border-border/60">
          <CardHeader>
            <CardTitle>Hinweis</CardTitle>
            <CardDescription>
              Administratoren können neue Kunden mit individuellen Airtable-Zugangsdaten anlegen.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Standard Admin:{" "}
              <span className="font-semibold">
                {import.meta.env.VITE_ADMIN_EMAIL || "admin@elvory.local"}
              </span>
            </p>
            <p>
              Demo Kunde:{" "}
              <span className="font-semibold">
                {import.meta.env.VITE_DEMO_CUSTOMER_EMAIL || "demo@elvory.local"}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
