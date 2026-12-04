"use client";

import * as React from "react";
import { Building2, MapPin, Globe, Save, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCompany } from "@/lib/company-context";
import { INDIAN_STATES_UTS, type CompanyProfile } from "@/lib/company";
import { toast } from "@/lib/toast";

export default function CompanyPage() {
  const { profile, save } = useCompany();
  const [form, setForm] = React.useState<CompanyProfile>(profile);
  const [saving, setSaving] = React.useState(false);

  // Keep the form in sync once the profile is loaded (or saved elsewhere).
  React.useEffect(() => {
    setForm(profile);
  }, [profile]);

  const set = (key: keyof CompanyProfile, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await save(form);
      toast("Company profile saved");
    } catch (e: any) {
      toast(e?.message ?? "Could not save company profile", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Company Profile"
        description="Legal entity, statutory and regional configuration"
        actions={
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="h-4 w-4" strokeWidth={1.5} />
            )}
            Save Changes
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
              Legal Entity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Company name</Label>
              <Input
                value={form.companyName}
                onChange={(e) => set("companyName", e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>GSTIN</Label>
                <Input
                  value={form.gstin}
                  onChange={(e) => set("gstin", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>PAN</Label>
                <Input
                  value={form.pan}
                  onChange={(e) => set("pan", e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>CIN</Label>
                <Input
                  value={form.cin}
                  onChange={(e) => set("cin", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>LOP / PF establishment code</Label>
                <Input
                  value={form.pfCode}
                  onChange={(e) => set("pfCode", e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
              Registered Office
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Address</Label>
              <Input
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>State</Label>
                <Select value={form.state} onValueChange={(v) => set("state", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES_UTS.map((state) => (
                      <SelectItem key={state} value={state}>
                        {state}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Pincode</Label>
              <Input
                value={form.pincode}
                onChange={(e) => set("pincode", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
              Payroll &amp; Attendance Regions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <RegionRow name="Gurugram (HQ)" state="Haryana" pt="₹200" />
              <RegionRow name="Bengaluru" state="Karnataka" pt="₹200" />
              <RegionRow name="Pune" state="Maharashtra" pt="₹200" />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Professional tax and ESIC applicability are auto-derived per region.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function RegionRow({ name, state, pt }: { name: string; state: string; pt: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="text-[13px] font-medium text-foreground">{name}</div>
      <div className="mt-1 text-[12px] text-muted-foreground">{state} · PT {pt}/month</div>
    </div>
  );
}
