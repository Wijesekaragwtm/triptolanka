# Custom Hero Safari Video

To use your own custom safari or wildlife motion graphics video in the Hero background:

1. Place your video file here:
   `frontend/public/videos/hero-safari.mp4`

2. Recommended video specifications for luxury web performance:
   - Format: MP4 (H.264 video codec, AAC audio or no audio track)
   - Resolution: 1920x1080 (1080p) or 1280x720 (720p)
   - Framerate: 24 fps or 30 fps
   - Bitrate: 1.5 Mbps to 2.5 Mbps
   - File size: under 5 MB (ideal for instant loading on mobile and desktop)
   - Loop duration: 8 to 15 seconds seamless loop

3. Then pass `videoSrc="/videos/hero-safari.mp4"` to `<HeroVideoBackdrop />` in `src/App.tsx`.
