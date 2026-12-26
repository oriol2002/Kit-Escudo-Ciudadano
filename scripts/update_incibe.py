#!/usr/bin/env python3
"""Actualiza public/data/es/avisos.json desde el feed RSS oficial de INCIBE."""

from __future__ import annotations

import html
import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

FEED_URL = "https://www.incibe.es/ciudadania/avisos/feed"
ALLOWED_HOST = "www.incibe.es"
MAX_FEED_BYTES = 2 * 1024 * 1024  # 2 MiB
HTTP_TIMEOUT_SECONDS = 15
MAX_ITEMS = 25

TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")
FORBIDDEN_XML_DECL_RE = re.compile(rb"<!(?:DOCTYPE|ENTITY)\b", re.IGNORECASE)


class FeedSecurityError(ValueError):
    """Se lanza cuando el XML o el contenido remoto incumple las reglas de seguridad."""


def sanitize_plain_text(raw: str | None) -> str:
    """Elimina etiquetas HTML, decodifica entidades y colapsa espacios."""
    if not raw:
        return ""
    unescaped = html.unescape(raw)
    without_tags = TAG_RE.sub(" ", unescaped)
    return WHITESPACE_RE.sub(" ", without_tags).strip()


def is_valid_incibe_url(raw_url: str | None) -> bool:
    """Comprueba estrictamente que la URL sea HTTPS hacia www.incibe.es sin credenciales."""
    if not raw_url:
        return False
    candidate = raw_url.strip()
    try:
        parsed = urlparse(candidate)
    except ValueError:
        return False
    if parsed.scheme.lower() != "https":
        return False
    if (parsed.hostname or "").lower() != ALLOWED_HOST:
        return False
    if parsed.username is not None or parsed.password is not None:
        return False
    return bool(parsed.path)


def normalize_date(raw_date: str | None) -> str:
    """Normaliza fechas RSS/Atom a YYYY-MM-DD cuando es posible."""
    clean = sanitize_plain_text(raw_date)
    if not clean:
        return ""
    try:
        dt = parsedate_to_datetime(clean)
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")
    except (TypeError, ValueError):
        pass
    try:
        dt = datetime.fromisoformat(clean.replace("Z", "+00:00"))
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")
    except ValueError:
        return clean[:32]


def parse_rss_bytes(xml_bytes: bytes, max_items: int = MAX_ITEMS) -> list[dict[str, str]]:
    """Parsea un feed RSS/Atom rechazando DOCTYPE/ENTITY para evitar XXE."""
    if not xml_bytes or not xml_bytes.strip():
        raise FeedSecurityError("El feed XML está vacío.")
    if len(xml_bytes) > MAX_FEED_BYTES:
        raise FeedSecurityError("El feed XML supera el tamaño máximo permitido.")
    if FORBIDDEN_XML_DECL_RE.search(xml_bytes):
        raise FeedSecurityError("XML rechazado por contener declaraciones DOCTYPE o ENTITY.")

    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError as exc:
        raise FeedSecurityError(f"XML malformado: {exc}") from exc

    entries: list[dict[str, str]] = []
    seen_urls: set[str] = set()

    # RSS 2.0 (<channel><item>)
    rss_items = root.findall(".//item")
    for item in rss_items:
        title = sanitize_plain_text(item.findtext("title"))
        link = sanitize_plain_text(item.findtext("link"))
        pub_date = normalize_date(item.findtext("pubDate"))
        if not title or not is_valid_incibe_url(link) or link in seen_urls:
            continue
        seen_urls.add(link)
        entries.append({"title": title, "date": pub_date, "url": link})
        if len(entries) >= max_items:
            return entries

    # Fallback Atom (<entry>) si no hubo <item>
    if not rss_items:
        atom_ns = "{http://www.w3.org/2005/Atom}"
        for entry in root.findall(f".//{atom_ns}entry") + root.findall(".//entry"):
            title = sanitize_plain_text(
                entry.findtext(f"{atom_ns}title") or entry.findtext("title")
            )
            link_elem = entry.find(f"{atom_ns}link") or entry.find("link")
            link = ""
            if link_elem is not None:
                link = sanitize_plain_text(link_elem.attrib.get("href") or link_elem.text)
            raw_date = (
                entry.findtext(f"{atom_ns}updated")
                or entry.findtext(f"{atom_ns}published")
                or entry.findtext("updated")
                or entry.findtext("published")
            )
            pub_date = normalize_date(raw_date)
            if not title or not is_valid_incibe_url(link) or link in seen_urls:
                continue
            seen_urls.add(link)
            entries.append({"title": title, "date": pub_date, "url": link})
            if len(entries) >= max_items:
                return entries

    return entries


def fetch_feed(url: str = FEED_URL) -> bytes:
    """Descarga el feed oficial con timeout y límite estricto de lectura."""
    if not is_valid_incibe_url(url):
        raise FeedSecurityError("URL de origen fuera de www.incibe.es.")

    req = urllib.request.Request(
        url,
        headers={"User-Agent": "KitEscudoCiudadano-FeedBot/0.1 (+https://www.incibe.es/)"},
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=HTTP_TIMEOUT_SECONDS) as resp:
        data = resp.read(MAX_FEED_BYTES + 1)
    if len(data) > MAX_FEED_BYTES:
        raise FeedSecurityError("La respuesta HTTP supera el límite de 2 MiB.")
    return data


def atomic_write_json(target_path: Path, data: dict[str, Any]) -> None:
    """Escribe JSON de forma atómica en el mismo directorio y reemplaza el destino."""
    target_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    fd, tmp_name = tempfile.mkstemp(
        prefix=".avisos-", suffix=".tmp", dir=str(target_path.parent)
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(serialized)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, target_path)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def update_avisos_file(
    output_path: Path,
    raw_xml: bytes | None = None,
    now_iso: str | None = None,
) -> bool:
    """Actualiza avisos.json solo si hay elementos válidos; si falla conserva el previo."""
    xml_bytes = raw_xml if raw_xml is not None else fetch_feed(FEED_URL)
    items = parse_rss_bytes(xml_bytes, max_items=MAX_ITEMS)
    if not items:
        return False

    timestamp = now_iso or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    payload = {
        "source": FEED_URL,
        "updatedAt": timestamp,
        "items": items,
    }
    atomic_write_json(output_path, payload)
    return True


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    output_path = repo_root / "public" / "data" / "es" / "avisos.json"
    try:
        updated = update_avisos_file(output_path)
    except (urllib.error.URLError, TimeoutError, OSError, FeedSecurityError) as exc:
        print(f"Aviso: no se actualizó avisos.json; se conserva el archivo previo ({exc}).", file=sys.stderr)
        return 0

    if not updated:
        print("Aviso: el feed no devolvió elementos válidos; se conserva el archivo previo.", file=sys.stderr)
    else:
        print(f"Actualizado correctamente: {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
