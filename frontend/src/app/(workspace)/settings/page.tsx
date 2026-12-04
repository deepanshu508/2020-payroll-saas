"use client";

import * as React from "react";
import { Save, Send, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { useUser } from "@/lib/user-context";

export default function SettingsPage() {
  const { profile } = useUser();
  const [testEmail, setTestEmail] = React.useState(profile.email || "Salaryslips@2020technologies.in");
  const [testing, setTesting] = React.useState(false);

  const sendTestEmail = async () => {
    setTesting(true);
    try {
      const res = await apiFetch<{ messageId: string }>("/api/settings/test-email", {
        method: "POST",
        body: JSON.stringify({ to: testEmail }),
      });
      toast(`Test email sent — ${res.messageId}`);
    } catch (e: any) {
      toast(e?.message ?? "Failed to send test email", "error");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Workspace, payroll and notification preferences"
        actions={
          <Button>
            <Save className="h-4 w-4" strokeWidth={1.5} />
            Save Changes
          </Button>
        }
      />

      <Tabs defaultValue="workspace">
        <TabsList>
          <TabsTrigger value="workspace">Workspace</TabsTrigger>
          <TabsTrigger value="payroll">Payroll</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
        </TabsList>

        <TabsContent value="workspace">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Workspace Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Tenant domain</Label>
                <Input defaultValue="app.2020technologies.in" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Default timezone</Label>
                  <Select defaultValue="ist">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ist">IST (UTC+5:30)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Fiscal year</Label>
                  <Select defaultValue="apr">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="apr">April – March</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payroll">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Payroll Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Payroll frequency</Label>
                  <Select defaultValue="monthly">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Pay-out day</Label>
                  <Select defaultValue="30">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30th</SelectItem>
                      <SelectItem value="1">1st</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success">PF Enabled</Badge>
                <Badge variant="success">ESIC Enabled</Badge>
                <Badge variant="success">PT Enabled</Badge>
                <Badge variant="success">TDS Enabled</Badge>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Notification Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                "Payroll processing reminders",
                "Leave approval alerts",
                "Statutory due-date alerts",
                "Employee birthday notifications",
              ].map((n) => (
                <div key={n} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5">
                  <span className="text-[13px] text-foreground">{n}</span>
                  <Badge variant="success">On</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="email">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Outbound Email</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Send test email to</Label>
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="you@2020technologies.in"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Sends from Salaryslips@2020technologies.in via your verified
                Google Workspace Send-Mail-As alias.
              </p>
              <Button onClick={sendTestEmail} disabled={testing || !testEmail}>
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Send className="h-4 w-4" strokeWidth={1.5} />
                )}
                Send Test Email
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
