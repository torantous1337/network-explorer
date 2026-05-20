import ipaddress
import logging
import os
import socket
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional

import nmap

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# OUI lookup
# ---------------------------------------------------------------------------

_oui_table: Dict[str, str] = {}


def load_oui(oui_file: str) -> None:
    """Load IEEE OUI database from file into memory."""
    global _oui_table
    if not os.path.exists(oui_file):
        logger.warning("OUI file not found: %s", oui_file)
        return
    count = 0
    with open(oui_file, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            # Format: AA-BB-CC   (hex)    Vendor Name
            # or:     AA:BB:CC   Vendor Name
            parts = line.split(None, 2)
            if len(parts) < 2:
                continue
            prefix = parts[0].replace("-", "").replace(":", "").upper()
            if len(prefix) == 6:
                vendor = parts[-1].strip()
                _oui_table[prefix] = vendor
                count += 1
    logger.info("Loaded %d OUI entries", count)


def lookup_vendor(mac: Optional[str]) -> Optional[str]:
    if not mac:
        return None
    prefix = mac.replace(":", "").replace("-", "").upper()[:6]
    return _oui_table.get(prefix)


# ---------------------------------------------------------------------------
# Scanner
# ---------------------------------------------------------------------------


def _resolve_hostname(ip: str) -> Optional[str]:
    try:
        return socket.gethostbyaddr(ip)[0]
    except Exception:
        return None


def scan_network(
    subnet: str,
    discovery_methods: List[str],
    http_ports: List[int],
    os_detection: bool,
    scan_id: int,
    progress_callback=None,
) -> List[Dict[str, Any]]:
    """
    Run nmap-based discovery + port scan.

    progress_callback(current, total, host_ip) is called after each host.
    Returns list of host dicts.
    """
    nm = nmap.PortScanner()

    # Build nmap arguments
    args = "-sV --version-intensity 3"

    if "arp" in discovery_methods:
        args += " -PR"  # ARP ping
    if "icmp" in discovery_methods:
        args += " -PE"  # ICMP echo
    if "tcp" in discovery_methods:
        args += " -PS22,80,443"  # TCP SYN ping

    if os_detection:
        args += " -O --osscan-guess"

    port_str = ",".join(str(p) for p in http_ports)
    args += f" -p {port_str}"

    # Timeout and parallelism
    args += " --host-timeout 30s --max-rtt-timeout 2s --min-parallelism 50"

    logger.info("Starting nmap scan on %s with args: %s", subnet, args)

    try:
        nm.scan(hosts=subnet, arguments=args, sudo=True)
    except nmap.PortScannerError as exc:
        logger.error("nmap error: %s", exc)
        raise RuntimeError(f"nmap scan failed: {exc}") from exc

    all_hosts = nm.all_hosts()
    total = len(all_hosts)
    results = []

    for idx, ip in enumerate(all_hosts, start=1):
        host_data = nm[ip]
        mac = None
        vendor = None

        if "mac" in host_data.get("addresses", {}):
            mac = host_data["addresses"]["mac"]
            vendor = host_data.get("vendor", {}).get(mac) or lookup_vendor(mac)

        hostname = _resolve_hostname(ip)

        os_guess = None
        os_confidence = None
        if os_detection:
            osmatch = host_data.get("osmatch", [])
            if osmatch:
                best = osmatch[0]
                os_guess = best.get("name")
                os_confidence = int(best.get("accuracy", 0))

        ports = []
        for proto in host_data.all_protocols():
            for port_num in sorted(host_data[proto].keys()):
                port_info = host_data[proto][port_num]
                is_https = port_num in (443, 8443) or "ssl" in port_info.get("name", "").lower()
                ports.append(
                    {
                        "port": port_num,
                        "protocol": proto,
                        "state": port_info.get("state", "unknown"),
                        "service": port_info.get("name"),
                        "banner": port_info.get("product", "") + " " + port_info.get("version", ""),
                        "is_https": is_https,
                    }
                )

        host_result = {
            "ip": ip,
            "mac": mac,
            "hostname": hostname,
            "vendor": vendor,
            "os_guess": os_guess,
            "os_confidence": os_confidence,
            "status": "up",
            "ports": ports,
        }
        results.append(host_result)

        if progress_callback:
            try:
                progress_callback(idx, total, ip)
            except Exception:
                pass

    logger.info("Scan complete: %d hosts found", len(results))
    return results


def detect_os(ip: str) -> Dict[str, Any]:
    """Run OS detection on a single host."""
    nm = nmap.PortScanner()
    try:
        nm.scan(hosts=ip, arguments="-O --osscan-guess --host-timeout 30s", sudo=True)
        if ip in nm.all_hosts():
            osmatch = nm[ip].get("osmatch", [])
            if osmatch:
                return {
                    "os_guess": osmatch[0].get("name"),
                    "os_confidence": int(osmatch[0].get("accuracy", 0)),
                }
    except Exception as exc:
        logger.error("OS detection failed for %s: %s", ip, exc)
    return {"os_guess": None, "os_confidence": None}
