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


def save_audio_index(entry):
    key = entry["key"]
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    entries = [item for item in manifest["entries"] if item.get("key") != key]
    entries.append(entry)
    MANIFEST_PATH.write_text(
        json.dumps({"entries": entries}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    source = MAP_PATH.read_text(encoding="utf-8")
    mapping = json.loads(source.split("=", 1)[1].strip().rstrip(";"))
    mapping[key] = f"audio/{entry['filename']}?v=1.6-avatar"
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

    key = intro.get("audioKey")
    if not isinstance(key, str) or not key.startswith("avatar:"):
        raise RuntimeError("The avatar introduction must use a unique avatar: audio key.")
    entry = {
        "key": key,
        "name": intro.get("name", "Eduard"),
        "text": intro["text"],
        "voice": voice["name"],
        "gender": voice["gender"],
        "technology": voice["model"],
        "filename": intro["filename"],
        "sha256": generator.fingerprint(intro["text"], voice["name"]),
    }
    previous = generator.load_manifest().get(key, {})
    audio_path = generator.OUTPUT / entry["filename"]
    changed = previous.get("sha256") != entry["sha256"] or not audio_path.is_file()
    estimates, cost = generator.cost_estimate([entry] if changed else [])
    print(f"Language: {language}; voice: {voice['name']} ({voice['gender']}, {voice['model']})")
    print(f"Projected cost for {1 if changed else 0} changed clip(s): ${cost:.4f} USD (hard cap ${MAX_ESTIMATED_COST_USD:.2f})")
    print(f"Unchanged clip: {not changed}")
    if cost > MAX_ESTIMATED_COST_USD:
        raise RuntimeError("The estimated cost exceeds the configured limit; no requests were sent.")
    if not args.generate:
        print("Estimate only. Re-run with --generate to create the local MP3.")
        return
    if changed:
        token = generator.get_access_token()
        try:
            size = generator.synthesize(entry, token)
        finally:
            token = None
        print(f"Generated {entry['filename']}: {size} bytes")
    save_audio_index(entry)
    print("The Dutch introduction is indexed locally; other languages were not generated.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
