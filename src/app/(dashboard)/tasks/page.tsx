import { getTasks, getCurrentWorkspace, getLeads, getWorkspaceMembers } from "@/lib/data-service";
import { TasksView } from "./tasks-view";

export const metadata = {
  title: "Tasks & Deliverables | Studios Workspace",
  description: "Track action items, follow-ups, and sales tasks",
};

export default async function TasksPage() {
  const [tasks, workspace, leads, members] = await Promise.all([
    getTasks(),
    getCurrentWorkspace(),
    getLeads(),
    getWorkspaceMembers(),
  ]);
  return (
    <TasksView
      initialTasks={tasks}
      leads={leads}
      members={members}
      baseTimezone={workspace?.timezone || "UTC"}
    />
  );
}
