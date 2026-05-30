# Arc 🔮

> An Advanced AI-Driven Multi-Agent Academic, Wellness & Career Ecosystem

Arc is a state-of-the-art academic productivity and career-alignment platform. Built for modern students, educators, and recruiters, Arc acts as an autonomous virtual operating system that maps cognitive traits, dynamically schedules study workflows, protects student wellness, and surfaces career opportunities.

Rather than being a static dashboard, Arc is driven by a **LangGraph-powered multi-agent swarm** that runs behind the scenes, continually updating state, optimizing calendar blocks, and drafting personalized career match vectors.

---

## 🚀 Architectural Overview

Arc is split into a highly responsive, real-time frontend app and an asynchronous, agentic backend:

```mermaid
graph TD
    User([Student/User]) -->|Interacts| FE[Next.js 14 Frontend]
    FE -->|Real-time WS / HTTP| BE[FastAPI Backend]
    
    subgraph FastAPI Orchestrator
        BE -->|State Graph| LG[LangGraph Swarm]
        LG -->|SM-2 Scheduling| SA[Study Agent]
        LG -->|Eisenhower Allocation| FA[Flow Agent]
        LG -->|Cognitive Load / Rest| WA[Wellness Agent]
        LG -->|Firecrawl Scraping| OA[Opportunity Agent]
        LG -->|OpenAlex Indexing| RA[Research Agent]
    end
    
    BE -->|Task Caching| Redis[(Redis State Store)]
    BE -->|Database & Realtime| Supabase[(Supabase PostgreSQL)]
    FE -->|Direct Client Sync| Supabase
```

### Core Technology Stack

1. **Frontend (`arc-app`):**
   - Next.js 14 (App Router, Server Components)
   - TypeScript & TailwindCSS
   - Lucide React (Icons) & Radix UI (Primitives)
   - Supabase Client-side Auth & Subscription Listeners

2. **Backend Server (`backend`):**
   - FastAPI (Asynchronous lifecycle)
   - LangGraph & LangChain (Orchestrator state graphs & conditional routing)
   - Redis (Student state caching & memory)
   - APScheduler (Hourly wellness monitors & weekly crawlers)
   - WebSocket manager (Realtime notifications)

3. **Database Layer:**
   - Supabase / PostgreSQL (Realtime enabled, Row-Level Security)

---

## 🧠 The Agentic Swarm

At the core of Arc are autonomous LLM agents specialized in different parts of a student's academic and professional journey:

| Agent | Icon | Functionality | Primary Trigger |
| :--- | :---: | :--- | :--- |
| **Study Agent** | 📚 | Generates SM-2 flashcard decks, concept notes, and study guides. | `study_check` |
| **Flow Agent** | 🎯 | Dynamically parses study blocks, inserts them in the planner, and adjusts priorities. | `planner` |
| **Wellness Agent** | 🧘 | Analyzes daily workload, predicts burnout risk, and forces rest blocks. | `wellness_check` |
| **Opportunities Agent**| 🔭 | Scrapes fellowship/internship portals and calculates match scores. | `opportunity` |
| **Research Agent** | 🔬 | Queries OpenAlex for paper suggestions and visualizes research pathways. | `research` |
| **Goal Agent** | 📈 | Maps long-term targets (e.g. "Get into ML lab") into weekly actionable steps. | `goal_check` |

---

## 🛠️ Local Development & Quickstart

To run the entire Arc platform locally, follow these steps:

### Prerequisites
- Node.js &nbsp;`>= 20.x`
- Python &nbsp;`>= 3.10`
- Redis server running locally (or remote endpoint)

---

### 1. Set Up the Database (Supabase)
1. Initialize a Supabase project.
2. Run the SQL migration scripts in order from the `supabase/migrations/` directory:
   - `001_initial_schema.sql` (Creates profiles, tasks, and core structures)
   - `002_supplementary_schema.sql` (Initializes scheduled study blocks, orbit signals, etc.)
   - `003_new_roles_and_signals.sql` (Configures real-time database broadcast triggers)

---

### 2. Run the Backend (`backend/`)
```bash
cd backend

# Create and activate environment
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment secrets
cp .env.example .env
# Edit .env and enter your credentials (Supabase URL/Key, OpenAI Key, Redis URL)

# Start the uvicorn development server
uvicorn main:app --reload --port 8000
```
API Documentation will be live at `http://localhost:8000/docs`.

---

### 3. Run the Frontend (`arc-app/`)
```bash
cd arc-app

# Install package dependencies
npm install

# Configure environment secrets
cp .env.local.example .env.local
# Edit .env.local with Supabase Client credentials

# Start Next.js development server
npm run dev
```
Open `http://localhost:3000` to interact with the web interface.

---

## 🛡️ Production & Security Safeguards
- **Row-Level Security (RLS):** All user tables in Supabase enforce strict RLS policies ensuring students can only view or modify their own data.
- **Production Middleware Gate:** Safe cookie-bypasses are exclusively gated behind development nodes. In production, only verified Supabase JWTs grant router access.
- **Context Capping:** Live API routes utilize smart slicing to maintain prompt token budgets and safeguard against long-context token leakage.
