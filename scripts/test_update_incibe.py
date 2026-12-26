import json
import tempfile
import unittest
from pathlib import Path

from scripts.update_incibe import (
    FeedSecurityError,
    is_valid_incibe_url,
    parse_rss_bytes,
    update_avisos_file,
)


VALID_RSS = b"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Avisos INCIBE</title>
    <item>
      <title><![CDATA[<b>Campana</b> de smishing bancario &amp; paqueteria]]></title>
      <link>https://www.incibe.es/ciudadania/avisos/smishing-paqueteria</link>
      <pubDate>Sat, 26 Dec 2026 10:00:00 +0000</pubDate>
    </item>
    <item>
      <title>Duplicado mismo enlace</title>
      <link>https://www.incibe.es/ciudadania/avisos/smishing-paqueteria</link>
      <pubDate>Sat, 26 Dec 2026 10:00:00 +0000</pubDate>
    </item>
    <item>
      <title>Enlace javascript malicioso</title>
      <link>javascript:alert(1)</link>
      <pubDate>Sat, 26 Dec 2026 09:00:00 +0000</pubDate>
    </item>
    <item>
      <title>Dominio externo falso</title>
      <link>https://incibe.es.falso.example/aviso</link>
      <pubDate>Sat, 26 Dec 2026 08:00:00 +0000</pubDate>
    </item>
    <item>
      <title>Enlace HTTP sin cifrar</title>
      <link>http://www.incibe.es/ciudadania/avisos/inseguro</link>
      <pubDate>Sat, 26 Dec 2026 07:00:00 +0000</pubDate>
    </item>
    <item>
      <title>Segundo aviso valido</title>
      <link>https://www.incibe.es/ciudadania/avisos/actualizacion-navegador</link>
      <pubDate>Fri, 25 Dec 2026 18:30:00 +0000</pubDate>
    </item>
  </channel>
</rss>
"""


class TestUpdateIncibe(unittest.TestCase):
    def test_valid_rss_filters_malicious_links_and_sanitizes_html(self) -> None:
        items = parse_rss_bytes(VALID_RSS)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["title"], "Campana de smishing bancario & paqueteria")
        self.assertEqual(items[0]["date"], "2026-12-26")
        self.assertEqual(
            items[0]["url"],
            "https://www.incibe.es/ciudadania/avisos/smishing-paqueteria",
        )
        self.assertEqual(items[1]["date"], "2026-12-25")

    def test_rejects_xxe_and_malformed_xml(self) -> None:
        xxe_payload = b"""<?xml version="1.0"?>
        <!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
        <rss><channel><item><title>&xxe;</title></item></channel></rss>"""
        with self.assertRaises(FeedSecurityError):
            parse_rss_bytes(xxe_payload)

        with self.assertRaises(FeedSecurityError):
            parse_rss_bytes(b"<rss><channel><unclosed></rss>")

    def test_empty_feed_preserves_previous_avisos_json(self) -> None:
        empty_rss = b"""<?xml version="1.0"?><rss version="2.0"><channel></channel></rss>"""
        with tempfile.TemporaryDirectory() as tmpdir:
            target = Path(tmpdir) / "avisos.json"
            previous = {
                "source": "https://www.incibe.es/ciudadania/avisos/feed",
                "updatedAt": "2026-12-20T00:00:00Z",
                "items": [
                    {
                        "title": "Aviso previo conservado",
                        "date": "2026-12-20",
                        "url": "https://www.incibe.es/ciudadania/avisos/previo",
                    }
                ],
            }
            target.write_text(json.dumps(previous), encoding="utf-8")

            updated = update_avisos_file(target, raw_xml=empty_rss)
            self.assertFalse(updated)
            after = json.loads(target.read_text(encoding="utf-8"))
            self.assertEqual(after, previous)

    def test_url_validator_rules(self) -> None:
        self.assertTrue(is_valid_incibe_url("https://www.incibe.es/ciudadania/avisos/a"))
        self.assertFalse(is_valid_incibe_url("http://www.incibe.es/ciudadania/avisos/a"))
        self.assertFalse(is_valid_incibe_url("https://user@www.incibe.es/a"))
        self.assertFalse(is_valid_incibe_url("javascript:alert(1)"))
        self.assertFalse(is_valid_incibe_url("https://evil.example.com/a"))


if __name__ == "__main__":
    unittest.main()
