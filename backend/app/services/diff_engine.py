from typing import Any, Dict, List, Optional


def _ports_set(ports: List[Dict]) -> set:
    return {p["port"] for p in ports if p.get("state") == "open"}


def diff_scans(scan_a_hosts: List[Dict], scan_b_hosts: List[Dict]) -> Dict[str, Any]:
    """
    Compare two lists of host dicts (from Scan A and Scan B).
    Keys hosts by MAC (preferred) or IP.
    Returns a diff result with new, removed, and changed hosts.
    """
    def key(host: Dict) -> str:
        return host.get("mac") or host.get("ip", "")

    map_a = {key(h): h for h in scan_a_hosts}
    map_b = {key(h): h for h in scan_b_hosts}

    keys_a = set(map_a.keys())
    keys_b = set(map_b.keys())

    new_hosts = []
    removed_hosts = []
    changed_hosts = []
    unchanged_hosts = []

    for k in keys_b - keys_a:
        new_hosts.append({**map_b[k], "diff_status": "new"})

    for k in keys_a - keys_b:
        removed_hosts.append({**map_a[k], "diff_status": "removed"})

    for k in keys_a & keys_b:
        host_a = map_a[k]
        host_b = map_b[k]
        ports_a = _ports_set(host_a.get("ports", []))
        ports_b = _ports_set(host_b.get("ports", []))

        added_ports = ports_b - ports_a
        removed_ports = ports_a - ports_b
        ip_changed = host_a.get("ip") != host_b.get("ip")

        if added_ports or removed_ports or ip_changed:
            changed_hosts.append(
                {
                    **host_b,
                    "diff_status": "changed",
                    "diff_details": {
                        "added_ports": list(added_ports),
                        "removed_ports": list(removed_ports),
                        "ip_changed": ip_changed,
                        "old_ip": host_a.get("ip") if ip_changed else None,
                    },
                }
            )
        else:
            unchanged_hosts.append({**host_b, "diff_status": "unchanged"})

    return {
        "new": new_hosts,
        "removed": removed_hosts,
        "changed": changed_hosts,
        "unchanged": unchanged_hosts,
        "summary": {
            "new_count": len(new_hosts),
            "removed_count": len(removed_hosts),
            "changed_count": len(changed_hosts),
            "unchanged_count": len(unchanged_hosts),
        },
    }
