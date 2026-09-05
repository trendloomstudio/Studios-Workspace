"use client";

import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ArrowRight, AlertCircle, CheckCircle2, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InviteView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleAccept = async () => {
    if (!token) {
      setErrorMsg("Missing or invalid invitation token.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/members/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?redirect=${encodeURIComponent(`/invite?token=${token}`)}`);
          return;
        }
        setErrorMsg(data.error || "Failed to accept invitation");
        setLoading(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/settings");
        router.refresh();
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      setErrorMsg(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-slate-900">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center items-center gap-2">
          <div className="h-10 w-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
            <Building2 className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold text-white tracking-tight">Studios Workspace</span>
        </div>
        <h2 className="mt-4 text-center text-xl font-semibold text-slate-100">
          Workspace Invitation
        </h2>
        <p className="mt-1 text-center text-xs text-slate-400">
          You have been invited to collaborate as an active team member
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-slate-800/80 backdrop-blur-xl py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-slate-700/60 text-center">
          {success ? (
            <div className="space-y-4">
              <div className="h-12 w-12 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-white">Welcome to the Team!</h3>
              <p className="text-xs text-slate-300">
                Your workspace seat has been activated. Redirecting you to the dashboard...
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="h-12 w-12 bg-indigo-500/10 text-indigo-400 rounded-full flex items-center justify-center mx-auto">
                <ShieldCheck className="h-6 w-6" />
              </div>

              <div>
                <p className="text-sm font-medium text-white">Accept Your Organization Seat</p>
                <p className="text-xs text-slate-400 mt-1">
                  Accepting will link your profile to the workspace with your assigned role and permissions.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-2 text-left">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-300">{errorMsg}</p>
                </div>
              )}

              <Button
                onClick={handleAccept}
                disabled={loading || !token}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs h-9 rounded-lg"
              >
                {loading ? "Activating Seat..." : "Accept & Join Workspace"}
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Button>

              <p className="text-[11px] text-slate-500">
                Not logged in as the invited user?{" "}
                <Link
                  href={`/login?redirect=${encodeURIComponent(`/invite?token=${token || ""}`)}`}
                  className="text-indigo-400 hover:underline"
                >
                  Sign in with another account
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
