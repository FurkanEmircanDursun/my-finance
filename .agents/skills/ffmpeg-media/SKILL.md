---
name: ffmpeg-media
description: "Command-line audio/video processing with FFmpeg, Edge TTS (free neural voiceover), and Faster-Whisper subtitles: cutting, resizing/cropping for 9:16 Reels/Shorts or 16:9, auto-ducking audio mixes, burning ASS/SRT captions, GIF optimization, and hardware-accelerated MP4 exports."
---

# FFmpeg, Edge TTS & Media Pipeline

Use local `ffmpeg`, `edge-tts`, and (when present) `faster-whisper` for deterministic, scriptable audio/video engineering.

## Installed Local Tools
- `ffmpeg` (Windows WinGet PATH)
- `edge-tts` (`~/.local/bin/edge-tts.exe`, no API key required)

## Core Workflows

### 1. Generate Neural Voiceover + Word-Timing Subtitles (`edge-tts`)
```powershell
edge-tts --voice tr-TR-AhmetNeural --text "Metin buraya" --write-media out.mp3 --write-subtitles out.vtt
# Popular voices: tr-TR-AhmetNeural, tr-TR-EmelNeural, en-US-AndrewNeural, en-US-AriaNeural
```

### 2. Inspect Media Before Any Edit
Always probe streams, resolution, FPS, and audio channels first:
```powershell
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate,channels -of default=noprint_wrappers=1 input.mp4
```

### 3. Safe Reels / Shorts (1080x1920) Scale + Center Crop
```powershell
ffmpeg -y -i input.mp4 -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart reels.mp4
```

### 4. Voiceover + Background Music Auto-Ducking (`sidechaincompress`)
```powershell
ffmpeg -y -i video.mp4 -i voice.mp3 -i music.mp3 -filter_complex "[2:a]volume=0.35[bg];[bg][1:a]sidechaincompress=threshold=0.02:ratio=8:attack=50:release=400[ducked];[ducked][1:a]amix=inputs=2:duration=longest:normalize=0[aout]" -map 0:v -map "[aout]" -c:v copy -c:a aac -b:a 192k -shortest output.mp4
```

### 5. Burn Styled Subtitles (Windows Path Escaping!)
On Windows, escape drive colons (`C\:/...`) and use forward slashes inside `-vf subtitles=...` / `ass=...`:
```powershell
ffmpeg -y -i input.mp4 -vf "ass='C\:/path/to/captions.ass'" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a copy subtitled.mp4
```

## Guardrails
- Always verify `-pix_fmt yuv420p` and `-movflags +faststart` for web/mobile compatibility.
- Verify output duration, video/audio sync, and file size with `ffprobe` after every render.
- Never overwrite source footage in place; write to a separate output path first.
