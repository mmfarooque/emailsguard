import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Shield, ArrowLeft, Loader2, CheckCircle, Mail, Copy, ArrowRight, XCircle } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";

const ANALYSIS_EMAIL = "scan@emailsguard.com";

const checkSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

type CheckInput = z.infer<typeof checkSchema>;

interface CheckResult {
  registered: boolean;
  name?: string;
  email?: string;
}

export default function CheckStatus() {
  const { toast } = useToast();
  const [result, setResult] = useState<CheckResult | null>(null);

  const form = useForm<CheckInput>({
    resolver: zodResolver(checkSchema),
    defaultValues: { email: "" },
  });

  const mutation = useMutation({
    mutationFn: async (data: CheckInput) => {
      const res = await apiRequest("POST", "/api/auth/check", data);
      return (await res.json()) as CheckResult;
    },
    onSuccess: (data) => {
      setResult(data);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const copyEmail = () => {
    navigator.clipboard.writeText(ANALYSIS_EMAIL);
    toast({ title: "Copied", description: "Analysis email address copied to clipboard." });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-4 h-14">
          <Link href="/">
            <Button variant="ghost" size="icon" data-testid="button-back-home">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <Link href="/" className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            <span className="font-semibold">EmailsGuard</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <Card>
            <CardHeader className="text-center">
              <CardTitle className="text-2xl" data-testid="text-check-title">Check Registration</CardTitle>
              <CardDescription>Enter your email to confirm your account is active and ready to use.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => { setResult(null); mutation.mutate(data); })} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="you@example.com" data-testid="input-email" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={mutation.isPending} data-testid="button-check">
                    {mutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Checking...
                      </>
                    ) : (
                      "Check Status"
                    )}
                  </Button>
                </form>
              </Form>
              <p className="text-center text-sm text-muted-foreground mt-6">
                Don't have an account?{" "}
                <Link href="/register" className="text-primary hover:underline" data-testid="link-to-register">
                  Register
                </Link>
              </p>
            </CardContent>
          </Card>

          {result && result.registered && (
            <Card data-testid="card-registered">
              <CardContent className="p-6">
                <div className="flex items-start gap-3 mb-4">
                  <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-green-600 dark:text-green-400">Account Active</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Welcome, <strong>{result.name}</strong>. Your account ({result.email}) is registered and ready to use.
                    </p>
                  </div>
                </div>
                <div className="mt-4 p-4 rounded-md bg-muted">
                  <p className="text-sm font-medium mb-2 flex items-center gap-2">
                    <Mail className="w-4 h-4 text-primary" />
                    Forward suspicious emails to:
                  </p>
                  <div className="flex items-center gap-3">
                    <code className="flex-1 text-sm font-mono font-semibold" data-testid="text-analysis-email">
                      {ANALYSIS_EMAIL}
                    </code>
                    <Button variant="outline" size="icon" onClick={copyEmail} data-testid="button-copy-email">
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Remember to forward <strong>as an attachment</strong>, not inline.
                  </p>
                </div>
                <div className="mt-4">
                  <Link href="/instructions">
                    <Button variant="outline" className="w-full" data-testid="button-instructions-link">
                      View Forwarding Instructions
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          {result && !result.registered && (
            <Card data-testid="card-not-registered">
              <CardContent className="p-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-red-600 dark:text-red-400">Not Registered</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      This email address is not registered with EmailsGuard. You need to register before you can use the service.
                    </p>
                    <Link href="/register">
                      <Button className="mt-4" data-testid="button-register-now">
                        Register Now
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
