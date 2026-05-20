# Network Explorer

A production-ready local web application for network reconnaissance and web interface discovery. Scans your local network, identifies devices, detects open web services, takes screenshots, and maintains scan history with diffing.

> **WARNING: Authorised Use Only**
> This tool performs active network scanning. Only scan networks and devices you own or have explicit written permission to scan. Unauthorised scanning may be illegal in your jurisdiction.

---

## Features

- **Network Discovery** — ARP, ICMP, and TCP SYN probe methods via `nmap`
- **Device Identification** — IP, MAC, hostname (reverse DNS), MAC vendor (OUI lookup), OS fingerprinting
- **Port & Service Scanning** — Configurable HTTP/HTTPS ports with banner grabbing
- **Login Form Detection** — Automatically flags services with password fields
- **Default Credential Testing** — Optional: attempts a small dictionary of common credentials (max 3 attempts)
- **Live Web Preview** — Built-in proxy strips `X-Frame-Options` and rewrites URLs for iframe embedding
- **Playwright Screenshots** — Headless Chromium captures 1280x720 screenshots of each web service
- **Scan History & Diffing** — Compare any two scans; shows new/removed/changed hosts and ports
- **Persistent Tags & Notes** — Device annotations keyed by MAC address, survive across scans
- **Export** — One-click CSV and JSON export of full scan results
- **Real-time Progress** — WebSocket-based live updates during scanning
- **Force-directed Topology Graph** — Visual network map with gateway inference
- **Dark/Light Theme** — Toggle between themes in the UI

---

## Prerequisites

- Docker Engine 24+ and Docker Compose v2+
- Linux host (required for `network_mode: host` and ARP scanning)
- Root / `sudo` access (nmap ARP scan requires raw socket privileges)
- At least 2 GB RAM (Playwright Chromium is memory-intensive)

### Windows / macOS

`network_mode: host` does not work on Docker Desktop for Mac/Windows. ARP scanning will be unavailable. Use ICMP or TCP SYN discovery instead, and note the backend port must be manually mapped.

---

## Quick Start

### 1. Clone / download the project

```bash
git clone <repo-url> network-explorer
cd network-explorer
```

### 2. Download the full OUI database (strongly recommended)

The bundled `backend/oui.txt` contains only a small sample. For accurate vendor identification, download the full IEEE database:

```bash
curl -o backend/oui.txt https://standards-oui.ieee.org/oui/oui.txt
```

### 3. Set environment variables (optional)

Copy `.env.example` to `.env` and edit if needed:

```bash
cp .env.example .env
```

Key variables:

| Variable | Default | Description |
|---|---|---|
| `SECRET_KEY` | `change-me-in-production` | Flask session key — change in production |
| `HTTP_PORTS` | `80,443,8080,8443,8000,8888` | Ports to scan for HTTP/HTTPS services |
| `SCAN_CONCURRENCY` | `50` | Max parallel host scans |

### 4. Launch

```bash
docker-compose up --build
```

First start takes 3–5 minutes (Playwright installs Chromium). Subsequent starts are fast.

Services started:
- **Frontend** → http://localhost:3000
- **Backend API** → http://localhost:5000/api
- **Playwright service** → http://localhost:3001 (internal)
- **Redis** → localhost:6379 (internal)

### 5. Open the UI

Navigate to **http://localhost:3000**. Accept the authorisation disclaimer, then enter a CIDR or IP range and click **Scan**.

---

## Usage Guide

### Starting a Scan

1. Enter a subnet in CIDR notation (e.g. `192.168.1.0/24`) or IP range (e.g. `192.168.1.1-254`)
2. Click the options chevron to enable OS detection, login form detection, or default credential testing
3. Click **Scan** — progress updates appear in real time via WebSocket

### Viewing Results

- **Table tab** — Sortable, filterable host list. Click any row to open the device detail drawer.
- **Topology tab** — Force-directed graph. Infers gateway from `.1` / `.254` addresses. Click nodes to inspect.
- **Gallery tab** — Grid of all captured screenshots. Click to open the device drawer.
- **Diff tab** — Appears after running a diff. Colour-coded: green = new, red = removed, yellow = changed.

### Capturing Screenshots

Click **Capture screenshots** in the Table tab toolbar to trigger Playwright for all discovered web services. Individual screenshots can be captured from the device drawer.

### Comparing Scans (Diff)

1. Click **Diff** in the top bar to expand the diff panel
2. Select **Scan A** and **Scan B** from the dropdowns
3. Click **Compare** — results open in the Diff tab

### Exporting

Use the **CSV** / **JSON** buttons in the top bar to download the current scan.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  User Browser                                           │
│  React + Vite + TailwindCSS + react-force-graph-2d      │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP + WebSocket
┌───────────────────────▼─────────────────────────────────┐
│  nginx (frontend container, port 3000)                  │
│  - Serves static React bundle                           │
│  - Proxies /api/* and /socket.io/* to backend           │
└───────────────────────┬─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│  Flask + Flask-SocketIO (backend, port 5000)            │
│  - network_mode: host, CAP_NET_ADMIN, CAP_NET_RAW       │
│  - Routes: /api/scans, /api/hosts, /api/proxy, /export  │
│  - Scan runs in background thread (no Celery required   │
│    for simple setups; Celery worker available for scale) │
│  - SQLite database at /app/data/network_explorer.db     │
└──────┬─────────────────────────────┬────────────────────┘
       │                             │
┌──────▼──────┐              ┌───────▼──────────────────┐
│  Redis      │              │  Playwright service       │
│  (caching,  │              │  (port 3001, internal)    │
│   Celery    │              │  - Headless Chromium      │
│   broker)   │              │  - POST /screenshot       │
└─────────────┘              └──────────────────────────┘
```

### Component Layout

```
network-explorer/
├── backend/
│   ├── app/
│   │   ├── __init__.py        # Flask app factory
│   │   ├── config.py          # Configuration
│   │   ├── models.py          # SQLAlchemy models: Scan, Host, Port, DeviceTag
│   │   ├── tasks.py           # Scan and screenshot tasks
│   │   ├── utils.py           # Validators, sanitizers
│   │   ├── services/
│   │   │   ├── nmap_scanner.py    # nmap wrapper + OUI lookup
│   │   │   ├── login_detector.py  # Form + default credential checker
│   │   │   ├── screenshot.py      # Playwright client
│   │   │   └── diff_engine.py     # Scan comparison logic
│   │   └── routes/
│   │       ├── scans.py      # Scan CRUD + diff + screenshots
│   │       ├── hosts.py      # Host detail + tags
│   │       ├── proxy.py      # Web proxy with cookie jars
│   │       └── export.py     # CSV/JSON export
│   ├── oui.txt               # IEEE OUI database (replace with full file)
│   ├── default_creds.json    # Default credential dictionary
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── wsgi.py               # Gunicorn entry point
│   └── celery_worker.py      # Celery worker entry point
├── frontend/
│   ├── src/
│   │   ├── App.tsx            # Root component + routing
│   │   ├── components/        # All UI components
│   │   ├── hooks/             # useScan, useWebSocket
│   │   └── lib/               # API client, utilities
│   ├── nginx.conf             # nginx proxy config
│   ├── Dockerfile
│   └── package.json
├── playwright/
│   ├── server.js             # Express + Playwright screenshot API
│   └── Dockerfile
└── docker-compose.yml
```

---

## Security Notes

- **Passwords are never stored** — default credential testing stores only `success: true/false` and the username if successful
- **No external API calls** — all data stays on your machine
- **Root required** — nmap ARP scanning requires `CAP_NET_RAW`. The backend container runs with `cap_add: NET_ADMIN, NET_RAW`
- **Change the SECRET_KEY** in production deployments
- **Firewall your ports** — ports 3000, 5000 should not be exposed to untrusted networks

---

## Updating the OUI Database

The IEEE publishes updates quarterly. To refresh:

```bash
curl -o backend/oui.txt https://standards-oui.ieee.org/oui/oui.txt
docker-compose restart backend
```

---

## Troubleshooting

| Issue | Solution |
|---|---|
| "nmap scan failed" | Ensure the backend runs as root or has `CAP_NET_RAW`. Check Docker `cap_add`. |
| ARP scan finds no hosts | On Mac/Windows Docker Desktop, `network_mode: host` doesn't work. Use ICMP or TCP SYN discovery. |
| Screenshots all fail | Check the playwright container logs: `docker-compose logs playwright`. Ensure Chromium installed. |
| WebSocket not connecting | Ensure the nginx proxy passes `/socket.io/` to the backend. Check browser console. |
| Database not persisting | Check the `backend_data` Docker volume is mounted correctly. |

---

## License

MIT. Use responsibly and only on networks you are authorised to scan.
