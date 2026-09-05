"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Users,
  UserPlus,
  Shield,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  MoreVertical,
  XCircle,
  Crown,
  Info,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { WorkspaceMember, WorkspaceInvitation, WorkspaceCapacity, MemberRole, MemberStatus } from "@/types/crm";

interface MembersResponse {
  members: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
  capacity: WorkspaceCapacity;
  current_user: {
    id: string;
    role: MemberRole;
    is_owner: boolean;
    is_admin: boolean;
  };
}

export function TeamMembersManager() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<MembersResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Invite modal state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("sales_rep");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Action in-flight state
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/members");
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to load team members");
      }
      const json: MembersResponse = await res.json();
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error loading team");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setInviting(true);
    setInviteError(null);
    setGeneratedInviteUrl(null);

    try {
      const res = await fetch("/api/members/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to issue invitation");
      }

      setGeneratedInviteUrl(json.invite_url);
      setInviteEmail("");
      await fetchMembers();
    } catch (err: unknown) {
      setInviteError(err instanceof Error ? err.message : "Failed to invite colleague");
    } finally {
      setInviting(false);
    }
  };

  const handleCopyLink = () => {
    if (generatedInviteUrl) {
      navigator.clipboard.writeText(generatedInviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: MemberRole) => {
    setActionInProgress(memberId);
    try {
      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: memberId, role: newRole }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "Failed to update role");
      } else {
        await fetchMembers();
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleStatusChange = async (memberId: string, newStatus: MemberStatus) => {
    setActionInProgress(memberId);
    try {
      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: memberId, status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "Failed to update status");
      } else {
        await fetchMembers();
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleRevokeInvite = async (invitationId: string) => {
    if (!confirm("Are you sure you want to revoke this pending invitation?")) return;
    setActionInProgress(invitationId);
    try {
      const res = await fetch(`/api/members?id=${invitationId}&type=invitation`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "Failed to revoke invitation");
      } else {
        await fetchMembers();
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to revoke invitation");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDeactivateMember = async (memberId: string, memberName: string) => {
    if (
      !confirm(
        `Are you sure you want to deactivate ${memberName}? Their login access will be removed, but all historical CRM ownership (Leads, Deals, Tasks, Activities) will be permanently retained.`
      )
    ) {
      return;
    }

    setActionInProgress(memberId);
    try {
      const res = await fetch(`/api/members?id=${memberId}&type=member`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "Failed to deactivate member");
      } else {
        await fetchMembers();
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to deactivate member");
    } finally {
      setActionInProgress(null);
    }
  };

  const isAdmin = data?.current_user?.is_admin ?? false;
  const capacity = data?.capacity;
  const members = data?.members || [];
  const invitations = data?.invitations || [];

  return (
    <div className="space-y-6">
      {/* Seat Capacity & Metrics */}
      <Card className="shadow-2xs border border-slate-200">
        <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-700" />
              <CardTitle className="text-sm font-semibold">Team Members & Seat Capacity</CardTitle>
            </div>
            <CardDescription className="text-xs mt-0.5">
              Manage organization seats, RBAC permissions, and team invitations
            </CardDescription>
          </div>
          {isAdmin && (
            <Button
              size="sm"
              onClick={() => {
                setShowInviteModal(true);
                setGeneratedInviteUrl(null);
                setInviteError(null);
              }}
              disabled={capacity ? capacity.available_seats <= 0 : false}
              className="text-xs h-8 bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Invite Colleague
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-4 sm:p-5 space-y-5">
          {/* Metrics Row */}
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : capacity ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                  Active Seats
                </span>
                <span className="text-lg font-bold text-slate-900 mt-1 block">
                  {capacity.active_seats}
                </span>
                <span className="text-[10px] text-slate-400">Authenticated users</span>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                  Pending Invites
                </span>
                <span className="text-lg font-bold text-amber-600 mt-1 block">
                  {capacity.pending_invites}
                </span>
                <span className="text-[10px] text-slate-400">Tokens issued</span>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                  Seat Limit
                </span>
                <span className="text-lg font-bold text-slate-900 mt-1 block">
                  {capacity.max_seats}
                </span>
                <span className="text-[10px] text-slate-400">Workspace capacity</span>
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                  Available Seats
                </span>
                <span className={`text-lg font-bold mt-1 block ${capacity.available_seats > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {capacity.available_seats}
                </span>
                <span className="text-[10px] text-slate-400">Ready for assignment</span>
              </div>
            </div>
          ) : null}

          {/* Ownership Integrity Notice */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3.5 flex items-start gap-3">
            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-900">
              <span className="font-semibold block">CRM Ownership & Seat Integrity Standard</span>
              <p className="mt-0.5 text-blue-800 leading-relaxed">
                Suspending or deactivating a team member revokes workspace authentication while permanently preserving
                their historical CRM records. Leads, Deals, Tasks, and Activities previously owned or assigned to this member
                remain intact and attributed, safeguarding audit trails and relationship history.
              </p>
            </div>
          </div>

          {/* Members List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                Workspace Members ({members.length})
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={fetchMembers}
                className="h-7 text-[11px] text-slate-500 hover:text-slate-900"
              >
                <RefreshCw className="h-3 w-3 mr-1" /> Refresh
              </Button>
            </div>

            {error && (
              <div className="p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-md">
                {error}
              </div>
            )}

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden bg-white">
              {members.map((member) => {
                const isMemberOwner = member.is_owner;
                const isTargetSelf = member.id === data?.current_user?.id;
                const canModify = isAdmin && !isMemberOwner;

                return (
                  <div
                    key={member.id}
                    className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-slate-900 text-white font-semibold text-xs flex items-center justify-center shrink-0">
                        {member.full_name
                          ? member.full_name
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()
                          : member.email.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-semibold text-slate-900">
                            {member.full_name || "Workspace Member"}
                          </p>
                          {isMemberOwner && (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] py-0 px-1.5 flex items-center gap-1">
                              <Crown className="h-2.5 w-2.5" /> Owner
                            </Badge>
                          )}
                          {isTargetSelf && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-slate-500">
                              You
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{member.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-auto">
                      {/* Status Badge */}
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium capitalize ${
                          member.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : member.status === "suspended"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {member.status}
                      </span>

                      {/* Role Selector / Display */}
                      {canModify ? (
                        <select
                          value={member.role}
                          disabled={actionInProgress === member.id}
                          onChange={(e) => handleRoleChange(member.id, e.target.value as MemberRole)}
                          className="h-8 text-xs rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-700 shadow-2xs focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="admin">Admin</option>
                          <option value="manager">Manager</option>
                          <option value="sales_rep">Sales Rep</option>
                        </select>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] capitalize">
                          {member.role?.replace("_", " ")}
                        </Badge>
                      )}

                      {/* Admin Actions */}
                      {canModify && (
                        <div className="flex items-center gap-1.5">
                          {member.status === "active" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={actionInProgress === member.id}
                              onClick={() => handleStatusChange(member.id, "suspended")}
                              className="h-7 text-[11px] text-amber-600 hover:text-amber-700 hover:bg-amber-50 px-2"
                              title="Suspend Workspace Access"
                            >
                              Suspend
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={actionInProgress === member.id}
                              onClick={() => handleStatusChange(member.id, "active")}
                              className="h-7 text-[11px] text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 px-2"
                              title="Reactivate Seat"
                            >
                              Reactivate
                            </Button>
                          )}

                          {member.status !== "inactive" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={actionInProgress === member.id}
                              onClick={() =>
                                handleDeactivateMember(
                                  member.id,
                                  member.full_name || member.email
                                )
                              }
                              className="h-7 text-[11px] text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2"
                              title="Deactivate Seat Permanently"
                            >
                              Deactivate
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pending Invitations */}
          {invitations.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                Pending Invitations ({invitations.length})
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden bg-white">
                {invitations.map((inv) => {
                  const daysLeft = Math.max(
                    0,
                    Math.ceil(
                      (new Date(inv.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                    )
                  );

                  return (
                    <div
                      key={inv.id}
                      className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/20"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-amber-100 text-amber-800 font-semibold text-xs flex items-center justify-center shrink-0">
                          <Clock className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{inv.email}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Invited as <span className="capitalize font-medium">{inv.role.replace("_", " ")}</span> • Expires in {daysLeft} {daysLeft === 1 ? "day" : "days"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-auto">
                        <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-300 bg-amber-50">
                          Pending Acceptance
                        </Badge>
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={actionInProgress === inv.id}
                            onClick={() => handleRevokeInvite(inv.id)}
                            className="h-7 text-[11px] text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2"
                          >
                            Revoke
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Colleague Modal / Drawer */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <Card className="w-full max-w-md shadow-xl border border-slate-200 bg-white">
            <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Invite Team Colleague</CardTitle>
                <CardDescription className="text-xs">
                  Issue a cryptographic invitation token for your workspace
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowInviteModal(false)}
                className="h-7 w-7 p-0 text-slate-400 hover:text-slate-700"
              >
                ✕
              </Button>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 space-y-4">
              {generatedInviteUrl ? (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Invitation Generated Successfully
                    </div>
                    <p className="text-[11px] text-emerald-700">
                      Share this one-time cryptographic invitation link with your colleague. Once accepted, their account will be atomically bound to your workspace.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Invitation Link</label>
                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value={generatedInviteUrl}
                        className="text-xs font-mono select-all bg-slate-50 h-9"
                      />
                      <Button
                        size="sm"
                        onClick={handleCopyLink}
                        className="h-9 text-xs px-3 shrink-0 flex items-center gap-1.5"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => {
                        setShowInviteModal(false);
                        setGeneratedInviteUrl(null);
                      }}
                      className="text-xs h-8"
                    >
                      Done
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendInvite} className="space-y-4">
                  {inviteError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                      <span>{inviteError}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Colleague Email</label>
                    <Input
                      type="email"
                      required
                      placeholder="colleague@organization.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="text-xs h-9"
                    />
                    <span className="text-[11px] text-slate-400 block">
                      The recipient must log in with this exact email to accept the seat.
                    </span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Workspace Role</label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                      className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs shadow-2xs focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                    >
                      <option value="sales_rep">Sales Rep — Standard CRM operator</option>
                      <option value="manager">Manager — Team manager with broad pipeline visibility</option>
                      <option value="admin">Admin — Full workspace administrative controls</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowInviteModal(false)}
                      className="text-xs h-8"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={inviting || !inviteEmail.trim()}
                      size="sm"
                      className="text-xs h-8 bg-slate-900 hover:bg-slate-800 text-white"
                    >
                      {inviting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Generating...
                        </>
                      ) : (
                        "Issue Invitation"
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
