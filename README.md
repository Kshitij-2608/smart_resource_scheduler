# 🧠 Smart Resource Scheduler  
### AI-Enhanced CPU Process Scheduling Simulator  

An interactive, real-time CPU scheduling simulator built with **Next.js**, **React**, and **Recharts**.  
It visualizes classic and adaptive scheduling algorithms, tracks performance metrics, and supports real-time collaboration via WebSocket.

---

## 🚀 Features

| Category | Description |
|-----------|-------------|
| 🧩 **Core Simulation** | FCFS, SJF, Priority, Round Robin, and ML-based scheduling |
| ⚙️ **Controls** | Start, stop, reset, adjust speed and quantum |
| 🧮 **Metrics** | Waiting, turnaround, response time, throughput, CPU utilization |
| 📈 **Visualization** | Live dashboard, Gantt chart, timeline, performance charts |
| 🌐 **WebSocket Sync** | Multi-user collaboration and real-time updates |
| 🤖 **ML Configuration** | Adjustable weights for priority / remaining / waiting time (saved locally) |
| 🎨 **UI/UX** | Clean tabbed layout, responsive design, dark/light theme |
| 🧱 **Global Setup** | SEO metadata, Google fonts, Toaster notifications |

---

## 🏗️ Architecture

RootLayout (layout.tsx)
└── Page (page.tsx)
├── Dashboard
├── Process Manager
├── Visualization Tabs
│ ├── Timeline
│ ├── GanttChart
│ └── Performance Charts (chart.tsx)
└── ML Config Panel

pgsql
Copy code

- **Frontend Framework:** Next.js + React  
- **Visualization Engine:** Recharts (custom chart wrapper for unified theming)  
- **Real-Time Engine:** Discrete time-step simulation with WebSocket sync  
- **State Management:** React hooks and localStorage persistence  

---

## ⚡ Simulation Logic

### ⏱️ Time Loop
- Runs using `setInterval` (discrete time units)
- Updates process states each tick
- Triggers algorithm-based scheduling decisions
- Stops automatically when all processes complete

### 🧮 Algorithms Supported
| Algorithm | Description |
|------------|-------------|
| FCFS | First Come First Serve (non-preemptive) |
| SJF | Shortest Job First (preemptive) |
| Priority | Based on user-defined priority |
| Round Robin | Uses time quantum; preemptive |
| ML-Based | Weighted heuristic using normalized priority, remaining, waiting |

**ML Scheduling Formula:**
Score = (priority * w1) + (remainingTime * w2) + (waitingTime * w3)
→ Process with lowest score gets CPU

yaml
Copy code

---

## 📊 Metrics & Performance Tracking

| Metric | Formula |
|---------|----------|
| Waiting Time | startTime − arrivalTime |
| Turnaround Time | endTime − arrivalTime |
| Response Time | firstStartTime − arrivalTime |
| Throughput | completedProcesses / totalTime |
| CPU Utilization | (busyTime / totalTime) × 100 |

- Metrics are recalculated in real-time.  
- A rolling buffer of 100 performance samples is used for trend charts.

---

## 🧩 Visualization Components

### 🧭 From `chart.tsx`
Reusable chart system built on **Recharts**:
- `ChartContainer` – responsive chart wrapper  
- `ChartTooltipContent` – formatted custom tooltip  
- `ChartLegendContent` – dynamic legend with icons/colors  
- `ChartStyle` – theme-aware CSS variables for colors  

### 🪶 UI Elements
- Dashboard metrics cards  
- Process manager table  
- Gantt chart and timeline view  
- Real-time line/bar charts for performance  

---

## 🔌 WebSocket Communication

**Events Handled:**
- `process-added`  
- `metrics-updated`  
- `simulation-started` / `stopped` / `reset`  
- `algorithm-updated`  
- `performance-data`  
- `error`

**Outgoing:**
- Broadcast process additions, algorithm changes, metrics updates, and simulation controls.

**Connection States:**
- Connected / Connecting / Disconnected

---

## 🧠 ML-Based Configuration

- Adjustable sliders for:
  - Priority weight
  - Remaining time weight
  - Waiting time weight  
- Configuration saved in `localStorage`  
- Automatically restored on page reload  

---

## 🎨 UI & Styling

- **Tailwind CSS** + **shadcn/ui**  
- Fully responsive, light/dark compatible  
- Tabbed interface for Dashboard, Visualization, and Comparison  
- Real-time process state updates  
- Toast notifications for key events  

---

## 🧾 Metadata (from `layout.tsx`)

- **Title:** Smart Resource Scheduler – CPU Process Scheduling Simulator  
- **Description:** AI-Enhanced CPU Scheduling Simulator with real-time visualization.  
- **Authors:** OS Scheduler Team  
- **Open Graph / Twitter Cards:** Configured for social preview  
- **Fonts:** Geist Sans & Geist Mono via Google Fonts  

---

## 🗂️ File Summary

| File | Description |
|------|--------------|
| `layout.tsx` | Global app layout, fonts, SEO metadata, Toaster |
| `chart.tsx` | Custom Recharts wrapper with tooltip, legend, and theme support |
| `page.tsx` | Core simulation logic, process control, metrics, and WebSocket integration |

---

## 🧭 Future Enhancements

- Improve metric accuracy for preemptive algorithms  
- Export/import simulation data as JSON  
- Add multi-algorithm comparison charts  
- Use Web Workers for performance optimization  
- Add user authentication for shared simulation rooms  

---

## 🧩 Tech Stack

- **Next.js 14+ (App Router)**  
- **React 18+**  
- **Recharts** (visualization)  
- **Tailwind CSS** (styling)  
- **shadcn/ui** (UI components)  
- **TypeScript**  
- **WebSocket API** (real-time sync)

---

## 📸 Screenshots (Recommended Sections to Add)

You can add the following once you deploy:
- Dashboard view with running simulation  
- Gantt chart visualization  
- ML weight adjustment panel  
- Multi-user collaboration example  

---

## 📜 License
This project is open source and available under the **MIT License**.

---

### 💡 Author
Developed by **OS Scheduler Team**  
For educational use in demonstrating **Operating System process scheduling algorithms** interactively.
