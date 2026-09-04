"use client";

import { useState } from "react";
import { Task, TaskPriority, TaskStatus, Lead, WorkspaceMember } from "@/types/crm";
import { formatDate } from "@/lib/utils";
import {
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  Briefcase,
  X,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function TasksView({
  initialTasks,
  leads = [],
  members = [],
  baseTimezone = "UTC",
}: {
  initialTasks: Task[];
  leads?: Lead[];
  members?: WorkspaceMember[];
  baseTimezone?: string;
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lazy initialize state to keep render pure
  const [formData, setFormData] = useState(() => ({
    title: "",
    description: "",
    due_date: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    priority: "medium" as TaskPriority,
    related_to_id: "",
    assigned_to: "",
  }));

  const toggleTaskStatus = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextStatus: TaskStatus =
          t.status === "completed" ? "pending" : "completed";
        fetch("/api/tasks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: taskId, status: nextStatus }),
        }).catch(() => {});
        return { ...t, status: nextStatus };
      })
    );
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const linkedLead = leads.find((l) => l.id === formData.related_to_id);
      const payload = {
        title: formData.title,
        description: formData.description || null,
        due_date: formData.due_date ? new Date(`${formData.due_date}T00:00:00`).toISOString() : null,
        priority: formData.priority,
        status: "pending",
        related_to_type: formData.related_to_id ? "lead" : null,
        related_to_id: formData.related_to_id || null,
        related_to_title: linkedLead ? `${linkedLead.first_name} ${linkedLead.last_name}` : null,
        assigned_to: formData.assigned_to || null,
      };
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || "Failed to create task");
      }
      const resJson = await res.json();
      const created = resJson.task as Task;
      const assignee = members.find((m) => m.id === created.assigned_to);
      setTasks((prev) => [
        {
          ...created,
          related_to_title: linkedLead ? `${linkedLead.first_name} ${linkedLead.last_name}` : undefined,
          assignee_name: assignee?.full_name,
        },
        ...prev,
      ]);
      setShowModal(false);
      setFormData({
        title: "",
        description: "",
        due_date: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
        priority: "medium",
        related_to_id: "",
        assigned_to: "",
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setSaving(false);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === "all") return true;
    return t.status === statusFilter;
  });

  const getPriorityBadge = (priority: TaskPriority) => {
    switch (priority) {
      case "urgent":
        return (
          <Badge variant="destructive" className="gap-1 uppercase text-[10px]">
            <AlertTriangle className="h-3 w-3" /> Urgent
          </Badge>
        );
      case "high":
        return <Badge variant="warning" className="uppercase text-[10px]">High</Badge>;
      case "medium":
        return <Badge variant="default" className="uppercase text-[10px]">Medium</Badge>;
      case "low":
        return <Badge variant="secondary" className="uppercase text-[10px]">Low</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Tasks & Action Items
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organize sales follow-ups, contract reviews, and client deliverables.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)} className="gap-2 shadow-xs w-full sm:w-auto h-9">
          <Plus className="h-4 w-4" />
          <span>New Task</span>
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1.5 border-b border-slate-200 touch-pan-x no-scrollbar">
        {["all", "pending", "in_progress", "completed"].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all shrink-0 ${
              statusFilter === st
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {st.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <Card className="py-12 text-center text-slate-400 text-xs shadow-2xs border border-slate-200">
            No tasks found in this view.
          </Card>
        ) : (
          filteredTasks.map((task) => (
            <Card
              key={task.id}
              className={`p-3.5 sm:p-4 shadow-2xs transition-all hover:border-slate-300 border border-slate-200 ${
                task.status === "completed" ? "bg-slate-50/70 opacity-75" : "bg-white"
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleTaskStatus(task.id)}
                  className="p-1 -ml-1 text-slate-400 hover:text-blue-600 transition shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg"
                  aria-label={
                    task.status === "completed"
                      ? "Mark task incomplete"
                      : "Mark task completed"
                  }
                >
                  {task.status === "completed" ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 fill-emerald-100" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                    <span
                      className={`text-xs sm:text-sm font-semibold ${
                        task.status === "completed"
                          ? "line-through text-slate-400"
                          : "text-slate-900"
                      }`}
                    >
                      {task.title}
                    </span>
                    <div className="self-start sm:self-auto">
                      {getPriorityBadge(task.priority)}
                    </div>
                  </div>

                  {task.description && (
                    <p className="text-xs text-slate-500">{task.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-400 pt-1">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>Due {formatDate(task.due_date, baseTimezone)}</span>
                    </div>
                    {task.related_to_title && (
                      <div className="flex items-center gap-1 text-slate-600">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[150px]">{task.related_to_title}</span>
                      </div>
                    )}
                    {task.assignee_name && (
                      <div className="flex items-center gap-1 text-slate-600">
                        <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="whitespace-nowrap">{task.assignee_name}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Create Task Responsive Modal / Bottom Sheet */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setShowModal(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto z-10 animate-in slide-in-from-bottom sm:zoom-in-95">
            {/* Grab Handle for mobile */}
            <div className="sm:hidden flex justify-center pt-3 pb-1">
              <div className="h-1 w-10 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h2 className="text-base font-bold text-slate-900">Create Task</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="p-5 sm:p-6 space-y-4">
              {error && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Task Title *</label>
                <Input
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Follow up on Enterprise agreement redlines"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Details, link to document, or action notes..."
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Priority Level</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as TaskPriority })}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                  >
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Due Date</label>
                  <Input
                    type="date"
                    required
                    value={formData.due_date}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Linked Lead</label>
                <select
                  value={formData.related_to_id}
                  onChange={(e) => setFormData({ ...formData, related_to_id: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="">No linked lead</option>
                  {leads.map((ld) => (
                    <option key={ld.id} value={ld.id}>
                      {ld.first_name} {ld.last_name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400">
                  Optionally link this task to a lead.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Assignee</label>
                <select
                  value={formData.assigned_to}
                  onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Task"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
