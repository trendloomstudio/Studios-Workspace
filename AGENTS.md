<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Absolute Multi-Tenant Workspace Isolation (Permanent Architectural Rule)

The CRM enforces strict tenant isolation across every workspace.
- **Workspace A must never interfere with Workspace B, C, or D.**
- **Workspace B must never interfere with Workspace A, C, or D.**
- **Workspace C must never interfere with Workspace A, B, or D.**
- **Workspace D must never interfere with Workspace A, B, or C.**

This rule is non-negotiable and applies to **every current and future CRM entity** (Companies, Contacts, Leads, Deals, Tasks, Activities, Profiles / team members, Settings, etc.).

### Dual-Layer Security Model
1. **Application/API Layer**:
   - Workspace context is always derived server-side from the authenticated user's session profile (`getWorkspaceIdFromClient(supabase)`).
   - Client-provided `workspace_id` is NEVER trusted or treated as authoritative.
   - Cross-workspace foreign IDs (`company_id`, `contact_id`, `owner_id`, `assigned_to`, `related_to_id`, `lead_id`) are actively validated and rejected with HTTP 403 / 404.
2. **PostgreSQL / RLS Layer**:
   - Every tenant table has Row-Level Security enabled and enforced.
   - Policies scope tenant access to `workspace_id = current_workspace_id()`. Direct database queries bypassing the API layer are constrained at the PostgreSQL engine level.

### Rule for Future Development
No new table, API endpoint, server action, background operation, import, export, search, reporting query, or relationship may be introduced without explicit workspace isolation.
Every new feature must answer:
> *"Which workspace does this request belong to, and how is that workspace enforced at the database level?"*
