import ipaddress
import re
from typing import Optional


def validate_subnet(subnet: str) -> Optional[str]:
    """
    Validate a CIDR or IP range string.
    Returns None if valid, or an error message string.
    """
    subnet = subnet.strip()
    # Try CIDR
    try:
        net = ipaddress.ip_network(subnet, strict=False)
        if net.prefixlen < 16:
            return "Subnet is larger than /16. Please use a more specific range."
        return None
    except ValueError:
        pass

    # Try range format like 192.168.1.1-254
    range_pattern = r"^(\d{1,3}\.\d{1,3}\.\d{1,3}\.)(\d{1,3})-(\d{1,3})$"
    m = re.match(range_pattern, subnet)
    if m:
        start = int(m.group(2))
        end = int(m.group(3))
        if 0 <= start <= 255 and 0 <= end <= 255 and start <= end:
            return None

    return f"Invalid subnet format: {subnet!r}. Use CIDR (e.g. 192.168.1.0/24) or range (e.g. 192.168.1.1-254)."


def sanitize_header_value(value: str) -> str:
    """Remove newlines from header values to prevent header injection."""
    return re.sub(r"[\r\n]", "", value)
