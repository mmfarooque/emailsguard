import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, getQueryFn } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Shield, Mail, LogOut, Copy, CheckCircle, Loader2, ArrowRight } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@shared/schema";

const ANALYSIS_EMAIL = "scan@emailsguard.com";

export default function Dashboard() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/me"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      navigate("/");
    },
  });

  const copyEmail = () => {
    navigator.clipboard.writeText(ANALYSIS_EMAIL);
    toast({ title: "Copied", description: "Analysis email address copied to clipboard." });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="border-b">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 h-14">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              <span className="font-semibold">EmailsGuard</span>
            </div>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center">
          <div className="space-y-4 w-full max-w-2xl px-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    navigate("/login");
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 h-14">
          <Link href="/" className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            <span className="font-semibold">EmailsGuard</span>
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground hidden sm:inline">{user.email}</span>
            <Button
              variant="ghost"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Log Out
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 py-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <h1 className="text-2xl font-bold mb-1" data-testid="text-dashboard-title">
              Welcome, {user.name}
            </h1>
            <p className="text-muted-foreground">Your EmailsGuard account is active and ready to use.</p>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5 text-primary" />
                  Forward Emails for Analysis
                </CardTitle>
                <CardDescription>
                  Forward any suspicious email <strong>as an attachment</strong> to the address below.
                  You will receive a threat analysis report at <strong>{user.email}</strong>.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 p-4 rounded-md bg-muted">
                  <code className="flex-1 text-sm font-mono font-semibold" data-testid="text-analysis-email">
                    {ANALYSIS_EMAIL}
                  </code>
                  <Button variant="outline" size="icon" onClick={copyEmail} data-testid="button-copy-email">
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  Important: You must forward the email <strong>as an attachment</strong>, not inline.
                  See our <Link href="/instructions" className="text-primary hover:underline">instructions</Link> for step-by-step guides for Outlook and Gmail.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>How to Use</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-4">
                  {[
                    "Open your email client (Outlook or Gmail).",
                    "Select the suspicious email you want to analyse.",
                    "Forward it as an attachment to " + ANALYSIS_EMAIL + ".",
                    "Wait for the threat analysis report to arrive in your inbox.",
                  ].map((step, i) => (
                    <li key={i} className="flex gap-3">
                      <div className="flex-shrink-0 w-7 h-7 rounded-md bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
                        {i + 1}
                      </div>
                      <p className="text-sm text-muted-foreground pt-0.5">{step}</p>
                    </li>
                  ))}
                </ol>
                <div className="mt-6">
                  <Link href="/instructions">
                    <Button variant="outline" data-testid="button-instructions-link">
                      Detailed Forwarding Instructions
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <p className="text-xs text-muted-foreground" data-testid="text-dashboard-disclaimer">
                  <strong>Disclaimer:</strong> EmailsGuard provides automated email threat analysis as a supplementary security tool only.
                  It is not a substitute for professional cybersecurity advice.
                  While we strive for accuracy, no automated system can guarantee 100% threat detection.
                  EmailsGuard accepts no liability for any damages arising from reliance on our analysis results.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
