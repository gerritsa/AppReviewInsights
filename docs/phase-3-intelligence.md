# Phase 3: Intelligence & Monetization

**Objective:** Transform raw, scraped review data into valuable AI-driven insights, and implement the Stripe payment gateways to seamlessly generate revenue from users without managing our own payment infrastructure.

---

## 1. Design Decisions & Architecture
*   **LLM Integration:** **OpenAI (`gpt-4o-mini`) via Vercel AI SDK**.
    *   *Why?* The Vercel AI SDK allows us to stream structured JSON responses directly from the LLM back to our Next.js frontend, creating a fast, "typing" effect that visually engages the user. `gpt-4o-mini` is extremely cheap but more than capable of summarizing app reviews accurately.
    *   *Prompt Engine:* We will fetch the 500 most recent, lowest-rated reviews from our Supabase database, concatenate them into a single string (within the context window limits), and instruct the LLM to output a strict JSON structure containing `strengths`, `weaknesses`, and `opportunities`.
*   **Payment Infrastructure:** **Stripe Checkout Webhooks**.
    *   *Why?* We cannot rely on the user keeping their browser tab open while a payment processes and the AI generates a report (which can take 15-30 seconds). 
    *   *Architecture:* 
        1. User clicks "Buy Report". Next.js creates a Stripe Checkout Session and redirects them.
        2. User pays on Stripe.
        3. Stripe fires an asynchronous Webhook back to our `/api/webhooks/stripe` endpoint.
        4. Our webhook handler verifies the signature, triggers the Inngest AI Generation Job, and sends the user a "Report Ready" email.

---

## 2. Database Setup (Supabase PostgreSQL Schema)
We need tables to track payment statuses and store the final, expensive AI-generated text so users can access it repeatedly without us paying OpenAI again.

### Table: `ai_reports`
Stores the generated intelligence.
*   `id` (UUID, Primary Key)
*   `app_id` (UUID, Foreign Key -> tracked_apps.id)
*   `workspace_id` (UUID, Foreign Key -> workspaces.id)
*   `status` (Enum: 'pending', 'processing', 'completed', 'failed')
*   `strengths` (JSONB) - e.g., `["Beautiful UI", "Fast performance"]`
*   `weaknesses` (JSONB) - e.g., `["Constant crashing on login", "Expensive"]`
*   `market_gap_opportunities` (JSONB) - Paragraph text analyzing the weaknesses.
*   `stripe_checkout_id` (Text, Unique, nullable) - To correlate payments to reports.
*   `created_at` (Timestamp)
*   **RLS Policy:** Users can only `SELECT` reports where `workspace_id = auth.users' workspace`.

---

## 3. Required Packages (Dependencies)
To execute the Intelligence & Monetization phase, we will install the following:

*   **Artificial Intelligence:**
    *   `ai` (The core Vercel AI SDK).
    *   `@ai-sdk/openai` (The official OpenAI provider wrapper).
*   **Payments & Communication:**
    *   `stripe` (The official server-side Node SDK for validating webhooks and checking subscription statuses).
    *   `resend` or `@sendgrid/mail` (For dispatching beautiful HTML emails to users when their report finishes).
*   **Data Visualization (Dashboard):**
    *   `recharts` or `tremor` (React component libraries for rendering beautiful line charts showing an app's historical star rating over time).

---

## Exit Criteria for Phase 3
*   [ ] A user can click "Generate One-Time Report ($39.99)" and complete a test payment via Stripe.
*   [ ] The Next.js Stripe Webhook endpoint securely verifies the payment signature.
*   [ ] The application successfully sends the stored review batch to OpenAI, receives a structured JSON summary, and saves it to the `ai_reports` table.
*   [ ] The user receives an automated email linking them back to the newly populated Dashboard summarizing their competitor.
