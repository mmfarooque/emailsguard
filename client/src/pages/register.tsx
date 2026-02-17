import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@shared/schema";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Shield, ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { Link, useLocation } from "wouter";
import { z } from "zod";
import { useState } from "react";

const registerWithCaptchaSchema = registerSchema.extend({
  captchaAnswer: z.string().min(1, "Please answer the security question"),
});

type RegisterWithCaptcha = z.infer<typeof registerWithCaptchaSchema>;

export default function Register() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [captchaKey, setCaptchaKey] = useState(0);

  const captchaQuery = useQuery<{ id: string; question: string }>({
    queryKey: ["/api/captcha", "register", captchaKey],
    queryFn: async () => {
      const res = await fetch("/api/captcha");
      if (!res.ok) throw new Error("Failed to load captcha");
      return res.json();
    },
    staleTime: 0,
  });

  const form = useForm<RegisterWithCaptcha>({
    resolver: zodResolver(registerWithCaptchaSchema),
    defaultValues: {
      email: "",
      name: "",
      password: "",
      captchaAnswer: "",
    },
  });

  const refreshCaptcha = () => {
    setCaptchaKey((k) => k + 1);
    form.setValue("captchaAnswer", "");
  };

  const mutation = useMutation({
    mutationFn: async (data: RegisterWithCaptcha) => {
      const res = await apiRequest("POST", "/api/auth/register", {
        name: data.name,
        email: data.email,
        password: data.password,
        captchaId: captchaQuery.data?.id,
        captchaAnswer: Number(data.captchaAnswer),
      });
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Registration successful",
        description: "Your account is active. You can now forward emails for analysis.",
      });
      navigate("/check");
    },
    onError: (error: Error) => {
      refreshCaptcha();
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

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
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl" data-testid="text-register-title">Create Account</CardTitle>
            <CardDescription>Register to start using the EmailsGuard threat analysis service.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" data-testid="input-name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="Min. 8 characters" data-testid="input-password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="captchaAnswer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Security Check</FormLabel>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm font-medium bg-muted px-3 py-2 rounded-md flex-1" data-testid="text-captcha-question">
                          {captchaQuery.data?.question ?? "Loading..."}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={refreshCaptcha}
                          data-testid="button-refresh-captcha"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </Button>
                      </div>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Your answer"
                          data-testid="input-captcha"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={mutation.isPending || !captchaQuery.data} data-testid="button-submit-register">
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    "Create Account"
                  )}
                </Button>
              </form>
            </Form>
            <p className="text-center text-sm text-muted-foreground mt-6">
              Already registered?{" "}
              <Link href="/check" className="text-primary hover:underline" data-testid="link-to-check">
                Check your status
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
