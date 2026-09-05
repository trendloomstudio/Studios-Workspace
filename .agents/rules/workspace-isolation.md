---
trigger: always_on
---

# Permanent Architectural Constraint: Absolute Multi-Tenant Workspace Isolation

## Core Non-Negotiable Rule
The CRM must permanently enforce strict tenant isolation across every workspace.
- **Workspace A must never interfere with Workspace B, C, or D.**
- **Workspace B must never interfere with Workspace A, C, or D.**
- **Workspace C must never interfere with Workspace A, B, or D.**
- **Workspace D must never interfere with Workspace A, B, or C.**

This applies to **every current and future CRM entity** (Companies, Contacts, Leads, Deals, Tasks, Activities, Profiles / team members, Settings, and any new entities).

---

## Dual-Layer Enforcement Principle

### 1. Application / API Layer
- **Never trust client `workspace_id`**: The server must derive `workspace_id` from the authenticated user's session profile (`getWorkspaceIdFromClient(supabase)`). Client-supplied `workspace_id` is never authoritative.
- **Mandatory Foreign ID Validation**: Every API route and server action must validate that referenced entities (`company_id`, `contact_id`, `owner_id`, `assigned_to`, `related_to_id`, `lead_id`, etc.) belong to that same `workspace_id`. Cross-workspace references must be rejected with HTTP 403 or HTTP 404.
- **Explicit Scoping**: All SELECT, UPDATE, PATCH, and DELETE operations must explicitly scope queries by `workspace_id`.

### 2. Database / PostgreSQL RLS Layer
- **Row-Level Security Active**: Every tenant table must have `ROW LEVEL SECURITY` enabled and enforced.
- **`current_workspace_id()` Enforcement**: Policies must scope tenant records to `workspace_id = current_workspace_id()`.
- **API Bypass Defense**: Even if direct SQL or REST endpoints are called using a user's JWT token, the database engine must ensure other workspaces' records are completely invisible (0 rows returned) and cross-workspace writes are blocked.

---

## Mandatory Requirement for Future Development
**No new table, API endpoint, server action, background operation, import, export, search, reporting query, or relationship may be introduced without workspace isolation.**

Every new CRM feature must answer:
> *"Which workspace does this request belong to, and how is that workspace enforced at the database level?"*

If that answer is not explicit and verified, the feature is not production-ready.
