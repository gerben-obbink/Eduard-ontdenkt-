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
DATA = ROOT / "europe.js"
WHEEL = ROOT / "wheel.js"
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
PRIVATE_COUNTRY_NAMES = {"Nederland", "Estland", "Luxemburg", "Oekraïne", "Spanje"}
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
    block = source.split("const europeFlags = [", 1)[1].split("];", 1)[0]
    countries = []
    for line in block.splitlines():
        line = line.strip().rstrip(",")
        if line:
            row = json.loads(line)
            name, _lat, _lon, where, fact, *_rest = row
            story = " ".join(part for part in (where, fact) if part)
            countries.append({"key": f"country:{name}", "name": name, "text": f"Dit is de vlag van {name}. {story}"})

    wheel_source = WHEEL.read_text(encoding="utf-8")
    for row in re.findall(
        r"\['(Japan|Zuid-Afrika|Brazilië|Australië)',(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),'([^']*)','([^']*)','[^']*','[^']*'\]",
        wheel_source,
    ):
        name, _lat, _lon, where, fact = row
        countries.append({
            "key": f"country:{name}",
            "name": name,
            "text": f"Dit is de vlag van {name}. {where} {fact}".strip(),
        })
    names = [entry["name"] for entry in countries]
    if not countries or len(names) != len(set(names)):
        raise RuntimeError("The country list is empty or contains duplicate names.")
    if not PRIVATE_COUNTRY_NAMES.issubset(names):
        raise RuntimeError("The country list is missing one or more safe story overrides.")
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
        if saved and saved.get("voice") in usage:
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


def save_state(entries):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps({"entries": entries}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    file_map = {entry["key"]: f"audio/{entry['filename']}" for entry in entries}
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
    parser = argparse.ArgumentParser(description="Generate and cache safe, general Dutch narration MP3s.")
    parser.add_argument("--generate", action="store_true", help="send only changed, non-personal narration to Google TTS")
    args = parser.parse_args()

    previous = load_manifest()
    entries = country_entries() + planet_entries()
    voice_counts = assign_voices(entries, previous)
    estimates, total_cost = cost_estimate(entries)
    if total_cost > MAX_ESTIMATED_COST_USD:
        raise RuntimeError(
            f"Estimated worst-case cost ${total_cost:.4f} exceeds the "
            f"${MAX_ESTIMATED_COST_USD:.2f} limit; no requests were sent."
        )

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

    country_count = sum(item["key"].startswith("country:") for item in entries)
    solar_count = sum(item["key"].startswith("planet:") for item in entries)
    print(f"Audio items: {len(entries)} ({country_count} countries, {solar_count} solar narrations)")
    print(f"Voice balance: {', '.join(f'{name}={count}' for name, count in voice_counts.items())}")
    print("Projected cost at official list rates, conservatively charging every character:")
    for voice in VOICES:
        detail = estimates[voice["name"]]
        print(f"  {voice['name']}: {detail['characters']} characters, ${detail['worst_case_usd']:.4f} max")
    print(f"Total estimate: ${total_cost:.4f} USD (hard cap ${MAX_ESTIMATED_COST_USD:.2f})")
    print(f"Unchanged cached MP3s: {len(entries) - len(pending)}; new/changed MP3s: {len(pending)}")

    if not args.generate:
        print("Estimate only. Re-run with --generate to synthesize missing or changed clips.")
        return

    if not pending:
        save_state(entries)
        print("All MP3s are current; no Google TTS requests were made.")
        return

    OUTPUT.mkdir(parents=True, exist_ok=True)
    token = get_access_token()
    generated = 0
    try:
        for entry in pending:
            audio_bytes = synthesize(entry, token)
            generated += 1
            print(f"Generated {entry['key']}: {entry['voice']}, {audio_bytes} bytes")
            save_state(entries)
    finally:
        token = None

    print(f"Complete: generated {generated} MP3s. No personal story text was sent to Google.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
