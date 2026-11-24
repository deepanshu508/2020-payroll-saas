"use client";

import * as React from "react";
import { Building2, MapPin, Globe, Save } from "lucide-react";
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

export default function CompanyPage() {
  return (
    <div>
      <PageHeader
        title="Company Profile"
        description="Legal entity, statutory and regional configuration"
        actions={
          <Button>
            <Save className="h-4 w-4" strokeWidth={1.5} />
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
              <Input defaultValue="2020 Technologies Pvt. Ltd." />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>GSTIN</Label>
                <Input defaultValue="06AABC2020T1Z1" />
              </div>
              <div className="space-y-1.5">
                <Label>PAN</Label>
                <Input defaultValue="AABC2020T" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>CIN</Label>
                <Input defaultValue="U72900HR2018PTC074521" />
              </div>
              <div className="space-y-1.5">
                <Label>LOP / PF establishment code</Label>
                <Input defaultValue="HR/DL/2020" />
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
              <Input defaultValue="Unit 402, Tower B, Cyber Park, Sector 39" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input defaultValue="Gurugram" />
              </div>
              <div className="space-y-1.5">
                <Label>State</Label>
                <Select defaultValue="hr">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hr">Haryana</SelectItem>
                    <SelectItem value="mh">Maharashtra</SelectItem>
                    <SelectItem value="ka">Karnataka</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Pincode</Label>
              <Input defaultValue="122001" />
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
