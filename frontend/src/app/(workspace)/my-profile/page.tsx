"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CURRENT_USER } from "@/lib/data";

export default function MyProfilePage() {
  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Personal, job and statutory details"
        actions={
          <Button>
            <Save className="h-4 w-4" strokeWidth={1.5} />
            Save Changes
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <Avatar className="h-12 w-12">
          <AvatarFallback className="text-[14px]">RS</AvatarFallback>
        </Avatar>
        <div>
          <div className="text-[15px] font-semibold">{CURRENT_USER.name}</div>
          <div className="text-[12px] text-muted-foreground">
            {CURRENT_USER.role} · {CURRENT_USER.employeeId}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Personal Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="First name" value="Rajeev" />
              <Field label="Last name" value="Sharma" />
              <Field label="Email" value={CURRENT_USER.email} />
              <Field label="Phone" value="+91 98100 11223" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Bank &amp; Statutory</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="PAN" value="AKXPS2345L" />
              <Field label="UAN" value="100482913344" />
              <Field label="PF Number" value="HR/DL/2020/0001" />
              <Field label="Bank" value="HDFC Bank · XXXX1234" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input defaultValue={value} />
    </div>
  );
}
