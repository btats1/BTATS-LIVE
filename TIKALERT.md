# TikAlert in BTATS LIVE

1. Open BTATS LIVE and tap **إضافة TikAlert (آخر إعجاب)**.
2. The TikAlert widget is added to the preview. Move it by dragging the overlay and resize it with the corner handle or the width/height controls.
3. Use **إيقاف** / **تشغيل** beside the source to hide or show it.
4. Save is automatic; the layout and enabled state persist on the device.
5. When starting the experimental iOS broadcast workflow, the workflow prefers an enabled `tikalert-eg.com` source over other enabled sources.

## Important streaming limitation

The in-app WebView preview is not the same as a live-stream compositor. iOS may suspend a WebView when the app is backgrounded for ReplayKit, so this repository's current snapshot-based broadcast prototype cannot guarantee that a changing web widget reaches viewers. Reliable web overlays require the server-side compositor described in `ARCHITECTURE.md` (headless browser + video/audio mixer). This update wires the TikAlert URL into the existing app and workflow; it does not implement that missing server.
