import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError

path = Path(__file__).resolve().parents[1] / "ops/indexnow.py"
spec = importlib.util.spec_from_file_location("indexnow", path)
indexnow = importlib.util.module_from_spec(spec)
spec.loader.exec_module(indexnow)
KEY = "a" * 32
ROOT = indexnow.ROOT
URL = ROOT + "/en/weather/melitopol-701404/"


class IndexNow(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.state = Path(tmp.name)
        (self.state / "key.txt").write_text(KEY)
        self.content = self.state / "content-revision.txt"
        nm = indexnow.NS["s"]
        self.responses = {
            ROOT + "/" + KEY + ".txt": KEY,
            ROOT + "/sitemap.xml": f'<sitemapindex xmlns="{nm}"><sitemap><loc>{ROOT}/sitemaps/en-1.xml</loc></sitemap></sitemapindex>',
            ROOT + "/sitemaps/en-1.xml": f'<urlset xmlns="{nm}"><url><loc>{URL}</loc></url></urlset>',
        }
        self.enterContext(patch.multiple(indexnow, STATE=self.state, CONTENT=self.content, get=lambda url, limit=0: self.responses[url].encode()))
        self.time = self.enterContext(patch.object(indexnow.time, "time", return_value=1800000000))
        self.send = self.enterContext(patch.object(indexnow.urllib.request, "urlopen"))
        self.response = MagicMock()
        self.send.return_value.__enter__.return_value = self.response

    def test_202_and_new_content(self):
        self.content.write_text("baseline")
        self.response.status = 202
        indexnow.main()
        self.assertFalse((self.state / "sent.json").exists())
        indexnow.main()
        self.assertEqual(self.send.call_count, 1)
        self.time.return_value += 86401
        self.response.status = 200
        indexnow.main()
        self.assertEqual(json.loads((self.state / "sent.json").read_text()), [URL])
        indexnow.main()
        self.assertEqual(self.send.call_count, 2)
        self.content.write_text("significant-content-change")
        indexnow.main()
        self.assertEqual(self.send.call_count, 3)
        indexnow.main()
        self.assertEqual(self.send.call_count, 3)

    def test_only_ru_pilot_periods(self):
        target = ROOT + "/ru/weather/melitopol-701404/tomorrow/"
        valid = [target.replace("tomorrow/", slug + "/") for slug in
                 ("tomorrow", "day-after-tomorrow", "7-days", "10-days", "14-days", "30-days")]
        urls = valid + [URL + "tomorrow/", URL + "7-days/", target.replace("tomorrow/", "8-days/")]
        self.responses[ROOT + "/sitemaps/en-1.xml"] = (
            '<urlset xmlns="' + indexnow.NS["s"] + '">' +
            ''.join(f'<url><loc>{url}</loc></url>' for url in urls) + '</urlset>')
        self.response.status = 200
        indexnow.main()
        self.assertEqual(json.loads((self.state / "sent.json").read_text()), sorted(valid))

    def test_429(self):
        self.send.side_effect = HTTPError(ROOT, 429, "", {"Retry-After": "7200"}, None)
        with self.assertRaises(HTTPError):
            indexnow.main()
        retry = json.loads((self.state / "pending.json").read_text())
        self.assertEqual(retry["retryAt"], 1800007200)
        self.assertFalse((self.state / "sent.json").exists())


if __name__ == "__main__":
    unittest.main()
