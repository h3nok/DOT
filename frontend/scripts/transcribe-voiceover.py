"""Word timestamps for every mastered take in a film narration run, for its subtitles.

Runs locally (offline) in the voice image. Writes <run>/words.json: one entry per master take,
with each recognized word's start and end in seconds from the start of that take. The words are
used only for timing; the subtitles always show the approved script.
"""

import argparse
import json
import pathlib

from faster_whisper import WhisperModel


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--run", required=True)
    args = parser.parse_args()
    run = pathlib.Path(args.run)
    manifest = json.loads((run / "manifest.json").read_text(encoding="utf-8"))
    try:
        model = WhisperModel("small.en", device="cuda", compute_type="float16", download_root="/hf-cache/asr")
    except Exception:
        model = WhisperModel("small.en", device="cpu", compute_type="int8", download_root="/hf-cache/asr")
    takes = []
    def recognize(path, prompt):
        segments, _ = model.transcribe(
            path, language="en", beam_size=5, word_timestamps=True, vad_filter=False, initial_prompt=prompt
        )
        return [
            {"word": word.word.strip(), "start": round(word.start, 3), "end": round(word.end, 3)}
            for segment in segments
            for word in (segment.words or [])
            if word.word.strip()
        ]

    for line in manifest["lines"]:
        script = line.get("speech") or line["text"]
        # The script is the prompt, so recognition follows its spelling of names and terms.
        words = recognize(str(run / line["file"]), script)
        # Whisper can skip speech that repeats its prompt; then listen again without one.
        if len(words) < 0.85 * len(script.split()):
            retry = recognize(str(run / line["file"]), None)
            if len(retry) > len(words):
                words = retry
        takes.append({"text": line["text"], "file": line["file"], "words": words})
        print(f"{len(words):3d} words  {line['text'][:70]}", flush=True)
    (run / "words.json").write_text(json.dumps({"takes": takes}, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {run / 'words.json'}", flush=True)


if __name__ == "__main__":
    main()
