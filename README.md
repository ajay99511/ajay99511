<div align="center">

# Ajay Elika · AI Systems & Full-Stack Engineer

**Local-first AI agents, offline-first mobile and desktop apps, and full-stack systems that hold up in production.**

[![GitHub followers](https://img.shields.io/github/followers/ajay99511?style=for-the-badge&logo=github&color=7C3AED&labelColor=090D1F)](https://github.com/ajay99511)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-38BDF8?style=for-the-badge&logo=linkedin&labelColor=090D1F)](https://www.linkedin.com/in/ajay-elika/)
[![Portfolio](https://img.shields.io/badge/Portfolio-ajayelika.cc-F43F5E?style=for-the-badge&logo=vercel&labelColor=090D1F)](https://ajayelika.cc/)
[![Email](https://img.shields.io/badge/Email-Contact_Me-A855F7?style=for-the-badge&logo=gmail&labelColor=090D1F)](mailto:ajayelika9010@gmail.com)

</div>

### `01. ABOUT`

CS graduate and software engineer focused on **LLM systems**, **autonomous agents** and **resilient full-stack architecture**. I care less about calling an API and more about how models work under the hood, how they're orchestrated, and how they behave in production.

- 🤖 **AI & agents:** [PAW](https://github.com/ajay99511/PAW), a local-first multi-agent assistant, and [Agentic Cinema](https://github.com/ajay99511/agent-cinema), a Gemini agent over ClickHouse via MCP
- 📱 **Mobile & desktop:** [FastBeat](https://github.com/ajay99511/FastBeat) (Kotlin/Media3), [Chronos](https://github.com/ajay99511/chronos_planner), [DayVault](https://github.com/ajay99511/DayVault), [Universal Remote](https://github.com/ajay99511/remoteControl) (Flutter)
- ☁️ **Full-stack & cloud:** [FilmRave](https://github.com/ajay99511/Film_Rave) (NestJS · Prisma · Cloud Run), Next.js 16
- 🔐 **Security & quality:** AES-256-GCM, TLS TOFU pinning, Postgres RLS, Architecture Decision Records

<div align="center">

### `02. AI, AGENTS & ML`

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://github.com/ajay99511/PAW">
        <img src="./assets/cards/paw.svg" alt="PAW: local-first multi-agent assistant (FastAPI, LiteLLM, Qdrant, Ollama, Tauri)" width="100%" />
      </a>
    </td>
    <td width="50%" align="center">
      <a href="https://github.com/ajay99511/agent-cinema">
        <img src="./assets/cards/agent-cinema.svg" alt="Agentic Cinema: screenplay analysis agent (Gemini ADK, ClickHouse MCP, Cloud Run)" width="100%" />
      </a>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="https://github.com/ajay99511/dtriage">
        <img src="./assets/cards/dtriage.svg" alt="dtriage: Rust downloads triage daemon with optional LLM suggestions" width="100%" />
      </a>
    </td>
    <td width="50%" align="center">
      <a href="https://github.com/ajay99511/DL_Algorithms">
        <img src="./assets/cards/dl-algorithms.svg" alt="DL_Algorithms: deep learning from scratch in NumPy" width="100%" />
      </a>
    </td>
  </tr>
</table>

### `03. MOBILE & DESKTOP PRODUCTS`

<table>
  <tr>
    <td width="33%" align="center">
      <a href="https://github.com/ajay99511/FastBeat">
        <img src="./assets/cards/fastbeat.svg" alt="FastBeat: offline Android media player (Kotlin, Compose, Media3)" width="100%" />
      </a>
    </td>
    <td width="33%" align="center">
      <a href="https://github.com/ajay99511/chronos_planner">
        <img src="./assets/cards/chronos-planner.svg" alt="Chronos Planner: energy-aware time manager (Flutter, Drift)" width="100%" />
      </a>
    </td>
    <td width="33%" align="center">
      <a href="https://github.com/ajay99511/DayVault">
        <img src="./assets/cards/dayvault.svg" alt="DayVault: local-first encrypted journal (Flutter, AES-256-GCM)" width="100%" />
      </a>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <a href="https://github.com/ajay99511/remoteControl">
        <img src="./assets/cards/universal-remote.svg" alt="Universal Remote: Wi-Fi smart-TV controller (Flutter, mDNS/SSDP)" width="100%" />
      </a>
    </td>
    <td width="33%" align="center">
      <a href="https://github.com/ajay99511/Film_Rave">
        <img src="./assets/cards/filmrave.svg" alt="FilmRave: movie circles (Flutter, Next.js, NestJS, Cloud Run)" width="100%" />
      </a>
    </td>
    <td width="33%" align="center">
      <a href="https://github.com/ajay99511/md_doc_viewer">
        <img src="./assets/cards/md-explorer.svg" alt="MD Explorer: Markdown library and reader (Flutter)" width="100%" />
      </a>
    </td>
  </tr>
</table>

### `04. FULL-STACK WEB`

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://github.com/ajay99511/portifolio">
        <img src="./assets/cards/portifolio.svg" alt="Engineering Portfolio (Next.js 16, React 19, Tailwind v4)" width="100%" />
      </a>
    </td>
    <td width="50%" align="center">
      <a href="https://github.com/ajay99511/RepoPulse">
        <img src="./assets/cards/repopulse.svg" alt="RepoPulse: GitHub repository dashboard (Next.js, NextAuth)" width="100%" />
      </a>
    </td>
  </tr>
</table>

</div>

### `05. ARCHITECTURE & DESIGN PATTERNS`

> Original work only; upstream forks are excluded. Projects marked *private* aren't public yet.

| Project | Domain | Tech Stack | Architecture | Key Design Patterns |
|---|---|---|---|---|
| [**PAW**](https://github.com/ajay99511/PAW) | AI Agents | FastAPI · LiteLLM · Qdrant · Ollama · SQLite · Tauri + React | Local-First Multi-Agent Assistant | Agent Crew Pipeline, Layered Memory, Model Gateway, Token-Authed API |
| [**Agentic Cinema**](https://github.com/ajay99511/agent-cinema) | AI Agents | Gemini (Vertex ADK) · ClickHouse · MCP · Cloud Run | Agent + Analytical DB over MCP | SQL-Grounded Numbers (LLM writes prose only), Hierarchical Retrieval Tree |
| [**dtriage**](https://github.com/ajay99511/dtriage) | Developer Tool | Rust · SQLite · OS Keyring | Local Background Daemon + CLI | Dry-Run by Default, Hash-Based Dedupe, Rules + Optional LLM |
| [**FastBeat**](https://github.com/ajay99511/FastBeat) | Android Media | Kotlin 2.2 · Jetpack Compose · Media3 · Room · Hilt | MVVM + Clean Architecture | Repository, Hilt DI, Unidirectional Data Flow (`StateFlow`), Baseline Profiles |
| [**Chronos Planner**](https://github.com/ajay99511/chronos_planner) | Mobile & Desktop | Flutter 3 · Dart · Provider · Drift (SQLite) | Clean Architecture (`core/data/domain/providers/ui`) | Repository + DAO (Drift), 21 ADRs, Compile-time Demo Mode |
| [**DayVault**](https://github.com/ajay99511/DayVault) | Mobile & Desktop | Flutter 3 · Riverpod 3 · Freezed · ObjectBox · PointyCastle | Feature-Layered, Local-First Encrypted Store | AES-256-GCM, PBKDF2 (100k) PIN Keys, Lockout Gate, Immutable State |
| [**Universal Remote**](https://github.com/ajay99511/remoteControl) | IoT / Smart TV | Flutter 3 · Riverpod 3 · NSD/mDNS · SSDP · WebSockets | Protocol-Adapter Layered Architecture | Strategy/Adapter per Vendor (Roku, Samsung, LG, Vizio), TLS TOFU Pinning |
| [**FilmRave**](https://github.com/ajay99511/Film_Rave) & [Mobile](https://github.com/ajay99511/Film_Rave_Mobile) | Social / Cloud | Flutter · Next.js · NestJS · Prisma · Postgres · Socket.IO | Multi-Client + Modular Monolith API (GCP Cloud Run) | DTO Boundary Validation, Real-Time Rooms, Keyless WIF CI/CD |
| [**MD Explorer**](https://github.com/ajay99511/md_doc_viewer) | Productivity | Flutter 3 · Dart · Riverpod 2 | Reactive Feature-Layered | Local File Indexing, Reactive Reader State |
| [**Engineering Portfolio**](https://github.com/ajay99511/portifolio) | Web / Showcase | Next.js 16 · React 19 · Tailwind v4 · Vitest | App Router + Content-Driven SSG | MDX/Markdown Pipeline, Isolated UI Replicas, Unit-Tested Components |
| [**RepoPulse**](https://github.com/ajay99511/RepoPulse) | Developer Tool | Next.js 14 · NextAuth · Zustand | SSR + Client Store | OAuth Session Integration, Centralized Zustand Store |
| [**DL_Algorithms**](https://github.com/ajay99511/DL_Algorithms) | Deep Learning | Python · NumPy · Jupyter | From-Scratch Numerical Lab | Manual Backprop, Vectorized Forward/Backward Passes |
| [**ICM_Fraud_Detection**](https://github.com/ajay99511/ICM_Fraud_Detection) | Applied ML | Python · scikit-learn · Pandas | End-to-End Tabular ML Pipeline | Imbalanced Classification, Precision/Recall Tuning |
| [**Diabetes-Prediction**](https://github.com/ajay99511/Diabetes-Prediction) | Healthcare ML | Python · scikit-learn · EDA | Reproducible Modeling Pipeline | Feature Engineering, Class-Imbalance Handling |
| **PartyStream** *(private)* | Real-Time Web | Express 5 · Socket.IO · SQLite (`better-sqlite3`) · ffmpeg · React 19 | Host-First Monolith | WebSocket Playback Sync, Codec Probe → Direct Play or H.264 Transcode |
| **Event RSVP Portals** *(private)* | Web / Events | React · Vite · Supabase / Next.js 16 · SQLite · zod | Serverless BaaS / Server Actions | Row-Level Security (RLS), Locked-down RPCs, Schema Validation |
| **Vriend Designs** *(private, client work)* | Client Web | Next.js 16 · React 19 · Framer Motion · Tailwind | App Router Component Architecture | Motion-Driven UI, Utility-First Design System |

### `06. SYSTEM ARCHITECTURE SNAPSHOTS`

<details>
<summary><b>🤖 PAW: local-first multi-agent assistant</b></summary>

```mermaid
flowchart LR
    Desktop["Tauri + React desktop app"] -->|"x-api-token"| API["FastAPI backend"]
    Telegram["Telegram bot"] --> API
    API --> Crew["Agent crew pipeline"]
    Crew --> Gateway["LiteLLM model gateway"]
    Gateway --> Local["Ollama (local)"]
    Gateway --> Cloud["Cloud LLMs"]
    Crew --> Memory[("Qdrant vector memory + SQLite")]
```

</details>

<details>
<summary><b>🎬 FilmRave: multi-client + NestJS modular monolith on Cloud Run</b></summary>

```mermaid
flowchart LR
    Mobile["Flutter App (Riverpod 3)"] -->|REST + JWT| API["NestJS Modular Monolith (Cloud Run)"]
    Web["Next.js Web Client"] -->|REST + JWT| API
    Mobile <-->|Socket.IO Rooms| API
    Web <-->|Socket.IO Rooms| API
    API -->|Prisma ORM| DB[("Cloud SQL Postgres")]
```

</details>

<details>
<summary><b>📺 Universal Remote: mDNS/SSDP discovery + vendor protocol adapters</b></summary>

```mermaid
flowchart TD
    UI["Flutter UI + Riverpod 3"] --> Discovery["Discovery Service (mDNS/NSD + SSDP)"]
    UI --> Adapter{"Vendor Protocol Adapter"}
    Adapter -->|Roku| ECP["HTTP ECP (:8060)"]
    Adapter -->|Samsung Tizen| WSS["WebSocket wss:// (:8002) + TOFU Pinning"]
    Adapter -->|LG / Vizio| Native["Vendor WS / REST Control"]
```

</details>

<details>
<summary><b>🔐 DayVault: local-first encryption</b></summary>

```mermaid
flowchart LR
    PIN["PIN entry"] -->|"PBKDF2, 100k iterations"| Key["AES-256 key (held in memory)"]
    Entry["Journal entry"] --> Enc["AES-256-GCM encrypt"]
    Key --> Enc
    Enc --> Store[("Local ObjectBox DB")]
    Bio["Biometric check (local_auth)"] -->|"PIN recovery"| PIN
```

</details>

<details>
<summary><b>🍿 PartyStream: host-first synchronized watch party</b></summary>

```mermaid
flowchart LR
    Host["Host laptop (Express 5)"] -->|"ffprobe: direct play, or H.264 transcode via ffmpeg"| Peers["Friends' browsers (React)"]
    Host -->|"Subtitles converted to WebVTT"| Peers
    Host <-->|"Socket.IO playback sync + chat"| Peers
    Host -->|better-sqlite3| LocalDB[("Local SQLite")]
```

</details>

### `07. TOOLBOX`

| Area | Tools |
|---|---|
| **AI, LLMs & data** | Neural nets, backprop and attention math · agentic workflows, MCP · LiteLLM, Ollama, Qdrant, Vertex ADK · Python, NumPy, Pandas, scikit-learn, FastAPI |
| **Mobile & desktop** | Kotlin 2.2, Jetpack Compose, Media3, Hilt, Room · Flutter 3, Riverpod 3, Provider, Drift, ObjectBox · Tauri · MVVM, Clean Architecture |
| **Full-stack & cloud** | Next.js 16, React 19, Tailwind v4, Vitest · NestJS, Express 5, Prisma, Socket.IO, ffmpeg · Postgres, SQLite, ClickHouse, Supabase RLS · GCP Cloud Run |
| **Systems** | Rust · C# / .NET · SQLite · GitHub Actions CI/CD |

<div align="center">

### `08. LIVE GITHUB STATS`

<a href="https://github.com/ajay99511/ajay99511/blob/main/scripts/generate-battle.mjs">
  <img src="./assets/pain-vs-jinwoo.svg" alt="Live GitHub stats arena: public repos, stars and PRs versus commits, yearly contributions and streak" width="100%" />
</a>

<sub>Gravity side: repos · stars · PRs. Shadow side: commits · contributions · streak. Regenerated every 6h by GitHub Actions; it only commits when a number changes.</sub>

</div>
