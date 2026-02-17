import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Shield, ShieldCheck, ShieldAlert, ShieldX, Lock, Mail, ArrowRight, CheckCircle, RefreshCw, Loader2, Send, MessageSquare, Beaker } from "lucide-react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { commentFormSchema } from "@shared/schema";
import { z } from "zod";
import { useState } from "react";

function ThreatLevelCard({ level, icon: Icon, description, bgClass, textClass }: {
  level: string;
  icon: typeof ShieldCheck;
  description: string;
  bgClass: string;
  textClass: string;
}) {
  return (
    <Card className="hover-elevate">
      <CardContent className="p-6">
        <div className={`inline-flex items-center justify-center w-12 h-12 rounded-md ${bgClass} mb-4`}>
          <Icon className={`w-6 h-6 ${textClass}`} />
        </div>
        <h3 className={`text-lg font-semibold mb-2 ${textClass}`}>{level}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

const commentWithCaptchaSchema = commentFormSchema.extend({
  captchaAnswer: z.string().min(1, "Please answer the security question"),
});

type CommentWithCaptcha = z.infer<typeof commentWithCaptchaSchema>;

interface CommentData {
  id: number;
  name: string;
  message: string;
  createdAt: string;
}

function CommentsSection() {
  const { toast } = useToast();
  const [captchaKey, setCaptchaKey] = useState(0);

  const captchaQuery = useQuery<{ id: string; question: string }>({
    queryKey: ["/api/captcha", "comment", captchaKey],
    queryFn: async () => {
      const res = await fetch("/api/captcha");
      if (!res.ok) throw new Error("Failed to load captcha");
      return res.json();
    },
    staleTime: 0,
  });

  const commentsQuery = useQuery<CommentData[]>({
    queryKey: ["/api/comments"],
  });

  const form = useForm<CommentWithCaptcha>({
    resolver: zodResolver(commentWithCaptchaSchema),
    defaultValues: { name: "", message: "", captchaAnswer: "" },
  });

  const refreshCaptcha = () => {
    setCaptchaKey((k) => k + 1);
    form.setValue("captchaAnswer", "");
  };

  const mutation = useMutation({
    mutationFn: async (data: CommentWithCaptcha) => {
      const res = await apiRequest("POST", "/api/comments", {
        name: data.name,
        message: data.message,
        captchaId: captchaQuery.data?.id,
        captchaAnswer: Number(data.captchaAnswer),
      });
      return await res.json();
    },
    onSuccess: () => {
      toast({ title: "Comment posted", description: "Thanks for your feedback!" });
      form.reset();
      refreshCaptcha();
      queryClient.invalidateQueries({ queryKey: ["/api/comments"] });
    },
    onError: (error: Error) => {
      refreshCaptcha();
      toast({ title: "Could not post comment", description: error.message, variant: "destructive" });
    },
  });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <section className="py-16 sm:py-20" id="comments">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-md bg-primary/10 text-primary mb-4">
            <MessageSquare className="w-7 h-7" />
          </div>
          <h2 className="text-3xl font-bold mb-4" data-testid="text-comments-title">Community Feedback</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Share your experience, suggestions, or questions. All comments are public and transparent.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
          <Card>
            <CardContent className="p-6">
              <h3 className="font-semibold mb-4">Leave a Comment</h3>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Your name" data-testid="input-comment-name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="message"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Message</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Share your thoughts..."
                            className="resize-none"
                            rows={4}
                            data-testid="input-comment-message"
                            {...field}
                          />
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
                          <span className="text-sm font-medium bg-muted px-3 py-2 rounded-md flex-1" data-testid="text-comment-captcha-question">
                            {captchaQuery.data?.question ?? "Loading..."}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={refreshCaptcha}
                            data-testid="button-refresh-comment-captcha"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </Button>
                        </div>
                        <FormControl>
                          <Input type="number" placeholder="Your answer" data-testid="input-comment-captcha" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={mutation.isPending || !captchaQuery.data} data-testid="button-submit-comment">
                    {mutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Posting...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Post Comment
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {commentsQuery.isLoading && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            )}
            {commentsQuery.data && commentsQuery.data.length === 0 && (
              <Card>
                <CardContent className="p-6 text-center text-muted-foreground">
                  No comments yet. Be the first to share your thoughts!
                </CardContent>
              </Card>
            )}
            {commentsQuery.data?.map((comment) => (
              <Card key={comment.id} data-testid={`card-comment-${comment.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <span className="font-semibold text-sm" data-testid={`text-comment-author-${comment.id}`}>{comment.name}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(comment.createdAt)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground" data-testid={`text-comment-message-${comment.id}`}>{comment.message}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 h-14">
          <Link href="/" className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary" />
            <span className="font-semibold text-lg" data-testid="text-logo">EmailsGuard</span>
          </Link>
          <nav className="flex items-center gap-2 flex-wrap">
            <Link href="/instructions">
              <Button variant="ghost" data-testid="link-instructions">How It Works</Button>
            </Link>
            <Link href="/check">
              <Button variant="ghost" data-testid="link-check-status">Check Status</Button>
            </Link>
            <Link href="/register">
              <Button data-testid="link-register">Register</Button>
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/10" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28 relative">
          <div className="max-w-3xl mx-auto text-center">
            <div className="flex items-center justify-center gap-2 mb-6 flex-wrap">
              <Badge variant="secondary">
                <Lock className="w-3 h-3 mr-1" />
                Encrypted & Private
              </Badge>
              <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400" data-testid="badge-beta">
                <Beaker className="w-3 h-3 mr-1" />
                Beta
              </Badge>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6" data-testid="text-hero-title">
              Protect Your Inbox from{" "}
              <span className="text-primary">Email Threats</span>
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground mb-4 max-w-2xl mx-auto" data-testid="text-hero-description">
              Forward any suspicious email to our service and receive an instant threat analysis.
              We never store your emails. Your privacy is our priority.
            </p>
            <p className="text-sm text-amber-600 dark:text-amber-400 mb-8 max-w-xl mx-auto" data-testid="text-beta-notice">
              We are currently in beta with a limit of 1 analysis per day per user. We plan to increase capacity soon!
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/register">
                <Button size="lg" data-testid="button-hero-register">
                  Get Started Free
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/instructions">
                <Button variant="outline" size="lg" data-testid="button-hero-learn">
                  How It Works
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4" data-testid="text-threat-levels-title">Threat Analysis Levels</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Every forwarded email receives a clear, colour-coded threat assessment with a detailed explanation.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ThreatLevelCard
              level="Green - No Threat"
              icon={ShieldCheck}
              description="The email appears safe. No suspicious links, headers, or attachments were detected. You can proceed with confidence."
              bgClass="bg-green-500/10 dark:bg-green-500/20"
              textClass="text-green-600 dark:text-green-400"
            />
            <ThreatLevelCard
              level="Amber - Potential Threat"
              icon={ShieldAlert}
              description="The email shows some warning signs. Exercise caution - verify the sender independently before clicking links or responding."
              bgClass="bg-amber-500/10 dark:bg-amber-500/20"
              textClass="text-amber-600 dark:text-amber-400"
            />
            <ThreatLevelCard
              level="Red - Threat Detected"
              icon={ShieldX}
              description="This email is likely malicious. Do not click any links, download attachments, or respond. Delete it immediately."
              bgClass="bg-red-500/10 dark:bg-red-500/20"
              textClass="text-red-600 dark:text-red-400"
            />
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20 bg-muted/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">How It Works</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Three simple steps to protect yourself from email threats.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: "1",
                title: "Register",
                description: "Create a free account so we can identify your forwarded emails and send back results.",
                icon: CheckCircle,
              },
              {
                step: "2",
                title: "Forward as Attachment",
                description: "Forward suspicious emails as an attachment (not inline) to our analysis address.",
                icon: Mail,
              },
              {
                step: "3",
                title: "Get Your Results",
                description: "Receive a detailed threat analysis report directly to your email within moments.",
                icon: Shield,
              },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-md bg-primary/10 text-primary mb-4">
                  <item.icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-semibold mb-2">Step {item.step}: {item.title}</h3>
                <p className="text-muted-foreground text-sm">{item.description}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link href="/instructions">
              <Button variant="outline" data-testid="button-view-instructions">
                View Detailed Instructions
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Your Privacy Matters</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Built with security and privacy at the core.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
            {[
              { icon: Lock, title: "Encrypted in Transit", desc: "All emails are encrypted using TLS during transport to and from our service." },
              { icon: ShieldCheck, title: "Zero Storage Policy", desc: "We never store your emails. Analysis is performed in memory and results are sent immediately." },
              { icon: Mail, title: "Private Results", desc: "Threat analysis results are sent only to your registered email address." },
              { icon: Shield, title: "Secure Infrastructure", desc: "Our service runs on secure, encrypted infrastructure to protect your data at every step." },
            ].map((item) => (
              <Card key={item.title} className="hover-elevate">
                <CardContent className="p-6 flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                    <item.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.desc}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <div className="bg-muted/30">
        <CommentsSection />
      </div>

      <footer className="border-t py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              <span className="font-semibold">EmailsGuard</span>
              <Badge variant="outline" className="border-amber-500/50 text-amber-600 dark:text-amber-400 text-xs">Beta</Badge>
            </div>
            <nav className="flex items-center gap-4 flex-wrap justify-center">
              <Link href="/instructions" className="text-sm text-muted-foreground hover:text-foreground">
                Instructions
              </Link>
              <Link href="/register" className="text-sm text-muted-foreground hover:text-foreground">
                Register
              </Link>
              <Link href="/check" className="text-sm text-muted-foreground hover:text-foreground">
                Check Status
              </Link>
              <a href="#comments" className="text-sm text-muted-foreground hover:text-foreground">
                Community
              </a>
            </nav>
          </div>
          <div className="mt-6 pt-6 border-t">
            <p className="text-xs text-muted-foreground text-center" data-testid="text-disclaimer">
              <strong>Disclaimer:</strong> EmailsGuard provides automated email threat analysis as a supplementary security tool only.
              It is not a substitute for professional cybersecurity advice or comprehensive email security solutions.
              While we strive for accuracy, no automated system can guarantee 100% threat detection.
              EmailsGuard accepts no liability for any damages, losses, or security breaches arising from reliance on our analysis results.
              Users are responsible for exercising their own judgement when handling suspicious emails.
              By using this service, you acknowledge and accept these limitations.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
