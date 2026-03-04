# Phase 2: Data Engine & Automation

**Objective:** Build a reliable, scalable engine that handles data acquisition from the Apple App Store and Google Play Store without blocking user requests, overwhelming 3rd-party APIs, or causing timeouts.

---

## 1. Design Decisions & Architecture
*   **Search vs. Direct ID:** **Global Search API Integration**.
    *   *Why?* Users do not know the `bundleId` of their competitors' Android apps. We will build a unified `/api/search?q=query` endpoint that queries both the iTunes Search API and the `google-play-scraper.search()` method simultaneously. The UI will merge these results into a single clickable list showing the App Name, Icon, and Developer.
*   **Asynchronous Scraping:** **Serverless Message Queuing**.
    *   *Why?* Vercel Serverless Functions have a maximum execution timeout (e.g., 10 seconds on the Hobby tier, 60s on Pro). Scraping 10,000 reviews across 10 global regions for a major app *will* exceed this limit. We CANNOT scrape synchronously while the user stares at a loading spinner.
    *   *Solution:* We will use **Inngest** or **Upstash QStash**. When a user requests to track an app, we instantly return a "Scrape Started" success message, and push a job to the queue.
*   **Data Deduplication:** **Composite Indexing**.
    *   *Why?* If an app has 5,000 reviews, and we run a daily background scrape to catch new reviews, we only want to insert the *new* ones. We will utilize an `UPSERT` operation in Postgres based on a UNIQUE constraint combining the `app_id` and the review's original platform ID.

---

## 2. Database Setup (Supabase PostgreSQL Schema)
We must expand the database to hold massive amounts of raw text efficiently.

### Table: `reviews`
Stores the raw, scraped review data permanently.
*   `internal_id` (UUID, Primary Key)
*   `app_id` (UUID, Foreign Key -> tracked_apps.id)
*   `platform_review_id` (Text) - The unique ID assigned by Apple/Google to this specific review.
*   `author_name` (Text)
*   `rating` (Integer 1-5)
*   `title` (Text, nullable)
*   `content` (Text)
*   `version` (Text, nullable)
*   `app_store_country` (Text)
*   `review_date` (Timestamp)
*   **Constraint:** `UNIQUE(app_id, platform_review_id)` - Prevents inserting the exact same review twice during automated daily scrapes.

---

## 3. Required Packages (Dependencies)
To execute Phase 2, we will integrate these specific packages into our backend:

*   **Scraping Logic:**
    *   `google-play-scraper` (The unofficial API wrapper for Android, using the `.default` import as discovered during prototyping).
    *   *Note: Apple scraping will be done natively via Node's `fetch` API against the public iTunes RSS feed.*
*   **Queueing & Background Jobs:**
    *   `inngest` (Highly recommended platform for writing complex, reliable background step-functions directly in Next.js without managing separate worker servers).
*   **Data Validation:**
    *   `zod` (A TypeScript-first schema declaration library. Crucial for validating the incoming JSON payloads from the unreliable App Store APIs before blindly inserting them into our strict SQL database).

---

## Exit Criteria for Phase 2
*   [ ] User can search for "Spotify" and select either the iOS or Android version from a visual dropdown.
*   [ ] Selecting an app triggers a background Inngest job that safely scrapes reviews over several minutes.
*   [ ] The `reviews` table in Supabase successfully populates with thousands of rows without duplicates.
*   [ ] The UI updates to visually indicate when initial data ingestion is complete.
