import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/context/AuthContext";

export default function ForgotPassword() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [debugLink, setDebugLink] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setDebugLink(null);

    try {
      setIsSubmitting(true);
      const { resetLink, emailSent } = await requestPasswordReset(email);
      setSuccessMessage(
        emailSent
          ? "Wenn ein Konto mit dieser E-Mail existiert, wurde ein Link zum Zurücksetzen gesendet."
          : "E-Mail-Versand nicht möglich. Verwenden Sie den folgenden Link manuell (nur zu Testzwecken).",
      );
      setDebugLink(emailSent ? null : resetLink);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fehler beim Anfordern des Reset-Links.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Passwort vergessen?</h1>
          <p className="text-muted-foreground">
            Wir senden Ihnen einen Link zum Zurücksetzen an Ihre registrierte E-Mail-Adresse.
          </p>
        </div>

        <Card className="shadow-lg border border-border/60">
          <CardHeader>
            <CardTitle>Reset-Link anfordern</CardTitle>
            <CardDescription>Geben Sie Ihre Login-E-Mail ein.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="forgot-email">E-Mail</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  placeholder="kunde@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>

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

              {debugLink && (
                <Alert>
                  <AlertDescription className="space-y-1 text-xs">
                    <p>
                      <strong>Hinweis:</strong> Im Demo-Modus wird der Link hier angezeigt:
                    </p>
                    <p className="break-all">{debugLink}</p>
                  </AlertDescription>
                </Alert>
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Sende Link..." : "Link anfordern"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="text-primary underline underline-offset-4">
            Zurück zum Login
          </Link>
        </p>
      </div>
    </div>
  );
}
