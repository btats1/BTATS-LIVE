# BTATS LIVE architecture

## Web overlay delivery

The iPhone cannot reliably render arbitrary web pages inside a ReplayKit Broadcast Upload Extension while another app/game is foregrounded. The supported design in this repository is therefore server-side compositing:

1. The iPhone ReplayKit extension sends clean game video/audio to the VPS using RTMP.
2. MediaMTX receives the phone stream.
3. The compositor opens enabled overlay URLs in headless Chromium and captures a transparent canvas.
4. FFmpeg overlays that canvas on the phone video, mixes Chromium widget audio with phone audio, and forwards the result to the TikTok RTMP destination.

See `SERVER-SETUP.md` for deployment and app configuration.

## Current scope

| Feature | Status |
|---|---|
| Add arbitrary HTTPS source and TikAlert preset | Implemented in app UI |
| Preview, move, resize, enable/disable, save layout | Implemented in app UI; device testing still required |
| Send clean phone broadcast to a VPS RTMP ingest | Experimental iOS ReplayKit workflow |
| Server-side transparent browser overlay composition | Experimental implementation in `server/` |
| Mix widget audio with phone audio | Experimental PulseAudio + FFmpeg path |
| Multi-scene management and per-source audio controls | Not implemented |
| Signed iOS distribution/TestFlight | Requires Apple Developer signing; unsigned workflow is not installable as a normal app |

## Operational requirements

A Linux VPS with Docker Compose, public RTMP ingest, HTTPS API access, adequate CPU/RAM, and a TikTok RTMP URL/key are required. The server pipeline has not been validated against the user's live TikTok account or a physical iPhone in this environment.
