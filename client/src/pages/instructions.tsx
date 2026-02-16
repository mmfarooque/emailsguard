import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, ArrowLeft, Mail, Monitor, Globe, AlertTriangle, Lock } from "lucide-react";
import { Link } from "wouter";

function StepItem({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <div className="flex gap-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
        {number}
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-sm mb-1">{title}</h4>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export default function Instructions() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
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
          <div className="flex-1" />
          <nav className="flex items-center gap-2 flex-wrap">
            <Link href="/login">
              <Button variant="ghost" data-testid="link-login">Log In</Button>
            </Link>
            <Link href="/register">
              <Button data-testid="link-register">Register</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 py-10 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <Badge variant="secondary" className="mb-4">
              <Mail className="w-3 h-3 mr-1" />
              Forwarding Guide
            </Badge>
            <h1 className="text-3xl sm:text-4xl font-bold mb-3" data-testid="text-instructions-title">
              How to Forward Email as an Attachment
            </h1>
            <p className="text-muted-foreground max-w-xl mx-auto">
              To analyse a suspicious email, you must forward it <strong>as an attachment</strong> (not inline).
              This preserves the original email headers which are critical for threat analysis.
            </p>
          </div>

          <Card className="mb-6">
            <CardContent className="p-6">
              <div className="flex gap-3 items-start">
                <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm mb-1">Why "Forward as Attachment"?</h3>
                  <p className="text-sm text-muted-foreground">
                    A regular forward strips out important email headers that our service uses to detect spoofing,
                    phishing, and other threats. Forwarding as an attachment keeps the original email intact,
                    including all headers, links, and metadata needed for a thorough analysis.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Tabs defaultValue="outlook" className="mb-10">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="outlook" data-testid="tab-outlook">
                <Monitor className="w-4 h-4 mr-2" />
                Microsoft Outlook
              </TabsTrigger>
              <TabsTrigger value="gmail" data-testid="tab-gmail">
                <Globe className="w-4 h-4 mr-2" />
                Gmail
              </TabsTrigger>
            </TabsList>

            <TabsContent value="outlook" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Monitor className="w-5 h-5 text-primary" />
                    Microsoft Outlook (Desktop)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <StepItem
                    number={1}
                    title="Open Outlook and select the suspicious email"
                    description="Click on the email you want to analyse in your inbox. Do not open any links or attachments in the email."
                  />
                  <StepItem
                    number={2}
                    title="Create a new email"
                    description='Click "New Email" to compose a new blank message.'
                  />
                  <StepItem
                    number={3}
                    title="Drag and drop the suspicious email"
                    description="Drag the suspicious email from your inbox and drop it into the body of the new email. It will appear as an attachment (.eml or .msg file)."
                  />
                  <StepItem
                    number={4}
                    title="Alternative: Use the menu"
                    description='Alternatively, select the suspicious email, go to Home tab, click the More (three dots) menu, and select "Forward as Attachment". Or use the shortcut Ctrl+Alt+F.'
                  />
                  <StepItem
                    number={5}
                    title="Set the recipient"
                    description="In the To field, enter: scan@emailsguard.com"
                  />
                  <StepItem
                    number={6}
                    title="Send the email"
                    description='Click "Send". You will receive a threat analysis report at your registered email address shortly.'
                  />
                </CardContent>
              </Card>

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-primary" />
                    Outlook on the Web (OWA)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <StepItem
                    number={1}
                    title="Open Outlook Web and select the suspicious email"
                    description="Navigate to outlook.office.com and click on the suspicious email."
                  />
                  <StepItem
                    number={2}
                    title="Click the three dots menu"
                    description='Click the three dots (...) or "More actions" on the email message.'
                  />
                  <StepItem
                    number={3}
                    title='Select "Forward as attachment"'
                    description='Choose "Forward as attachment" from the dropdown menu. A new compose window will open with the original email as a .eml attachment.'
                  />
                  <StepItem
                    number={4}
                    title="Address and send"
                    description="Enter scan@emailsguard.com in the To field and click Send."
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="gmail" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-primary" />
                    Gmail (Web)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <StepItem
                    number={1}
                    title="Open Gmail and select the suspicious email"
                    description="Open mail.google.com and click on the suspicious email to open it. Do not click any links inside the email."
                  />
                  <StepItem
                    number={2}
                    title="Click the three dots menu"
                    description='Click the three vertical dots (More) icon in the top-right corner of the email message.'
                  />
                  <StepItem
                    number={3}
                    title='Select "Forward as attachment"'
                    description='Click "Forward as attachment" from the dropdown menu. A new compose window will appear with the original email attached as a .eml file.'
                  />
                  <StepItem
                    number={4}
                    title="Address and send"
                    description="In the To field, type: scan@emailsguard.com. Then click Send."
                  />
                </CardContent>
              </Card>

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Monitor className="w-5 h-5 text-primary" />
                    Gmail (Multiple Emails)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <StepItem
                    number={1}
                    title="Select emails from your inbox"
                    description="Use the checkboxes to select one or more suspicious emails in your inbox list."
                  />
                  <StepItem
                    number={2}
                    title='Use "Forward as attachment"'
                    description='Click the three dots menu at the top of the inbox and select "Forward as attachment". All selected emails will be attached to a new compose window.'
                  />
                  <StepItem
                    number={3}
                    title="Address and send"
                    description="Enter scan@emailsguard.com in the To field and click Send. You will receive a separate analysis for each attached email."
                  />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Card className="mb-8">
            <CardContent className="p-6">
              <div className="flex gap-3 items-start">
                <Lock className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm mb-1">Encryption & Privacy</h3>
                  <p className="text-sm text-muted-foreground">
                    All emails sent to and from EmailsGuard are encrypted in transit using TLS (Transport Layer Security).
                    We never store the content of your forwarded emails. Analysis is performed in memory and results
                    are sent back to you immediately. The email is then permanently discarded.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="text-center">
            <p className="text-muted-foreground mb-4">Ready to start? Register for a free account to use the service.</p>
            <Link href="/register">
              <Button data-testid="button-register-cta">Create Your Account</Button>
            </Link>
          </div>

          <div className="mt-10 pt-6 border-t">
            <p className="text-xs text-muted-foreground text-center" data-testid="text-instructions-disclaimer">
              <strong>Disclaimer:</strong> EmailsGuard provides automated email threat analysis as a supplementary security tool only.
              It is not a substitute for professional cybersecurity advice or comprehensive email security solutions.
              While we strive for accuracy, no automated system can guarantee 100% threat detection.
              EmailsGuard accepts no liability for any damages, losses, or security breaches arising from reliance on our analysis results.
              Users are responsible for exercising their own judgement when handling suspicious emails.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
