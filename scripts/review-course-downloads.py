"""Review links from official Durunubi pages against the full public tracks.

Run from the repository root: py -3 scripts/review-course-downloads.py OUTPUT.json
Review the output before replacing scripts/course-downloads.json.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit, parse_qs
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET


class DownloadLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "a" and "download" in values and values.get("href"):
            self.links.append(values["href"])


def get(url, limit):
    req = Request(url, headers={"User-Agent": "Balzaguk public course verification"})
    with urlopen(req, timeout=25) as response:
        if urlsplit(response.geturl()).netloc != "www.durunubi.kr":
            raise ValueError("unexpected redirect")
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("response too large")
        return data


def review(item):
    course, payload = item
    route = json.loads(payload)
    try:
        source = route["source"]
        course_key = re.fullmatch(r"https://www\.durunubi\.kr/course-detail-view\.do\?crs_idx=(T_CRS_MNG\d+)", source)[1]
        parser = DownloadLinks()
        parser.feed(get(source, 3_000_000).decode("utf-8"))
        links = set()
        for href in parser.links:
            url = urljoin(source, href)
            parts = urlsplit(url)
            params = parse_qs(parts.query)
            if (parts.scheme, parts.netloc, parts.path) == ("https", "www.durunubi.kr", "/download") and params.get("course_id") == [course_key] and params.get("filePath", [""])[0].lower().endswith(".gpx"):
                links.add(url)
        if len(links) != 1:
            raise ValueError("official download is missing or ambiguous")
        download = links.pop()
        body = get(download, 20_000_000)
        xml = ET.fromstring(body)
        if xml.tag.rsplit("}", 1)[-1] != "gpx":
            raise ValueError("response is not GPX")
        tracks = [[(float(p.attrib["lat"]), float(p.attrib["lon"])) for p in segment.findall("{*}trkpt")]
                  for segment in xml.findall("{*}trk/{*}trkseg")]
        displayed = route["parts"]
        # Match the published number spellings without re-serializing floats.
        points_json = re.match(r'^\{"parts":(.+?),"source":', payload)[1]
        record = {
            "source": source, "geometrySha256": hashlib.sha256(points_json.encode()).hexdigest(),
            "fileSha256": hashlib.sha256(body).hexdigest(),
        }
        if not tracks and xml.findall("{*}trk/{*}trkseq/{*}trkpt"):
            return course, {**record, "difference": "nonstandard-segments"}
        if not tracks or any(len(track) < 1 for track in tracks):
            raise ValueError("invalid GPX track")
        if len(tracks) != len(displayed) or [len(t) for t in tracks] != [len(t) for t in displayed]:
            return course, {**record, "difference": "structure"}
        for actual, expected in zip(tracks, displayed):
            for (lat, lng), (shown_lat, shown_lng) in zip(actual, expected):
                # Older imports store the same coordinates rounded to six decimals.
                if not all(abs(original - shown) <= 1e-9 or round(original, 6) == shown
                           for original, shown in ((lat, shown_lat), (lng, shown_lng))):
                    return course, {**record, "difference": "coordinates"}
        return course, {**record, "download": download}
    except Exception as exc:
        return course, str(exc)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    candidates = []
    for file in sorted(Path("courses").glob("*/index.html")):
        raw = re.search(r'<script type="application/json" id="detail-route-data">(.*?)</script>', file.read_text(encoding="utf8"), re.S)
        if raw:
            route = json.loads(raw[1])
            if route.get("provider") == "두루누비 공식 GPX" and not route.get("proposed") and not route.get("segment"):
                candidates.append((file.parent.name, raw[1]))
    with ThreadPoolExecutor(max_workers=3) as pool:
        reviewed = dict(pool.map(review, candidates))
    records = {course: row for course, row in reviewed.items() if isinstance(row, dict)}
    for course, row in reviewed.items():
        if course not in records or "difference" in row:
            print(f"{course} held: {row}")
    matched = sum("download" in row for row in records.values())
    print(f"{matched} of {len(reviewed)} full GPX routes matched")
    if not matched or len(records) != len(reviewed):
        raise SystemExit("Review incomplete; output unchanged")
    result = {"checked": datetime.now(timezone(timedelta(hours=9))).date().isoformat(), "routes": records}
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
