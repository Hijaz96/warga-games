# To do: Guru Vokal's microphone inside AppsWarga

**Goal.** Make Guru Vokal playable when it runs inside AppsWarga. The bird is flown by the pitch of
the player's voice, so the game needs the microphone's raw sound: it asks the web view with the
standard `navigator.mediaDevices.getUserMedia({ audio })` (`guru-vokal/js/mic.js`) and measures
the pitch itself. The dictation bridge built for Huffaz Cilik (bridge 6) doesn't help here: it
returns text, not sound.

**Today.** AppsWarga's web view has no handler for a page's microphone request
(`lib/features/webapp/webapp_page.dart` sets none). So:
- **Android:** the request is refused at once. The game shows "Kebenaran mikrofon ditolak".
- **iOS 15 and later:** WebKit shows its own "allow microphone?" prompt, probably every visit.
  It may already work there, but this hasn't been checked.

In a normal browser (Chrome, Safari, Firefox, over HTTPS) the game already works: the browser asks
once and remembers.

**Two repos, two parts.**
- **A. AppsWarga** (`~/Documents/WORK/AppsWarga`, Flutter): grant the microphone to the web view,
  behind an admin switch, and docs. It ships in an app release.
- **B. Guru Vokal** (`~/Documents/WORK/warga-games`, PR #10): clearer messages inside AppsWarga,
  and two fixes for the permission prompt. It can be merged before A: without A, the game behaves
  as it does now.

---

## 0. The contract (agree this first)

Bridge version **6** (with dictation; AppsWarga 1.8.13). From 6, a page in a mini-app with the
**Microphone** switch (`microphone`) on may call
`getUserMedia({ audio: ... })` and get the microphone, as in a browser. Nothing new to call: the
page uses the web standard, and AppsWarga answers the web view's permission request.

| Case | What the page gets |
|---|---|
| Switch on, the player allows (or allowed before) | A live audio stream |
| Switch on, the player refuses, or refused for good earlier | `NotAllowedError` |
| Switch off | `NotAllowedError`, at once, no prompt |
| A request that also wants the camera, or the camera alone | Refused (`NotAllowedError`); camera stays with `takePhoto` |
| AppsWarga older than 6 | As today (refused on Android; WebKit's prompt on iOS) |

The page tells the cases apart by `window.appswarga.version` (6 or more) and by the error.
`getAppInfo` could also list the mini-app's switches (`capabilities: ['speech', 'microphone']`) so
a page can say "ask the admin" rather than "denied"; optional, see A5.

Lifecycle: the page already gets `appswargaDeactivated` while AppsWarga starts to leave (inactive)
and `appswargaActivated` when it's back. Guru Vokal pauses and closes the microphone on
`appswargaDeactivated` and on `visibilitychange` (hidden).

**As built (AppsWarga, 2026-12-08), A is done:**
- The admin switch is `microphone`, labelled **Microphone**.
- AppsWarga asks the phone for the microphone itself, then grants the web view's request: the
  microphone alone, the switch on, the page on an allowed host. A request that includes the camera
  is refused.
- **`appswargaDeactivated` is no longer sent while AppsWarga's own permission prompt is up** (nor
  during `dictation.start`'s first-use prompts). So B2's `micOpening` workaround isn't needed with
  6+. Keep it only for older apps if it's cheap.
- Right after `appswargaDeactivated`, AppsWarga stops every track of the streams `getUserMedia`
  gave the page. Open the microphone again on `appswargaActivated` or Sambung; don't reuse the old
  stream.
- `getAppInfo` gives `capabilities` (the switches on for the hub), so a page can tell "not switched
  on" (`!capabilities.includes('microphone')`) from "denied".

---

## A. AppsWarga

### A1. Grant the microphone (`lib/features/webapp/webapp_page.dart`)
- [ ] Pass `onPermissionRequest` when the controller is made (line ~182). webview_flutter 4.14
      has it on both platforms (`WebViewPermissionRequest`: `types`, `grant()`, `deny()`):
      ```dart
      _controller = WebViewController.fromPlatformCreationParams(
        params,
        onPermissionRequest: _onPermissionRequest,
      )
      ```
      ```dart
      Future<void> _onPermissionRequest(WebViewPermissionRequest request) async {
        final types = request.types;
        final micOnly = types.isNotEmpty &&
            types.every((t) => t == WebViewPermissionResourceType.microphone);
        if (!micOnly || !_app.allows(WebAppCapability.microphone)) return request.deny();
        _askingMic = true; // see A3
        try {
          final status = await Permission.microphone.request();
          return status.isGranted ? request.grant() : request.deny();
        } finally {
          _askingMic = false;
        }
      }
      ```
- [ ] Only for the page on screen, and only from an allowed host (`webapp_hosts.dart`): the games
      open inside the hub's shortcut, so `nullifye.github.io` is already in its allowed hosts.
- [ ] Refused for good on Android (`isPermanentlyDenied`): deny, and maybe a one-time
      `showAlert`-style note that it can be turned on in Settings › Apps › AppsWarga ›
      Permissions. Don't open Settings on its own.
- [ ] Tests: with a fake request, microphone + switch on + granted → `grant()`; switch off, or
      camera in `types`, or permission refused → `deny()`.

### A2. The switch (`lib/admin/models/miniapp_config_model.dart`)
- [ ] `WebAppCapability.microphone = 'microphone'`, add it to `all`.
- [ ] Admin label in `lib/admin/admin_miniapp_page.dart`, next to `speech`:
      `WebAppCapability.microphone: 'Mikrofon (dalam halaman)'`. Different from **Speech to
      text**: that one is the dictation bridge, this one lets the page hear the sound itself.

### A3. The microphone never left on in the background
Leaving the game (back to the hub, another game) unloads its page, and the web view ends the
page's microphone itself; closing the mini-app closes the web view. The case left is AppsWarga
going to the background with the game page still loaded.
- [ ] Rely first on the page: Guru Vokal closes the microphone on `appswargaDeactivated` and on
      `visibilitychange`. The OS helps too: Android 9+ gives a background app silence, and iOS
      interrupts a web view's capture when the app leaves the front.
- [ ] Safety net (recommended): a small script at page start that wraps `getUserMedia` to keep
      the streams it hands out, and a `window.__appswargaStopMedia()` that stops their tracks.
      Run it together with `appswargaDeactivated` (it must run while the page still runs: the
      script gate holds scripts in the background).
- [ ] **Not while AppsWarga's own prompt is up.** The microphone prompt (`Permission.microphone`,
      and iOS's first-time system prompt) makes the app inactive, which today sends
      `appswargaDeactivated`. While `_askingMic` is true, don't send it and don't stop the
      streams; otherwise the page pauses itself the moment it asks (see B2).
- [ ] Tests (`test/webapp_script_gate_test.dart` or similar): inactive while asking for the
      microphone sends nothing; inactive otherwise sends `appswargaDeactivated` and the stop.

### A4. Permissions text
- [ ] iOS `ios/Runner/Info.plist`, `NSMicrophoneUsageDescription`: today "AppsWarga uses the
      microphone only when you tap the mic button, to turn what you say into text." Widen it to
      cover mini-apps, e.g. "…or when a mini-app you opened asks to listen, such as a singing
      game. Nothing is recorded or kept." Apple reviews this string.
- [ ] Android: `RECORD_AUDIO` is already declared; nothing to add.
- [ ] Privacy: the sound stays in the page (Guru Vokal measures the pitch on the phone and sends
      no audio anywhere). AppsWarga keeps no recording.

### A5. Bridge version and docs (`docs/webapp-bridge.md`)
- [ ] `kWebAppBridgeVersion = 6` (`webapp_bridge.dart`), shared with dictation.
- [ ] A section "The microphone in the page" (switch: `microphone`, version 6) with the table from
      §0, and that the camera stays refused (use `takePhoto`).
- [ ] Optional: `getAppInfo` gains `capabilities` (the switches on for this mini-app).
- [ ] §12 Changelog: version 6, AppsWarga 1.8.13.
- [ ] `docs/webapp-bridge-test.html`: a button that opens the microphone and shows its level, and
      one that stops it.

---

## B. Guru Vokal (`warga-games/guru-vokal/`)

**Done (2026-12-08)**, on the PR #10 branch: the messages and `micHost`/`appMicBlocked` are in
`js/mic.js` (pure, tested in `tests/mic.test.mjs`); `main.js` learns the host when the bridge is
ready. The home note shows up front only when the switch is off (an older AppsWarga may still work
on iOS, so it's said after a refusal). Left: B3, which needs an iPhone.

### B1. Messages inside AppsWarga (`js/main.js`, `micMessage`, and the home note)
- [x] Inside AppsWarga older than 6 (`window.appswarga.version < 6`): the home note and the
      intro error say "Kemas kini AppsWarga untuk bermain dengan suara" instead of the browser
      text. On iOS it may work anyway (WebKit's prompt), so say it only after a refusal there.
- [x] Inside AppsWarga 6+, `denied`: point to the phone's settings for AppsWarga (Tetapan ›
      AppsWarga › Mikrofon), not the browser's. If `getAppInfo` lists the switches and
      `microphone` isn't on: "Mikrofon belum dibuka untuk Arked Warga" (an admin's job).
- [x] `unsupported`'s "cuba buka dalam Chrome atau Safari" stays for other in-app browsers
      (Facebook, Instagram, Telegram).

### B2. The permission prompt
- [x] Calibration (Julat suara) closes on `appswargaDeactivated`
      (`closeCalibration(false)`, js/main.js ~895). The first-time microphone prompt makes
      AppsWarga inactive, so today calibration would close itself as it asks. Until A3 stops that
      event during the prompt, ignore `appswargaDeactivated` while the microphone is still opening
      (`micOpening`). A run is safe: `pause()` does nothing in the intro phase.
- [x] `ASK_MS` (8 s, js/mic.js) gives up on an unanswered prompt. A first-time OS prompt read
      slowly can take longer; inside AppsWarga allow about 20 s, and keep 8 s for web views that
      never ask.

### B3. Sound after the microphone (iOS)
- [ ] Once the microphone is open, iOS can route the page's sound to the earpiece or play it
      quietly (the audio session switches to play-and-record). Guru Vokal plays short notes and a
      sparkle while listening: check they come out of the speaker at normal volume, during a run
      and after it. If not, note it for the AppsWarga team (an `AVAudioSession` option such as
      `defaultToSpeaker`).

### B4. README and tests
- [x] README (Guru Vokal section, "Voice only"): replace "Whether AppsWarga's web view grants the
      microphone needs checking on a phone" with how it works in AppsWarga (bridge 6, the
      Microphone switch on the hub).
- [x] Tests: `micMessage` per case (older AppsWarga, 6+ denied, switch off, other in-app browser).

---

## C. Switching it on
- [ ] AppsWarga admin: turn on **Microphone** for the **Arked Warga** mini-app. The games open inside
      the hub's shortcut, so the switch goes on the hub, not on each game.
- [ ] Release order: Guru Vokal with B (any time) → AppsWarga with bridge 6 → turn the switch on.

---

## D. Test on phones

**In a normal browser** (`https://nullifye.github.io/warga-games/guru-vokal/`, or the dev server)
- [ ] Chrome on Android, Safari on iPhone, Chrome and Safari on a computer: the prompt appears once
      at Mula; singing flies the bird; refusing shows the denied message; allowing and pressing
      Mula again works.
- [ ] Another tab or app mid-run: the run pauses and the browser's microphone indicator goes off.

**Inside AppsWarga** (both platforms)
- [ ] First use: the system prompt appears once, at Mula (and once from Julat suara on a fresh
      install). Calibration doesn't close while it asks.
- [ ] Refuse: the denied message points to the phone's settings. Allow in Settings, come back,
      press Mula: it works.
- [ ] Switch off on the hub: refused at once, no prompt.
- [ ] Sing a whole course; the voice meter follows the note; the bird climbs and drops.
- [ ] Home button mid-run, come back: the run is paused, no microphone indicator while away
      (iOS orange dot, Android green dot), Sambung opens it again.
- [ ] Back to the hub mid-run, then another game: no microphone indicator.
- [ ] iOS: the game's sounds come out of the speaker at normal volume while and after listening.
