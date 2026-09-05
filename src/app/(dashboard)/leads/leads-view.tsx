"use client";

import { useState, useEffect } from "react";
import {
  Lead,
  LeadStatus,
  Contact,
  Company,
  WorkspaceMember,
  Task,
  Activity,
  ActivityType,
  TaskPriority,
} from "@/types/crm";
import { formatCurrency, formatDate } from "@/lib/utils";
import { LEAD_SOURCES, getLeadSourceLabel } from "@/lib/leads";
import {
  Search,
  Plus,
  Filter,
  Mail,
  Phone,
  Building,
  Sparkles,
  X,
  User,
  UserCog,
  CheckCircle2,
  Clock,
  ArrowRight,
  Briefcase,
  Calendar,
  FileText,
  CheckSquare,
  AlertCircle,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function LeadsView({
  initialLeads,
  contacts = [],
  companies = [],
  members = [],
  initialTasks = [],
  currentUser,
  baseCurrency = "USD",
  baseTimezone = "UTC",
}: {
  initialLeads: Lead[];
  contacts?: Contact[];
  companies?: Company[];
  members?: WorkspaceMember[];
  initialTasks?: Task[];
  currentUser?: { id: string; full_name: string; email: string } | null;
  baseCurrency?: string;
  baseTimezone?: string;
}) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Detail Drawer State
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [detailTab, setDetailTab] = useState<"timeline" | "tasks">("timeline");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [converting, setConverting] = useState(false);
  const [conversionMessage, setConversionMessage] = useState<{
    type: "success" | "info" | "error";
    text: string;
  } | null>(null);

  // Quick Activity Logging Form
  const [activityForm, setActivityForm] = useState<{
    type: ActivityType;
    title: string;
    description: string;
  }>({
    type: "call",
    title: "",
    description: "",
  });
  const [loggingActivity, setLoggingActivity] = useState(false);

  // Quick Task Creation Form inside Lead Drawer
  const [taskForm, setTaskForm] = useState<{
    title: string;
    due_date: string;
    priority: TaskPriority;
    assigned_to: string;
  }>({
    title: "",
    due_date: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
    priority: "medium",
    assigned_to: "", // Independent Task Assignee (never auto-overwritten)
  });
  const [creatingTask, setCreatingTask] = useState(false);

  // New Lead Form State
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    company: "",
    title: "",
    estimated_value: 0,
    source: "social_media",
    score: 50,
    notes: "",
    prospect_contact_id: "",
    provider_contact_id: "",
    company_id: "",
    owner_id: "",
  });

  // Filtered Leads
  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      `${lead.first_name} ${lead.last_name} ${lead.company} ${lead.email} ${lead.provider_contact_name || ""} ${lead.owner_name || ""}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "all" ? true : lead.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Fetch activities when a lead is selected
  useEffect(() => {
    if (!selectedLead) return;
    let isCancelled = false;
    setLoadingActivities(true);
    fetch(`/api/activities?entity_type=lead&entity_id=${selectedLead.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isCancelled && data.activities) {
          setActivities(data.activities);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!isCancelled) setLoadingActivities(false);
      });
    return () => {
      isCancelled = true;
    };
  }, [selectedLead]);

  const handleProspectChange = (id: string) => {
    const contact = contacts.find((c) => c.id === id);
    setFormData((prev) => ({
      ...prev,
      prospect_contact_id: id,
      first_name: contact?.first_name ?? prev.first_name,
      last_name: contact?.last_name ?? prev.last_name,
      email: contact?.email ?? prev.email,
      phone: contact?.phone ?? prev.phone,
      company: contact?.company_name ?? prev.company,
      company_id: contact?.company_id ?? prev.company_id,
    }));
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        email: formData.email.trim(),
        phone: formData.phone?.trim() || null,
        company: formData.company?.trim() || "Unassigned",
        title: formData.title?.trim() || null,
        status: "new" as LeadStatus,
        source: formData.source as Lead["source"],
        score: Number(formData.score) || 50,
        estimated_value: Number(formData.estimated_value) || 0,
        notes: formData.notes?.trim() || null,
        prospect_contact_id: formData.prospect_contact_id || null,
        provider_contact_id: formData.provider_contact_id || null,
        company_id: formData.company_id || null,
        owner_id: formData.owner_id || null,
        creator_name: currentUser?.full_name || "System",
      };

      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || "Failed to create lead");
      }

      const resJson = await res.json();
      const created = resJson.lead as Lead;

      const prospect = contacts.find((c) => c.id === created.prospect_contact_id);
      const provider = contacts.find((c) => c.id === created.provider_contact_id);
      const owner = members.find((m) => m.id === created.owner_id);

      const enhancedLead: Lead = {
        ...created,
        company_name: companies.find((co) => co.id === created.company_id)?.name || created.company,
        prospect_contact_name: prospect ? `${prospect.first_name} ${prospect.last_name}` : undefined,
        provider_contact_name: provider ? `${provider.first_name} ${provider.last_name}` : undefined,
        owner_name: owner?.full_name,
      };

      setLeads((prev) => [enhancedLead, ...prev]);
      setShowModal(false);
      setFormData({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        company: "",
        title: "",
        estimated_value: 0,
        source: "social_media",
        score: 50,
        notes: "",
        prospect_contact_id: "",
        provider_contact_id: "",
        company_id: "",
        owner_id: "",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create lead");
    } finally {
      setSaving(false);
    }
  };

  // Status progression
  const handleStatusProgression = async (newStatus: LeadStatus) => {
    if (!selectedLead) return;
    if (selectedLead.status === newStatus) return;

    // Disallow backward transition from qualified
    if (selectedLead.status === "qualified" && (newStatus === "new" || newStatus === "contacted")) {
      alert("A Qualified lead cannot be moved backward to New or Contacted.");
      return;
    }

    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedLead.id,
          status: newStatus,
          user_name: currentUser?.full_name || "System",
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to update lead status");
      }

      const resJson = await res.json();
      const updated = resJson.lead as Lead;

      setLeads((prev) => prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));
      setSelectedLead((prev) => (prev ? { ...prev, ...updated } : null));

      // Refresh activity timeline
      const actRes = await fetch(`/api/activities?entity_type=lead&entity_id=${selectedLead.id}`);
      const actData = await actRes.json();
      if (actData.activities) setActivities(actData.activities);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  // Lead -> Deal conversion (Idempotent)
  const handleConvertLeadToDeal = async () => {
    if (!selectedLead) return;
    setConverting(true);
    setConversionMessage(null);
    try {
      const res = await fetch("/api/leads/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: selectedLead.id,
          user_name: currentUser?.full_name || "System",
        }),
      });

      const resJson = await res.json();
      if (!res.ok) {
        throw new Error(resJson?.error || "Failed to convert lead to deal");
      }

      if (resJson.already_converted) {
        setConversionMessage({
          type: "info",
          text: `Idempotent: This lead was already converted to Deal "${resJson.deal?.title || "Opportunity"}".`,
        });
      } else {
        setConversionMessage({
          type: "success",
          text: `Success! Lead converted to Deal "${resJson.deal?.title}". Context and history fully preserved.`,
        });
        // Update local lead status to qualified
        setLeads((prev) =>
          prev.map((l) => (l.id === selectedLead.id ? { ...l, status: "qualified" } : l))
        );
        setSelectedLead((prev) => (prev ? { ...prev, status: "qualified" } : null));
      }

      // Refresh activity timeline
      const actRes = await fetch(`/api/activities?entity_type=lead&entity_id=${selectedLead.id}`);
      const actData = await actRes.json();
      if (actData.activities) setActivities(actData.activities);
    } catch (err: unknown) {
      setConversionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Conversion failed",
      });
    } finally {
      setConverting(false);
    }
  };

  // Log Activity on Lead
  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !activityForm.title.trim()) return;
    setLoggingActivity(true);
    try {
      const payload = {
        type: activityForm.type,
        title: activityForm.title.trim(),
        description: activityForm.description.trim() || null,
        entity_type: "lead",
        entity_id: selectedLead.id,
        user_name: currentUser?.full_name || "System",
      };

      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to log activity");
      }

      const resJson = await res.json();
      setActivities((prev) => [resJson.activity, ...prev]);
      setActivityForm({
        type: "call",
        title: "",
        description: "",
      });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to log activity");
    } finally {
      setLoggingActivity(false);
    }
  };

  // Add Task to Lead with Independent Assignee
  const handleCreateTaskForLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !taskForm.title.trim()) return;
    setCreatingTask(true);
    try {
      const payload = {
        title: taskForm.title.trim(),
        due_date: new Date(`${taskForm.due_date}T12:00:00`).toISOString(),
        priority: taskForm.priority,
        status: "pending",
        related_to_type: "lead",
        related_to_id: selectedLead.id,
        related_to_title: `${selectedLead.first_name} ${selectedLead.last_name}`,
        assigned_to: taskForm.assigned_to || null, // Independent Assignee
      };

      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || "Failed to create task");
      }

      const resJson = await res.json();
      const created = resJson.task as Task;
      const assigneeMember = members.find((m) => m.id === created.assigned_to);

      setTasks((prev) => [
        {
          ...created,
          assignee_name: assigneeMember?.full_name,
        },
        ...prev,
      ]);

      setTaskForm({
        title: "",
        due_date: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
        priority: "medium",
        assigned_to: "",
      });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setCreatingTask(false);
    }
  };

  const getStatusBadge = (status: LeadStatus) => {
    switch (status) {
      case "new":
        return <Badge variant="secondary">New</Badge>;
      case "contacted":
        return <Badge variant="default">Contacted</Badge>;
      case "qualified":
        return <Badge variant="success">Qualified</Badge>;
      case "lost":
        return <Badge variant="destructive">Lost</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-700 bg-emerald-50 border-emerald-200";
    if (score >= 50) return "text-amber-700 bg-amber-50 border-amber-200";
    return "text-slate-700 bg-slate-50 border-slate-200";
  };

  const leadTasks = selectedLead
    ? tasks.filter((t) => t.related_to_type === "lead" && t.related_to_id === selectedLead.id)
    : [];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Lead Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Capture, qualify, and convert prospect opportunities with strict attribution history.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)} className="gap-2 shadow-xs w-full sm:w-auto h-9">
          <Plus className="h-4 w-4" />
          <span>Add Lead</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search leads by name, company, provider..."
            className="pl-8 sm:pl-9 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 touch-pan-x no-scrollbar">
          <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0 mr-1 hidden sm:inline" />
          {["all", "new", "contacted", "qualified", "lost"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors shrink-0 ${
                statusFilter === st
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 border border-slate-200 sm:border-transparent"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Leads Table Card */}
      <Card className="shadow-2xs overflow-hidden border border-slate-200">
        <div className="overflow-x-auto">
          <Table className="min-w-[940px]">
            <TableHeader>
              <TableRow>
                <TableHead>Prospect Contact</TableHead>
                <TableHead>Company & Role</TableHead>
                <TableHead>Lead Provider</TableHead>
                <TableHead>Lead Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>AI Score</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLeads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-slate-400">
                    No leads found matching your search.
                  </TableCell>
                </TableRow>
              ) : (
                filteredLeads.map((lead) => (
                  <TableRow
                    key={lead.id}
                    onClick={() => {
                      setSelectedLead(lead);
                      setConversionMessage(null);
                    }}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                  >
                    <TableCell>
                      <div className="font-semibold text-slate-900">
                        {lead.first_name} {lead.last_name}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[130px]">{lead.email}</span>
                        </span>
                        {lead.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{lead.phone}</span>
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-medium text-slate-800">
                        <Building className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{lead.company_name || lead.company}</span>
                      </div>
                      {lead.title && <p className="text-xs text-slate-500">{lead.title}</p>}
                    </TableCell>
                    <TableCell className="text-xs">
                      {lead.provider_contact_name ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                          <UserCog className="h-3 w-3 text-amber-600 shrink-0" />
                          <span className="truncate max-w-[120px]">{lead.provider_contact_name}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Direct Outreach</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {lead.owner_name ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                          <User className="h-3 w-3 text-emerald-600 shrink-0" />
                          <span className="truncate max-w-[120px]">{lead.owner_name}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>{getStatusBadge(lead.status)}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${getScoreColor(
                          lead.score
                        )}`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {lead.score}
                      </span>
                    </TableCell>
                    <TableCell className="font-semibold text-slate-900">
                      {formatCurrency(lead.estimated_value, baseCurrency)}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-600 capitalize bg-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                        {getLeadSourceLabel(lead.source)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLead(lead);
                          setConversionMessage(null);
                        }}
                        className="h-8 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      >
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* LEAD DETAIL SLIDE-OVER DRAWER */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setSelectedLead(null)}
            aria-hidden="true"
          />
          <div className="relative bg-white w-full max-w-2xl h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200 overflow-hidden">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {selectedLead.first_name} {selectedLead.last_name}
                  </h2>
                  {getStatusBadge(selectedLead.status)}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                  <span>{selectedLead.title || "Prospective Client"}</span>
                  <span>•</span>
                  <span className="font-medium text-slate-700">
                    {selectedLead.company_name || selectedLead.company}
                  </span>
                  <span>•</span>
                  <span>Created {formatDate(selectedLead.created_at, baseTimezone)}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedLead(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Banner for Conversion Feedback */}
            {conversionMessage && (
              <div
                className={`p-3 text-xs flex items-center gap-2 ${
                  conversionMessage.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border-b border-emerald-200"
                    : conversionMessage.type === "info"
                    ? "bg-blue-50 text-blue-800 border-b border-blue-200"
                    : "bg-rose-50 text-rose-800 border-b border-rose-200"
                }`}
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{conversionMessage.text}</span>
              </div>
            )}

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* THE 4 CORE CRM ROLES - ANSWERING THE 5 KEY QUESTIONS */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Attribution & Opportunity Stakeholders
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* 1. Lead Provider */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 flex items-center gap-1 font-semibold">
                        <UserCog className="h-3.5 w-3.5 text-amber-500" />
                        Who gave us this lead?
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Lead Provider
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedLead.provider_contact_name || "Direct Outreach (No Provider)"}
                    </p>
                    <p className="text-[11px] text-slate-400">Attribution Source: External Referrer</p>
                  </div>

                  {/* 2. Prospect Contact */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 flex items-center gap-1 font-semibold">
                        <User className="h-3.5 w-3.5 text-blue-500" />
                        Who are we selling to?
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                        Prospect Buyer
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedLead.first_name} {selectedLead.last_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {selectedLead.email} • {selectedLead.phone || "No phone"}
                    </p>
                  </div>

                  {/* 3. Company */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 flex items-center gap-1 font-semibold">
                        <Building className="h-3.5 w-3.5 text-slate-500" />
                        Target Organization
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                        Company
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedLead.company_name || selectedLead.company}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Valuation: {formatCurrency(selectedLead.estimated_value, baseCurrency)}
                    </p>
                  </div>

                  {/* 4. Lead Owner */}
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 flex items-center gap-1 font-semibold">
                        <User className="h-3.5 w-3.5 text-emerald-500" />
                        Who owns this internally?
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Lead Owner
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedLead.owner_name || "Unassigned"}
                    </p>
                    <p className="text-[11px] text-slate-400">Internal Account Lead</p>
                  </div>
                </div>
              </div>

              {/* LIFECYCLE PROGRESSION & CONVERSION */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-blue-600" />
                    Lifecycle Progression
                  </h3>
                  <span className="text-xs text-slate-500 capitalize">
                    Current Stage: <strong className="text-slate-900">{selectedLead.status}</strong>
                  </span>
                </div>

                {/* Stepper Pipeline */}
                <div className="flex items-center gap-2">
                  <div
                    className={`flex-1 h-2 rounded-full ${
                      selectedLead.status === "new" ||
                      selectedLead.status === "contacted" ||
                      selectedLead.status === "qualified"
                        ? "bg-blue-600"
                        : "bg-slate-200"
                    }`}
                  />
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <div
                    className={`flex-1 h-2 rounded-full ${
                      selectedLead.status === "contacted" || selectedLead.status === "qualified"
                        ? "bg-blue-600"
                        : "bg-slate-200"
                    }`}
                  />
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <div
                    className={`flex-1 h-2 rounded-full ${
                      selectedLead.status === "qualified" ? "bg-emerald-600" : "bg-slate-200"
                    }`}
                  />
                </div>

                {/* Action Buttons for Progression */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {selectedLead.status === "new" && (
                    <Button
                      size="sm"
                      onClick={() => handleStatusProgression("contacted")}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8"
                    >
                      Mark as Contacted
                    </Button>
                  )}

                  {selectedLead.status === "contacted" && (
                    <Button
                      size="sm"
                      onClick={() => handleStatusProgression("qualified")}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      Mark as Qualified
                    </Button>
                  )}

                  {selectedLead.status !== "lost" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleStatusProgression("lost")}
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-xs h-8"
                    >
                      Mark as Lost
                    </Button>
                  )}

                  {/* IDEMPOTENT CONVERT TO DEAL */}
                  <Button
                    size="sm"
                    onClick={handleConvertLeadToDeal}
                    disabled={converting}
                    className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs h-8 gap-1.5 ml-auto shadow-xs"
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    <span>{converting ? "Converting..." : "Convert to Deal"}</span>
                  </Button>
                </div>
              </div>

              {/* TABS: TIMELINE & ACTIVITIES vs LINKED TASKS */}
              <div>
                <div className="flex items-center border-b border-slate-200 gap-6">
                  <button
                    onClick={() => setDetailTab("timeline")}
                    className={`pb-2.5 text-xs font-semibold transition-colors relative ${
                      detailTab === "timeline"
                        ? "text-blue-600 border-b-2 border-blue-600"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Activity Timeline ({activities.length})
                  </button>
                  <button
                    onClick={() => setDetailTab("tasks")}
                    className={`pb-2.5 text-xs font-semibold transition-colors relative ${
                      detailTab === "tasks"
                        ? "text-blue-600 border-b-2 border-blue-600"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Linked Tasks ({leadTasks.length})
                  </button>
                </div>

                {/* TAB 1: TIMELINE */}
                {detailTab === "timeline" && (
                  <div className="pt-4 space-y-4">
                    {/* Log Activity Form */}
                    <form
                      onSubmit={handleLogActivity}
                      className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">Record Interaction</span>
                        <div className="flex items-center gap-1">
                          {(["call", "meeting", "email", "note"] as ActivityType[]).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setActivityForm({ ...activityForm, type: t })}
                              className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                                activityForm.type === t
                                  ? "bg-slate-900 text-white shadow-2xs"
                                  : "text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                      <Input
                        required
                        value={activityForm.title}
                        onChange={(e) =>
                          setActivityForm({ ...activityForm, title: e.target.value })
                        }
                        placeholder={`Summary of ${activityForm.type} (e.g. Discovery call with stakeholder)...`}
                        className="text-xs h-8 bg-white"
                      />
                      <textarea
                        rows={2}
                        value={activityForm.description}
                        onChange={(e) =>
                          setActivityForm({ ...activityForm, description: e.target.value })
                        }
                        placeholder="Additional notes or key meeting outcomes..."
                        className="w-full text-xs rounded-md border border-slate-200 p-2 bg-white focus:outline-none focus:border-blue-500"
                      />
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={loggingActivity}
                          className="h-7 text-xs"
                        >
                          {loggingActivity ? "Saving..." : "Log Activity"}
                        </Button>
                      </div>
                    </form>

                    {/* Timeline Event List */}
                    {loadingActivities ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        Loading timeline...
                      </div>
                    ) : activities.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        No activity recorded yet.
                      </div>
                    ) : (
                      <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                        {activities.map((act) => (
                          <div key={act.id} className="relative group">
                            <div className="absolute -left-6 top-1 h-4 w-4 rounded-full bg-white border-2 border-blue-600 flex items-center justify-center">
                              <div className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                            </div>
                            <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900">
                                  {act.title}
                                </span>
                                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                  {formatDate(act.created_at, baseTimezone)}
                                </span>
                              </div>
                              {act.description && (
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {act.description}
                                </p>
                              )}
                              <div className="flex items-center gap-2 pt-1 text-[10px] text-slate-400">
                                <span className="capitalize px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-medium">
                                  {act.type.replace("_", " ")}
                                </span>
                                <span>Logged by {act.user_name}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: LINKED TASKS WITH INDEPENDENT ASSIGNEE */}
                {detailTab === "tasks" && (
                  <div className="pt-4 space-y-4">
                    {/* Add Task Form with Independent Task Assignee */}
                    <form
                      onSubmit={handleCreateTaskForLead}
                      className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3"
                    >
                      <h4 className="text-xs font-bold text-slate-800">
                        Schedule Follow-up Task
                      </h4>
                      <Input
                        required
                        value={taskForm.title}
                        onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                        placeholder="Task title (e.g. Prepare tailored pricing proposal)..."
                        className="text-xs h-8 bg-white"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            Due Date
                          </label>
                          <Input
                            type="date"
                            required
                            value={taskForm.due_date}
                            onChange={(e) =>
                              setTaskForm({ ...taskForm, due_date: e.target.value })
                            }
                            className="text-xs h-8 bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            Priority
                          </label>
                          <select
                            value={taskForm.priority}
                            onChange={(e) =>
                              setTaskForm({
                                ...taskForm,
                                priority: e.target.value as TaskPriority,
                              })
                            }
                            className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs focus:outline-none focus:border-blue-500"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                          </select>
                        </div>
                        {/* TASK ASSIGNEE: INDEPENDENT SELECTION */}
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            Task Assignee
                          </label>
                          <select
                            value={taskForm.assigned_to}
                            onChange={(e) =>
                              setTaskForm({ ...taskForm, assigned_to: e.target.value })
                            }
                            className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs focus:outline-none focus:border-blue-500"
                          >
                            <option value="">Select Assignee (Independent)</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.full_name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          size="sm"
                          disabled={creatingTask}
                          className="h-7 text-xs"
                        >
                          {creatingTask ? "Creating..." : "Create Task"}
                        </Button>
                      </div>
                    </form>

                    {/* Task List */}
                    {leadTasks.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        No tasks scheduled for this lead.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {leadTasks.map((t) => (
                          <div
                            key={t.id}
                            className="p-3 bg-white rounded-lg border border-slate-200 flex items-center justify-between gap-3 shadow-2xs"
                          >
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-slate-900">{t.title}</p>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                <span>Due: {formatDate(t.due_date, baseTimezone)}</span>
                                <span>•</span>
                                <span className="font-medium text-slate-700">
                                  Assignee: {t.assignee_name || "Unassigned"}
                                </span>
                              </div>
                            </div>
                            <Badge
                              variant={t.status === "completed" ? "success" : "secondary"}
                              className="text-[10px] capitalize"
                            >
                              {t.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD LEAD MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setShowModal(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto z-10 animate-in slide-in-from-bottom sm:zoom-in-95">
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h2 className="text-base font-bold text-slate-900">Create New Opportunity Lead</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="p-5 sm:p-6 space-y-4">
              {error && (
                <div className="p-3 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg">
                  {error}
                </div>
              )}

              {/* PROSPECT CONTACT SELECTION */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Prospect Contact (Customer Decision Maker)
                </label>
                <select
                  value={formData.prospect_contact_id}
                  onChange={(e) => handleProspectChange(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="">Select Existing Contact or Enter Below</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.first_name} {c.last_name} ({c.company_name || "No Company"})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400">
                  Who we are selling to. Selecting auto-fills company and contact details.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">First Name *</label>
                  <Input
                    required
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    placeholder="Jane"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Last Name *</label>
                  <Input
                    required
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    placeholder="Doe"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Email Address *</label>
                  <Input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="jane@company.com"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Phone</label>
                  <Input
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+1 555 000 1234"
                  />
                </div>
              </div>

              {/* COMPANY LINKAGE */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Company Account</label>
                  <select
                    value={formData.company_id}
                    onChange={(e) => {
                      const co = companies.find((c) => c.id === e.target.value);
                      setFormData({
                        ...formData,
                        company_id: e.target.value,
                        company: co?.name || formData.company,
                      });
                    }}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Select Existing Account</option>
                    {companies.map((co) => (
                      <option key={co.id} value={co.id}>
                        {co.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Company Name *</label>
                  <Input
                    required
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="Acme Corporation"
                  />
                </div>
              </div>

              {/* LEAD PROVIDER vs LEAD OWNER (STRICTLY SEPARATED) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                    <UserCog className="h-3.5 w-3.5 text-amber-500" />
                    Lead Provider (Referrer)
                  </label>
                  <select
                    value={formData.provider_contact_id}
                    onChange={(e) =>
                      setFormData({ ...formData, provider_contact_id: e.target.value })
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Direct / No Provider</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.first_name} {c.last_name} ({c.title || "Contact"})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400">
                    External person who gave/referred this lead.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-emerald-500" />
                    Lead Owner (Internal)
                  </label>
                  <select
                    value={formData.owner_id}
                    onChange={(e) => setFormData({ ...formData, owner_id: e.target.value })}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Select Internal Owner</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400">
                    Workspace team member responsible for lead.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Estimated Value ({baseCurrency})
                  </label>
                  <Input
                    type="number"
                    value={formData.estimated_value}
                    onChange={(e) =>
                      setFormData({ ...formData, estimated_value: Number(e.target.value) })
                    }
                    placeholder="25000"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Lead Source</label>
                  <select
                    value={formData.source}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Qualification Notes</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Key requirements, budget timeline, prospect background..."
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Lead"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
