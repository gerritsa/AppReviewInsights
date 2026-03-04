# Phase 1: Foundation & Infrastructure

**Objective:** Establish a robust, scalable architecture capable of supporting user accounts, permanent data storage, and a modern, premium user interface.

---

## 1. Design Decisions & Architecture
*   **Framework Selection:** **Next.js 14 (App Router)**.
    *   *Why?* It provides a unified codebase for both the React frontend and the Node.js API backend. It offers Server-Side Rendering (SSR) which is crucial for SEO on our marketing landing pages, and React Server Components (RSC) which allow us to fetch database data directly on the server without shipping heavy Javascript to the client.
*   **UI/UX Strategy:** **Tailwind CSS + Shadcn UI**.
    *   *Why?* We need to move from our simple "glassmorphism" CSS file to a maintainable design system. Tailwind allows rapid styling via utility classes. Shadcn UI provides unstyled, accessible React components (Dropdowns, Modals, Tables) that we own the code for, allowing us to easily customize them to look "premium" and trustworthy for B2B customers.
*   **Authentication & Database:** **Supabase**.
    *   *Why?* It provides a fully managed PostgreSQL database out of the box, along with built-in Authentication (handling secure password hashing, magic links, and OAuth). Using `@supabase/ssr`, we can securely manage user sessions within Next.js Server Components.

---

## 2. Database Setup (Supabase PostgreSQL Schema)
We will leverage strict relational data modeling and Row Level Security (RLS) to ensure users can only see their purchased reports or their workspace data.

### Table: `users`
Managed automatically by Supabase Auth (stores email, encrypted password, created_at).

### Table: `workspaces` (For Pro Tier)
Allows users to group their tracked apps, paving the way for team collaboration in the future.
*   `id` (UUID, Primary Key)
*   `name` (Text)
*   `owner_id` (UUID, Foreign Key -> users.id)
*   `created_at` (Timestamp)

### Table: `tracked_apps`
A registry of which specific applications are being monitored.
*   `id` (UUID, Primary Key)
*   `store` (Enum: 'apple' | 'google')
*   `app_internal_id` (Text) - e.g., '6499510249' or 'com.whatsapp'
*   `name` (Text)
*   `icon_url` (Text)
*   `created_at` (Timestamp)

### Table: `workspace_apps` (Junction Table)
Links which workspaces are tracking which apps (Many-to-Many).
*   `workspace_id` (UUID, Foreign Key)
*   `app_id` (UUID, Foreign Key -> tracked_apps.id)

---

## 3. Required Packages (Dependencies)
To execute Phase 1, we will install the following specific NPM packages in the `/dashboard` directory:

*   **Core Framework:** `next`, `react`, `react-dom`
*   **Database & Auth:** 
    *   `@supabase/supabase-js` (The core client)
    *   `@supabase/ssr` (Tools for managing auth cookies in Next.js Server Components)
*   **Styling & UI:**
    *   `tailwindcss`, `postcss`, `autoprefixer`
    *   `lucide-react` (For beautiful, consistent SVG icons)
    *   `clsx`, `tailwind-merge` (Utility libraries required by Shadcn to merge dynamic Tailwind CSS classes)
    *   Radix UI primitives (as needed, installed via shadcn CLI for accessible dropdowns/modals)

---

## Exit Criteria for Phase 1
*   [ ] Next.js app is physically deployed to a staging environment (Vercel).
*   [ ] User authentication (Sign Up, Login, Logout) is securely functioning.
*   [ ] The PostgreSQL database schema is live in Supabase and RLS policies prevent unauthorized access.
*   [ ] The core authenticated dashboard layout (Sidebar, Header, Empty States) matches the premium design language.
