import argparse
import ast
import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape


ROOT = Path(__file__).resolve().parent.parent
CLI = ROOT / ".local" / "google-cloud-cli" / "google-cloud-sdk" / "bin" / "gcloud.cmd"
PYTHON = ROOT / ".local" / "python" / "python.exe"
CONFIG = ROOT / ".local" / "gcloud-config"
DATA = ROOT / "country-data.js"
UNIVERSE = ROOT / "universe.js"
OUTPUT = ROOT / "audio"
MANIFEST_PATH = OUTPUT / "manifest.json"
MAP_PATH = ROOT / "audio-map.js"
PROJECT = "eduard-ontdekt"
MAX_ESTIMATED_COST_USD = 0.25
RATES_USD_PER_MILLION = {"WaveNet": 4.0, "Chirp 3 HD": 30.0}
VOICES = [
    {"name": "nl-NL-Wavenet-F", "gender": "Vrouw", "model": "WaveNet"},
    {"name": "nl-NL-Wavenet-G", "gender": "Man", "model": "WaveNet"},
    {"name": "nl-NL-Chirp3-HD-Aoede", "gender": "Vrouw", "model": "Chirp 3 HD"},
    {"name": "nl-NL-Chirp3-HD-Achird", "gender": "Man", "model": "Chirp 3 HD"},
]
EXPECTED_COUNTRY_COUNT = 197
PERSONAL_CONTENT_TERMS = {
    "sammy",
    "alejandro",
    "babushka",
    "dedushka",
    "opa en oma nu ook",
    "gerben",
    "marion",
    "jelle",
    "bart",
    "emke",
    "katja",
    "roots",
    "voorouders",
    "familiegeschiedenis",
    "opa",
    "oma",
}
PERSONAL_CONTENT_APPROVED_KEYS = {
    "country:Nederland",
    "country:Spanje",
    "country:Oekraïne",
    "country:Armenië",
    "country:Estland",
    "country:Luxemburg",
    "country:Denemarken",
    "territory:Bonaire",
    "territory:Curaçao",
    "territory:Aruba",
    "country:Australië",
    "country:Jamaica",
    "country:Verenigde Staten",
    "region:Antarctica",
}
def slug(value):
    replacements = {
        "ë": "e", "é": "e", "è": "e", "ï": "i", "ö": "o",
        "ü": "u", "à": "a", "á": "a", "ç": "c", " ": "-",
    }
    value = value.lower()
    for source, target in replacements.items():
        value = value.replace(source, target)
    return re.sub(r"[^a-z0-9-]+", "", value).strip("-")


def country_entries():
    source = DATA.read_text(encoding="utf-8")
    block = source.split("const countryData = [", 1)[1].split("];", 1)[0]
    countries = []
    for line in block.splitlines():
        line = line.strip().rstrip(",")
        if line:
            row = json.loads(line)
            name, _lat, _lon, where, fact, code, region, *extras = row
            story = " ".join(part for part in (where, fact) if part)
            voice_override = extras[0] if extras else ""
            sources = extras[1] if len(extras) > 1 else []
            audio_key = extras[2] if len(extras) > 2 and extras[2] else f"country:{name}"
            has_intro = story.casefold().startswith(f"dit is {name.casefold()},")
            prefix = "" if audio_key.startswith("region:") or has_intro else f"Dit is de vlag van {name}. "
            countries.append({
                "key": audio_key,
                "name": name,
                "text": f"{prefix}{story}".strip(),
                "countryCode": code,
                "region": region,
                "voiceOverride": voice_override,
                "sources": sources,
            })

    antarctica_block = source.split("const antarcticaFlag = ", 1)[1].split(";", 1)[0]
    row = json.loads(antarctica_block)
    name, _lat, _lon, where, fact, code, region, *extras = row
    story = " ".join(part for part in (where, fact) if part)
    countries.append({
        "key": extras[2] if len(extras) > 2 and extras[2] else "region:Antarctica",
        "name": name,
        "text": story,
        "countryCode": code,
        "region": region,
        "voiceOverride": extras[0] if extras else "",
        "sources": extras[1] if len(extras) > 1 else [],
    })

    names = [entry["name"] for entry in countries]
    country_codes = [entry["countryCode"] for entry in countries if entry["key"].startswith("country:")]
    if len(country_codes) != EXPECTED_COUNTRY_COUNT or len(set(country_codes)) != EXPECTED_COUNTRY_COUNT:
        raise RuntimeError(f"Expected {EXPECTED_COUNTRY_COUNT} unique country codes, found {len(set(country_codes))}.")
    if len(names) != len(set(names)):
        raise RuntimeError("The country and special-region list contains duplicate names.")
    return countries


def planet_entries():
    source = UNIVERSE.read_text(encoding="utf-8")

    def array(name):
        match = re.search(rf"const {name}=\[(.*?)\];", source, re.S)
        if not match:
            raise RuntimeError(f"Could not read the current {name} stories.")
        return ast.literal_eval("[" + match.group(1) + "]")

    worlds = array("worlds")
    sizes = array("sizes")
    light = array("light")
    travel = array("travel")
    if not worlds or not (len(worlds) == len(sizes) == len(light) == len(travel)):
        raise RuntimeError("The solar-system narration arrays are empty or do not match.")

    entries = []
    for index, (name, _image, fact) in enumerate(worlds):
        light_fact = f"Zelfs het licht van de zon doet er ongeveer {light[index]} over om hier te komen." if light[index] else ""
        detail = " ".join(part for part in (fact, sizes[index], light_fact, travel[index]) if part)
        article = "de " if name in {"Zon", "Aarde", "Maan"} else ""
        entries.append({
            "key": f"planet:{name}",
            "name": name,
            "text": f"Dit is {article}{name.lower()}. {detail}",
        })

    moon_match = re.search(r"const fact='([^']+)';", source)
    if not moon_match:
        raise RuntimeError("Could not read the current Moon narration.")
    moon_fact = moon_match.group(1)
    entries.append({
        "key": "planet:Maan",
        "name": "Maan",
        "text": f"Dit is de maan. {moon_fact}",
    })

    saturn_page = ROOT / "index.html"
    html = saturn_page.read_text(encoding="utf-8")
    fact = re.search(r'<p id="saturn-fact">(.*?)</p>', html, re.S)
    next_text = re.search(r'<p id="saturn-next">(.*?)</p>', html, re.S)
    if not fact or not next_text:
        raise RuntimeError("Could not read the existing Saturn dialog narration.")
    parts = [re.sub(r"<[^>]+>", "", item).strip() for item in (fact.group(1), next_text.group(1))]
    entries.append({
        "key": "planet:Saturnus-dialog",
        "name": "Saturnus-dialog",
        "text": f"Saturnus. {' '.join(parts)}",
    })
    return entries


def fingerprint(text, voice):
    payload = json.dumps(
        {"text": text, "voice": voice, "speakingRate": 0.92, "audioEncoding": "MP3"},
        ensure_ascii=False,
        sort_keys=True,
    ).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def load_manifest():
    if not MANIFEST_PATH.is_file():
        return {}
    data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return {
        entry["key"]: entry
        for entry in data.get("entries", [])
        if isinstance(entry.get("key"), str)
    }


def assign_voices(entries, previous):
    usage = {voice["name"]: 0 for voice in VOICES}
    for entry in entries:
        saved = previous.get(entry["key"])
        override = entry.pop("voiceOverride", "")
        if override:
            if override not in usage:
                raise RuntimeError(f"Unknown voice override for {entry['name']}: {override}")
            entry["voice"] = override
            usage[override] += 1
        elif saved and saved.get("voice") in usage:
            entry["voice"] = saved["voice"]
            usage[entry["voice"]] += 1
    for entry in entries:
        if "voice" not in entry:
            selected = min(VOICES, key=lambda voice: (usage[voice["name"]], VOICES.index(voice)))
            entry["voice"] = selected["name"]
            usage[entry["voice"]] += 1
    return usage


def cost_estimate(entries):
    details = {}
    total = 0.0
    for voice in VOICES:
        count = sum(
            len(ssml_for(entry["text"])) if voice["model"] == "WaveNet" else len(entry["text"])
            for entry in entries
            if entry["voice"] == voice["name"]
        )
        cost = count * RATES_USD_PER_MILLION[voice["model"]] / 1_000_000
        details[voice["name"]] = {"characters": count, "worst_case_usd": cost}
        total += cost
    return details, total


def save_state(entries, completed_keys=None):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    previous = load_manifest()
    desired = {entry["key"]: entry for entry in entries}
    completed = set(desired) if completed_keys is None else set(completed_keys)
    saved = dict(previous)
    for key in completed:
        if key in desired:
            saved[key] = desired[key]
    ordered = [saved[entry["key"]] for entry in entries if entry["key"] in saved]
    preserved_avatar_entries = [
        entry
        for key, entry in saved.items()
        if key.startswith("avatar:") and key not in desired
    ]
    ordered.extend(preserved_avatar_entries)
    MANIFEST_PATH.write_text(json.dumps({"entries": ordered}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    file_map = {
        key: f"audio/{entry['filename']}"
        for key, entry in saved.items()
        if (
            key in desired
            and entry.get("sha256") == desired[key].get("sha256")
            or key.startswith("avatar:")
        )
        and (OUTPUT / entry["filename"]).is_file()
    }
    MAP_PATH.write_text(
        "window.EduardAudioFiles = "
        + json.dumps(file_map, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )


def get_access_token():
    if not CLI.is_file() or not PYTHON.is_file():
        raise RuntimeError("The project-local Google Cloud CLI/Python setup is incomplete.")
    environment = os.environ.copy()
    environment["CLOUDSDK_PYTHON"] = str(PYTHON)
    environment["CLOUDSDK_CONFIG"] = str(CONFIG)
    environment["CLOUDSDK_CORE_PROJECT"] = PROJECT
    result = subprocess.run(
        f'"{CLI}" auth application-default print-access-token',
        shell=True,
        capture_output=True,
        text=True,
        check=False,
        env=environment,
    )
    if result.returncode or not result.stdout.strip():
        raise RuntimeError("Could not obtain an ADC access token; token contents were not displayed.")
    return result.stdout.strip()


def ssml_for(text):
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    return (
        '<speak><prosody rate="92%">'
        + '<break time="250ms"/>'.join(f"<s>{escape(sentence)}</s>" for sentence in sentences if sentence)
        + "</prosody></speak>"
    )


def synthesize(entry, token):
    voice = next(item for item in VOICES if item["name"] == entry["voice"])
    synthesis_input = (
        {"ssml": ssml_for(entry["text"])}
        if voice["model"] == "WaveNet"
        else {"text": entry["text"]}
    )
    request_data = {
        "input": synthesis_input,
        "voice": {"languageCode": "nl-NL", "name": voice["name"]},
        "audioConfig": {"audioEncoding": "MP3", "speakingRate": 0.92},
    }
    request = urllib.request.Request(
        "https://texttospeech.googleapis.com/v1/text:synthesize",
        data=json.dumps(request_data, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json; charset=utf-8",
            "x-goog-user-project": PROJECT,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            result = json.loads(response.read())
    except urllib.error.HTTPError as error:
        raise RuntimeError(
            f"{entry['key']} synthesis failed with HTTP {error.code}; no retries or fallbacks were attempted."
        ) from None
    except urllib.error.URLError as error:
        raise RuntimeError(f"{entry['key']} synthesis could not reach Google TTS; no retry was attempted.") from None

    audio = base64.b64decode(result["audioContent"], validate=True)
    if len(audio) < 1024 or not (
        audio.startswith(b"ID3")
        or (len(audio) > 1 and audio[0] == 0xFF and audio[1] & 0xE0 == 0xE0)
    ):
        raise RuntimeError(f"{entry['key']} response was not a valid MP3.")
    path = OUTPUT / entry["filename"]
    path.write_bytes(audio)
    return len(audio)


def main():
    parser = argparse.ArgumentParser(description="Generate and cache Dutch narration MP3s.")
    parser.add_argument("--generate", action="store_true", help="send only changed narration to Google TTS")
    parser.add_argument("--only-country", action="append", help="limit synthesis to a country, territory, or region code or exact name; may be repeated")
    parser.add_argument("--allow-personal-content", action="store_true", help="explicitly allow the user-approved personal stories selected with --only-country")
    args = parser.parse_args()

    if args.allow_personal_content and not args.only_country:
        parser.error("--allow-personal-content requires one or more --only-country selections.")

    previous = load_manifest()
    entries = country_entries() + planet_entries()
    voice_counts = assign_voices(entries, previous)
    pending = []
    for entry in entries:
        voice = next(item for item in VOICES if item["name"] == entry["voice"])
        digest = fingerprint(entry["text"], entry["voice"])
        saved = previous.get(entry["key"], {})
        filename = saved.get("filename", f"{slug(entry['key'].replace(':', '-'))}.mp3")
        entry.update({
            "voice": voice["name"],
            "gender": voice["gender"],
            "technology": voice["model"],
            "filename": filename,
            "sha256": digest,
        })
        if saved.get("sha256") != digest or not (OUTPUT / filename).is_file():
            pending.append(entry)

    selected_entries = entries
    if args.only_country:
        matches = []
        for selected in args.only_country:
            selected_matches = [
                entry for entry in entries
                if entry["key"].startswith(("country:", "territory:", "region:"))
                and (
                    entry["countryCode"].casefold() == selected.casefold()
                    or entry["name"].casefold() == selected.casefold()
                )
            ]
            if len(selected_matches) != 1:
                raise RuntimeError(f"--only-country must match one country, territory, or region name or code: {selected}")
            matches.extend(selected_matches)
        if len({entry["key"] for entry in matches}) != len(matches):
            raise RuntimeError("--only-country selections must not contain duplicates.")
        if args.allow_personal_content:
            unapproved = [entry["name"] for entry in matches if entry["key"] not in PERSONAL_CONTENT_APPROVED_KEYS]
            if unapproved:
                raise RuntimeError(
                    "Personal-content opt-in is limited to the approved entries; "
                    f"unapproved selection: {', '.join(unapproved)}."
                )
        selected_entries = matches
        selected_keys = {entry["key"] for entry in matches}
        pending = [entry for entry in pending if entry["key"] in selected_keys]

    personal_pending = [
        entry for entry in pending
        if any(
            re.search(rf"(?<!\w){re.escape(term)}(?!\w)", entry["text"].casefold())
            for term in PERSONAL_CONTENT_TERMS
        )
    ]
    unauthorized_personal = [
        entry for entry in personal_pending
        if not args.allow_personal_content
        or entry["key"] not in PERSONAL_CONTENT_APPROVED_KEYS
    ]
    if unauthorized_personal:
        names = ", ".join(entry["name"] for entry in unauthorized_personal)
        raise RuntimeError(
            f"Changed narration contains personal family details ({names}); "
            "explicit opt-in is required for an approved story via --only-country and --allow-personal-content."
        )

    estimates, total_cost = cost_estimate(pending)
    country_count = sum(item["key"].startswith("country:") for item in entries)
    solar_count = sum(item["key"].startswith("planet:") for item in entries)
    special_count = len(entries) - country_count - solar_count
    print(f"Audio items: {len(entries)} ({country_count} countries, {special_count} special-region narrations, {solar_count} solar narrations)")
    print(f"Voice balance: {', '.join(f'{name}={count}' for name, count in voice_counts.items())}")
    print(f"Projected cost for {len(pending)} changed clip(s), conservatively charging every character:")
    for voice in VOICES:
        detail = estimates[voice["name"]]
        print(f"  {voice['name']}: {detail['characters']} characters, ${detail['worst_case_usd']:.4f} max")
    print(f"Total estimate: ${total_cost:.4f} USD (hard cap ${MAX_ESTIMATED_COST_USD:.2f})")
    print(f"Unchanged cached MP3s: {len(selected_entries) - len(pending)}; new/changed MP3s: {len(pending)}")
    if total_cost > MAX_ESTIMATED_COST_USD:
        raise RuntimeError(
            f"Estimated worst-case cost ${total_cost:.4f} exceeds the "
            f"${MAX_ESTIMATED_COST_USD:.2f} limit; no requests were sent."
        )

    if not args.generate:
        print("Estimate only. Re-run with --generate to synthesize missing or changed clips.")
        return

    if not pending:
        if not args.only_country:
            save_state(entries)
        print("The selected MP3s are current; no Google TTS requests were made." if args.only_country else "All MP3s are current; no Google TTS requests were made.")
        return

    OUTPUT.mkdir(parents=True, exist_ok=True)
    token = get_access_token()
    generated = 0
    try:
        for entry in pending:
            audio_bytes = synthesize(entry, token)
            generated += 1
            print(f"Generated {entry['key']}: {entry['voice']}, {audio_bytes} bytes")
            save_state(entries, {entry["key"]})
    finally:
        token = None

    if not args.only_country:
        save_state(entries)
    if args.allow_personal_content:
        print(f"Complete: generated {generated} MP3s for explicitly approved story selections only.")
    else:
        print(f"Complete: generated {generated} MP3s. No personal story text was sent to Google.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
