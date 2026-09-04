"use client";

import { useState, useEffect } from "react";
import {
  Save,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  COUNTRIES,
  CURRENCIES,
  DEFAULT_COUNTRY,
  getCountryDefaults,
  getTimezonesForCountry,
} from "@/lib/currency";

const FISCAL_YEAR_STARTS = [
  { label: "January 1", value: "January 1" },
  { label: "April 1", value: "April 1" },
  { label: "April 6", value: "April 6" },
  { label: "July 1", value: "July 1" },
  { label: "October 1", value: "October 1" },
];

export function SettingsView() {
  const [workspaceName, setWorkspaceName] = useState("Studios Workspace");
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [country, setCountry] = useState<string | undefined>(DEFAULT_COUNTRY);
  const [fiscalYearStart, setFiscalYearStart] = useState("January 1");
  const [timezone, setTimezone] = useState("UTC");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch("/api/settings");
        const json = await res.json();
        if (json.settings) {
          setWorkspaceName(json.settings.workspace_name || "Studios Workspace");
          setBaseCurrency(json.settings.base_currency || "USD");
          setFiscalYearStart(json.settings.fiscal_year_start || "January 1");
          setTimezone(json.settings.timezone || "UTC");
          setCountry(json.settings.country || undefined);
        }
      } catch {
        // Use defaults on error
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleCountryChange = (code: string) => {
    setCountry(code);
    const defaults = getCountryDefaults(code);
    if (defaults) {
      setBaseCurrency(defaults.currency);
      setFiscalYearStart(defaults.fiscalYearLabel);
      const tzs = getTimezonesForCountry(code);
      setTimezone(tzs[0] ?? "UTC");
    }
  };
  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_name: workspaceName,
          base_currency: baseCurrency,
          fiscal_year_start: fiscalYearStart,
          timezone: timezone,
          country: country || null,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } catch {
      // Silent fail
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Settings & Environment
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your workspace preferences, localization, and team.
        </p>
      </div>

      {/* Organization Settings */}
      <Card className="shadow-2xs border border-slate-200">
        <CardHeader className="p-4 sm:p-5 border-b border-slate-100">
          <CardTitle className="text-sm font-semibold">
            Organization Profile
          </CardTitle>
          <CardDescription className="text-xs">
            General workspace preferences and localization
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Workspace Name</label>
              <Input
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Country</label>
              <select
                value={country ?? ""}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Base Currency</label>
              <select
                value={baseCurrency}
                onChange={(e) => setBaseCurrency(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Fiscal Year Start</label>
              <select
                value={fiscalYearStart}
                onChange={(e) => setFiscalYearStart(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {FISCAL_YEAR_STARTS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {getTimezonesForCountry(country).map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            {saved && (
              <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                <CheckCircle className="h-3.5 w-3.5" /> Saved
              </span>
            )}
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving || loading}
              className="h-8 text-xs"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Team Members */}
      <Card className="shadow-2xs border border-slate-200">
        <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-semibold">Team Members</CardTitle>
            <CardDescription className="text-xs">Active organization seats and access permissions</CardDescription>
          </div>
          <Button size="sm" variant="outline" className="text-xs self-start sm:self-auto h-8">
            Invite Colleague
          </Button>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200/70 hover:bg-slate-50 transition">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-slate-900 text-white font-semibold text-xs flex items-center justify-center shrink-0">
                TL
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Workspace Owner</p>
                <p className="text-[11px] text-slate-500">Authenticated Member</p>
              </div>
            </div>
            <Badge variant="secondary" className="text-[10px]">
              Admin
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
