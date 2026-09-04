"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Building,
  ArrowRight,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import {
  COUNTRIES,
  CURRENCIES,
  DEFAULT_COUNTRY,
  getCountryDefaults,
  getTimezonesForCountry,
  getDefaultTimezoneForCountry,
} from "@/lib/currency";

export default function SetupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [industry, setIndustry] = useState("");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [currency, setCurrency] = useState(getCountryDefaults(DEFAULT_COUNTRY)?.currency ?? "USD");
  const [timezone, setTimezone] = useState(getDefaultTimezoneForCountry(DEFAULT_COUNTRY));
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCountryChange = (code: string) => {
    setCountry(code);
    const defaults = getCountryDefaults(code);
    if (defaults) {
      setCurrency(defaults.currency);
      setTimezone(getDefaultTimezoneForCountry(code));
    }
  };

  useEffect(() => {
    async function checkExisting() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/login");
          return;
        }
        if (user.user_metadata?.full_name) {
          setFullName(user.user_metadata.full_name);
        }

        const res = await fetch("/api/workspaces");
        const json = await res.json();
        if (json.workspace) {
          router.replace("/");
        }
      } catch {
        // ignore
      } finally {
        setChecking(false);
      }
    }
    checkExisting();
  }, [router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: workspaceName,
          industry: industry || null,
          base_currency: currency,
          timezone,
          country,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Failed to create your workspace.");
        setLoading(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-slate-900">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex h-12 w-12 rounded-xl bg-blue-600 items-center justify-center text-white shadow-lg shadow-blue-500/30 mb-3">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          {fullName ? `Welcome, ${fullName.split(" ")[0]}` : "Welcome"}!
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Let&apos;s set up your Workspace. It starts completely empty — you add your
          own companies, contacts, leads, and deals.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-slate-800/90 border border-slate-700/80 py-8 px-6 shadow-2xl rounded-2xl sm:px-10 backdrop-blur-md space-y-5">
          {checking ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 text-blue-400 animate-spin" />
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-900/30 border border-red-700/50 text-red-200 text-xs flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Workspace Name
                  </label>
                  <div className="relative">
                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      required
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Acme Corp"
                      autoFocus
                      className="pl-9 bg-slate-900/60 border-slate-700 text-white placeholder:text-slate-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Your company or team name.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Industry <span className="text-slate-500">(optional)</span>
                  </label>
                  <Input
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g. Technology, Consulting, Real Estate"
                    className="bg-slate-900/60 border-slate-700 text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Country
                  </label>
                  <select
                    value={country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1 text-sm text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    Drives the default currency and fiscal-year convention.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Base Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1 text-sm text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    {getCountryDefaults(country)
                      ? `Default for ${getCountryDefaults(country)?.name}: fiscal year starts ${getCountryDefaults(country)?.fiscalYearLabel}.`
                      : "This workspace's primary currency."}
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Timezone
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1 text-sm text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {getTimezonesForCountry(country).map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    Default timezone for your country. Used for all dates and timestamps.
                  </p>
                </div>

                <div className="pt-2 flex items-center gap-2 rounded-lg bg-slate-900/50 border border-slate-700/60 px-3 py-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span className="text-[11px] text-slate-300">
                    Starts fresh — no sample data. You&apos;ll control everything.
                  </span>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-md mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Creating...
                    </>
                  ) : (
                    <>
                      Create My Workspace <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
