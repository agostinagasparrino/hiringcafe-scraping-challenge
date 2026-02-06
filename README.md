# Avature ATS – Multi-Site Job Scraper

## 🚀 Overview
This project implements a high-performance, scalable job scraper specifically engineered for career portals powered by the **Avature Applicant Tracking System (ATS)**. 

The architecture intentionally avoids the overhead of browser automation (e.g., Selenium/Playwright) in favor of **endpoint reverse-engineering**. This decision enables linear scalability and high-throughput data extraction while maintaining a minimal infrastructure footprint.

---

## 🔍 Discovery Strategy & Footprinting
To maximize **Coverage**—the primary success metric—a systematic discovery process was employed:

* **Advanced Google Dorking:** Leveraging search operators (e.g., `site:avature.net/careers`) to identify isolated subdomains and recurring URL patterns.
* **Structural Validation:** Discovered domains are programmatically validated by detecting Avature's signature structural endpoints (e.g., `/SearchJobs`) before inventory inclusion.
* **Data-Driven Architecture:** Targets are managed via `avature_sites.json`, decoupling the discovery layer from the execution engine to allow for seamless expansion.

---

## 🛠️ Engineering Logic & Senior-Level Design

### 1. Endpoint Reverse-Engineering (Efficiency & Speed)
Instead of fragile DOM-crawling for pagination links, the scraper interfaces directly with the underlying search query parameters:
* `jobRecordsPerPage` & `jobOffset`
By bypassing the UI layer, the system achieves **O(1) access to any result page**, drastically reducing network latency and avoiding the non-deterministic failures associated with heavy frontend rendering.

### 2. DOM Resilience & Heuristic Extraction
To mitigate the risk of tenant-specific HTML variations (a common challenge in multi-site scraping), the engine implements **Structural Robustness**:
* **Prioritized Selector Fallbacks:** Uses an array of selectors to ensure data recovery even when CSS classes differ between companies.
* **Context-Aware Label Matching:** For metadata like *Location* or *Job ID*, the scraper scans for textual labels rather than hardcoded DOM paths. This ensures the scraper remains functional even if the portal undergoes a UI redesign.

### 3. The `dk_selector` Mechanism
A critical challenge in scraping Avature is the use of dynamic identifiers. The `dk_selector` (Data Key Selector) is the engine's solution for **Relational Data Mapping**:
* **The Problem:** Avature portals are highly customizable; "Location" might be stored under `id="field_123"` on one site and `id="field_abc"` on another.
* **The Solution:** The `dk_selector` logic scans the DOM for text labels, identifies the associated unique key for that specific tenant, and then extracts the corresponding value. This makes the scraper **tenant-agnostic**, ensuring data recovery even when CSS classes or IDs differ between companies.

### 4. Controlled Throttling & Execution Flow
The codebase implements a strategic delay to ensure process stability using:
`await new Promise(r => setTimeout(r, 500));`
* **Anti-Bot Mitigation:** A 500ms "breathing room" prevents triggering 429 (Too Many Requests) errors and IP blacklisting.
* **Server Politeness:** Maintains a low-impact profile on the target's infrastructure.
* **Deterministic Sequencing:** Prevents race conditions during asynchronous fetch operations, ensuring logs and data remain synchronized.

### 5. Horizontal Scalability & Statelessness
The scraper is designed with **Horizontal Scalability** in mind:
* **Stateless Execution:** Each site crawl is treated as an independent task.
* **Concurrency-Ready:** The decoupled logic allows the scraper to be easily integrated into a distributed worker system (e.g., AWS Lambda, Kubernetes Jobs) to process hundreds of sites in parallel.
* **Dynamic Depth Detection:** Total volume is determined at runtime via pagination summaries, ensuring optimal crawl termination without hardcoded limits.

### 6. Data Integrity & Sanitization Pipeline
A robust post-processing pipeline ensures "analysis-ready" output:
* **Entity Normalization:** Bulk decoding of HTML entities and encoding edge cases.
* **Sanitization:** Aggressive noise reduction (removal of emojis, non-semantic symbols) and whitespace normalization to maintain high-quality data for downstream NLP or ML tasks.

---

## 📊 Extracted Fields
| Field | Description |
| :--- | :--- |
| **Job Title** | Sanitized position name. |
| **Description** | Full-text content, stripped of HTML tags and boilerplate noise. |
| **Location** | Standardized location string based on dynamic label matching. |
| **Date Posted** | Extracted via heuristic patterns when available. |
| **Application URL** | Direct, absolute link to the specific job posting. |
| **Metadata** | Includes `page_number`, `rank`, and ISO `fetch_datetime` for auditing. |

---

## 💻 Tech Stack
* **Node.js (ES Modules):** Optimized for non-blocking I/O operations.
* **Cheerio:** Lightweight and fast server-side HTML parsing.
* **Native Fetch API:** Standardized HTTP client for a zero-dependency footprint.

---

## ⚙️ Setup & Execution
1.  **Install dependencies:**
    ```bash
    npm install
    ```
2.  **Run the scraper:**
    ```bash
    npm start
    ```

---

## ⚠️ Limitations & Future Roadmap
* **JSON API Prioritization:** Future versions could auto-detect if a tenant exposes a native JSON API for even cleaner data ingestion.
* **Fault Tolerance:** Integration of proxy rotation and retry-backoff strategies for enterprise-grade bypass of rate limits.
* **Automated Discovery:** Implementing a crawler to automatically find and validate new Avature subdomains in real-time.

---

## ⏱️ Time Spent
Approximately **8-10 hours**, including deep-dive research into Avature's internal routing, implementation of the heuristic engine, and data validation.