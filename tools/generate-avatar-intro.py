import argparse
import importlib.util
import json
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG_PATH = ROOT / "avatar-intro.json"
AUDIO_SCRIPT = ROOT / "tools" / "generate-audio.py"
MANIFEST_PATH = ROOT / "audio" / "manifest.json"
MAP_PATH = ROOT / "audio-map.js"
MAX_ESTIMATED_COST_USD = 0.25


def load_audio_generator():
    spec = importlib.util.spec_from_file_location("eduard_audio_generator", AUDIO_SCRIPT)
    if not spec or not spec.loader:
        raise RuntimeError("The shared audio generator could not be loaded.")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def save_audio_index(entries):
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    replacements = {entry["key"]: entry for entry in entries}
    saved = []
    seen = set()
    for existing in manifest["entries"]:
        key = existing.get("key")
        if key in replacements:
            saved.append(replacements[key])
            seen.add(key)
        else:
            saved.append(existing)
    saved.extend(entry for entry in entries if entry["key"] not in seen)
    MANIFEST_PATH.write_text(
        json.dumps({"entries": saved}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    source = MAP_PATH.read_text(encoding="utf-8")
    mapping = json.loads(source.split("=", 1)[1].strip().rstrip(";"))
    for entry in entries:
        mapping[entry["key"]] = f"audio/{entry['filename']}?v=1.8-universe"
    MAP_PATH.write_text(
        "window.EduardAudioFiles = "
        + json.dumps(mapping, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser(description="Generate a local Dutch Eduard-host introduction.")
    parser.add_argument("--generate", action="store_true", help="send the Dutch text to the existing Google Cloud TTS API")
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG_PATH, help="host narration config JSON")
    args = parser.parse_args()

    generator = load_audio_generator()
    config = json.loads(args.config.read_text(encoding="utf-8"))
    language = config["activeLanguage"]
    if language != "nl":
        raise RuntimeError("Only the Dutch avatar introduction is enabled for this preview.")
    intro = config["translations"].get(language)
    if not intro or not intro.get("text"):
        raise RuntimeError("The active avatar introduction text is empty.")

    voice = next((item for item in generator.VOICES if item["name"] == intro["voice"]), None)
    if not voice or voice["gender"] != "Man":
        raise RuntimeError("The avatar introduction must use one of the approved Dutch male voices.")

    segments = intro.get("segments")
    if segments:
        if not isinstance(segments, list):
            raise RuntimeError("The narration segments must be a list.")
        source_entries = segments
    else:
        source_entries = [intro]

    entries = []
    for segment in source_entries:
        key = segment.get("audioKey", intro.get("audioKey"))
        text = segment.get("text")
        filename = segment.get("filename", intro.get("filename"))
        if not isinstance(key, str) or not key.startswith("avatar:"):
            raise RuntimeError("Every narration segment must have a unique avatar: audio key.")
        if not isinstance(text, str) or not text.strip():
            raise RuntimeError(f"Narration segment {key} has no text.")
        if not isinstance(filename, str) or not filename.endswith(".mp3"):
            raise RuntimeError(f"Narration segment {key} must have an MP3 filename.")
        entries.append({
            "key": key,
            "name": intro.get("name", "Eduard"),
            "text": text,
            "voice": voice["name"],
            "gender": voice["gender"],
            "technology": voice["model"],
            "filename": filename,
            "sha256": generator.fingerprint(text, voice["name"]),
        })

    if len({entry["key"] for entry in entries}) != len(entries):
        raise RuntimeError("Narration segment audio keys must be unique.")
    if len({entry["filename"] for entry in entries}) != len(entries):
        raise RuntimeError("Narration segment filenames must be unique.")

    previous = generator.load_manifest()
    pending = [
        entry for entry in entries
        if previous.get(entry["key"], {}).get("sha256") != entry["sha256"]
        or not (generator.OUTPUT / entry["filename"]).is_file()
    ]
    estimates, cost = generator.cost_estimate(pending)
    print(f"Language: {language}; voice: {voice['name']} ({voice['gender']}, {voice['model']})")
    print(f"Projected cost for {len(pending)} changed clip(s): ${cost:.4f} USD (hard cap ${MAX_ESTIMATED_COST_USD:.2f})")
    print(f"Unchanged clips: {len(entries) - len(pending)}")
    if cost > MAX_ESTIMATED_COST_USD:
        raise RuntimeError("The estimated cost exceeds the configured limit; no requests were sent.")
    if not args.generate:
        print("Estimate only. Re-run with --generate to create the local MP3.")
        return

    if pending:
        token = generator.get_access_token()
        try:
            for entry in pending:
                size = generator.synthesize(entry, token)
                print(f"Generated {entry['filename']}: {size} bytes")
        finally:
            token = None
    save_audio_index(entries)
    print(f"The Dutch introduction is indexed locally ({len(pending)} generated clip(s)); other languages were not generated.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
