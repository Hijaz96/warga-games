# To do: Huffaz Cilik voice check inside AppsWarga (native speech bridge)

**Goal.** Make the Ujian Lisan voice check work when Huffaz Cilik runs inside AppsWarga. Today it
can't: Android's web view has no speech recognition, and iOS's web view refuses the speech service
(`service-not-allowed`), so the game falls back to Semak Sendiri. AppsWarga already does native
speech-to-text (`lib/core/dictation.dart`, package `speech_to_text`, used by the Journal and Leo
mic buttons). The game will use that through the web-app bridge.

**Two repos, two parts.**
- **A. AppsWarga** (`~/Documents/WORK/AppsWarga`, Flutter): a `dictation.*` bridge handler,
  Arabic in `dictation.dart`, a `speech` capability, and docs. It ships in an app release.
- **B. Huffaz Cilik** (`~/Documents/WORK/warga-games`, branch `feat/huffaz-cilik`, PR #12): a
  second recogniser in `recite.js` that uses the bridge. The screen, word matching, Bantu and marks
  stay the same.

B can be written and tested before A ships: without the bridge, the game behaves as it does now.

---

## 0. The contract (agree this first)

Bridge version **6**. The page checks `window.appswarga.version >= 6` before calling.

| Call | Options | Reply |
|---|---|---|
| `dictation.start` | `language`: `'ar'` (also `'ms'`, `'en'`); `pauseFor`: seconds of silence before it stops (default 3, max 10); `listenFor`: seconds at most (default 60, max 60) | `{}` once it is listening |
| `dictation.stop` | — | `{}`; the last words still arrive as an event, then the end event |
| `dictation.cancel` | — | `{}`; no more events for that session |

Events on `window`:

| Event | `event.detail` | When |
|---|---|---|
| `appswargaDictation` | `{ words: string, done: boolean }` | The words heard so far **in this session**, each time they change (the whole transcript, not just the new part); `done: true` with the last of them |
| `appswargaDictationEnd` | `{ problem: null \| 'noMatch' \| 'denied' \| 'unavailable' \| 'failed' }` | Exactly once per session, when listening stops for any reason |

Errors from `dictation.start`: `CAPABILITY_NOT_ENABLED` (switch `speech` off for this mini-app),
`PERMISSION_DENIED`, `NOT_AVAILABLE` (no recogniser, or none for the language), `BUSY` (another
session is running), `INVALID_ARGUMENT`. An app older than version 6 answers `UNKNOWN_HANDLER`.

Why the whole transcript each time: `speech_to_text` gives `recognizedWords` as the session's
full text. The page treats it as "still being heard" until `done`, then as settled. That fits
`recite.js`'s `onHeard(settled, interim)` without diffing.

---

## A. AppsWarga

### A1. Arabic in dictation (`lib/core/dictation.dart`)
- [ ] `pickDictationLocale`: accept `'ar'`. Preferred tags: `ar-SA`, then `ar-AE`, `ar-EG`, then
      any `ar-*`. Today any code other than `ms` becomes `en`; keep that behaviour for `ms` and
      `en`.
- [ ] `Dictation.start`: add optional `pauseFor` and `listenFor` (defaults 3 s / 60 s, today's
      values) so Journal and Leo don't change. Pass them through to `SpeechListenOptions`.
- [ ] Consider `autoPunctuation: false` for `ar` (the game strips punctuation anyway; it may also
      stop the recogniser "correcting" recitation into prose).
- [ ] Check the existing callers still compile and behave the same:
      `widgets/dictation_mic_button.dart:175`, `features/clockin/clock_in_page.dart:4982, 5623`.
- [ ] Tests (`test/dictation_platform_test.dart`): `pickDictationLocale('ar', …)` picks `ar-SA`,
      falls back to another `ar-*`, and names `ar-SA` with an empty list.

### A2. The capability switch (`lib/admin/models/miniapp_config_model.dart`)
- [ ] `WebAppCapability.speech = 'speech'`, add it to `all`.
- [ ] Admin label in `lib/admin/admin_miniapp_page.dart` (next to line 846):
      `WebAppCapability.speech: 'Speech to text'`.

### A3. The host side (`lib/features/webapp/webapp_bridge.dart`, `WebAppHost`)
- [ ] Add to `WebAppHost`:
      `Future<void> startDictation({required String language, required Duration pauseFor, required Duration listenFor})`,
      `Future<void> stopDictation()`, `Future<void> cancelDictation()`.
- [ ] Implement them in `webapp_page.dart` over `PlatformDictation.instance`:
  - `onWords(words, done)` → `_emit('appswargaDictation', {'words': words, 'done': done})`.
  - `onEnd(problem)` → `_emit('appswargaDictationEnd', {'problem': problem?.name})`.
  - Keep a session id, so a cancelled session's late callbacks are dropped.
- [ ] Cancel the session when the page goes away or to the background: in `dispose()` (line 228),
      on navigation (`onPageStarted`), and on `AppLifecycleState.paused`/`inactive` (the
      `_lifecycle` listener at line 166). The game already stops listening on
      `appswargaDeactivated`, but the app must not rely on the page.

### A4. The handler (`webapp_bridge.dart`, `_dispatch`)
- [ ] `case 'dictation.start'`: check the capability (`shortcut.allows(WebAppCapability.speech)`,
      else `CAPABILITY_NOT_ENABLED`); validate `language` (`ar`/`ms`/`en`) and clamp
      `pauseFor`/`listenFor`, else `INVALID_ARGUMENT`; answer `BUSY` while a session runs.
      **Don't** use `_device()`: its busy flag would block the camera, QR and so on for the whole
      session. Keep a separate `_dictating` flag, cleared on the end event.
- [ ] Map start-up failures: `DictationProblem.denied` → `PERMISSION_DENIED`,
      `unavailable` → `NOT_AVAILABLE`.
- [ ] `case 'dictation.stop'`, `case 'dictation.cancel'`: answer `{}` even when nothing is
      running.
- [ ] `kWebAppBridgeVersion = 6`.
- [ ] Tests (`test/webapp_bridge_test.dart`, with `test/dictation_fakes.dart`): capability off →
      `CAPABILITY_NOT_ENABLED`; bad language → `INVALID_ARGUMENT`; a second start → `BUSY`; words
      and the end event reach the page in order; cancel stops events; another handler (e.g.
      `scanQr`) still works during a session.

### A5. Permissions text
- [ ] iOS `ios/Runner/Info.plist`: `NSMicrophoneUsageDescription` and
      `NSSpeechRecognitionUsageDescription` say "when you tap the mic button, to turn what you say
      into text". Widen them to cover webapps (e.g. "…or when a webapp you opened asks to listen,
      such as a recitation check"). Apple reviews these strings.
- [ ] Android: `RECORD_AUDIO` is already declared; nothing to add.

### A6. Docs (`docs/webapp-bridge.md`)
- [ ] §5: a `dictation.start` / `dictation.stop` / `dictation.cancel` section (switch: `speech`,
      version 6), with the table from §0 above and a short example.
- [ ] §6 Events: `appswargaDictation`, `appswargaDictationEnd`.
- [ ] §9 Errors: nothing new (reuses existing codes); list which ones these calls return.
- [ ] §12 Changelog: version 6, the AppsWarga version it ships in.
- [ ] Privacy note: the phone's recogniser may send audio to Apple or Google; AppsWarga keeps
      no recording (as `dictation.dart` already says).
- [ ] `docs/webapp-bridge-test.html`: buttons to start/stop dictation and show the events.

---

## B. Huffaz Cilik (`warga-games/huffaz-cilik/`)

### B1. A bridge recogniser (`js/recite.js`)
- [ ] `bridgeSpeech()`: true when `window.appswarga?.ready && window.appswarga.version >= 6`.
- [ ] `speechSupported()`: `bridgeSpeech() || Boolean(Recognition())`.
- [ ] Inside `createReciter`, pick the engine once: the bridge when `bridgeSpeech()`, else the
      Web Speech API as today. Same returned interface (`start`, `stop(wait)`, `dispose`,
      `running`), same callbacks.
- [ ] Bridge engine:
  - `start()`: `callHandler('dictation.start', { language: 'ar', pauseFor: 6, listenFor: 60 })`.
    A pause between ayat is often longer than 3 s, hence 6.
  - On `appswargaDictation`: `done ? onHeard(words, '') : onHeard('', words)`.
  - On `appswargaDictationEnd`: `problem` null or `'noMatch'` while still wanted → start a new
    session (as the Web Speech engine restarts after a silence; keep the quick-end guard from
    `QUICK_END_MS` / `QUICK_ENDS`). `'denied'` → `onError('denied')`; `'unavailable'` →
    `onError('language-not-supported')` (remembered as `speechOff`); `'failed'` →
    `onError('service')`.
  - A start that answers `CAPABILITY_NOT_ENABLED`, `NOT_AVAILABLE` or `UNKNOWN_HANDLER` →
    `onError('service')`; `PERMISSION_DENIED` → `onError('denied')`; `BUSY` → cancel, then
    retry once.
  - `stop()`: `dictation.stop`, resolve after `appswargaDictationEnd` (or `wait` ms).
    `dispose()`: `dictation.cancel`, remove the listeners.
  - Events from an older session must not reach a newer one: count sessions, and ignore events
    after `dispose()` (as `live`/`rec` do for Web Speech).
- [ ] The settled/interim fit: one session's words come as one growing interim, then settle on
      `done`. `oral.js`'s `heard()` already aligns interim words from `base.next`, and
      `finishOral()` takes in a view that never settled, so `oral.js` should need no change.
      Check this with a long surah (Al-Fajr, 30 ayat).

### B2. Screens and text
- [ ] `js/oral.js` `renderOralNote`: inside AppsWarga, the note says the phone's own speech
      recognition is used.
- [ ] `index.html` `#dlg-mic`: today it says the voice goes to the *browser's* service. Make it
      "…perkhidmatan pengecaman suara telefon atau pelayar (Google atau Apple)…".
- [ ] The `denied` toast: in AppsWarga, point to the phone's settings for AppsWarga, not the Mac's
      (`SPEECH_FAILED.denied` in `oral.js`).
- [ ] README (Huffaz Cilik section, Ujian Lisan): how it works in AppsWarga, and that it needs
      bridge version 6 and the `speech` switch.

### B3. Tests (`tests/recite.test.mjs`)
- [ ] A fake `window.appswarga` (`ready`, `version: 6`, `callHandler` recording calls) that fires
      `appswargaDictation` / `appswargaDictationEnd` on a fake `window`.
- [ ] Partial words arrive as interim; `done` settles them; a `noMatch` end while wanted starts a
      new session; `stop()` waits for the end event; `dispose()` cancels and drops late events.
- [ ] Each error and start reply maps to the right `onError` code.
- [ ] Version 5 (or no bridge) → the Web Speech engine is used, as today.

---

## C. Switching it on
- [ ] AppsWarga admin: turn on **Speech to text** for the **Arked Warga** mini-app. The games open
      inside the hub's shortcut (`nullifye.github.io` is in its allowed hosts), so the switch goes
      on the hub, not on each game.
- [ ] Release order: AppsWarga with bridge 6 → turn the switch on → Huffaz Cilik's bridge engine
      (it can be merged earlier; it only turns on with version 6).

---

## D. Test on phones (both platforms, inside AppsWarga)
- [ ] First use: the iOS prompts (microphone, then speech recognition) and the Android
      microphone prompt appear once. Refusing gives the `denied` toast and Semak Sendiri.
- [ ] Recite An-Nas, Al-Ikhlas and a long one (Al-Fajr): words light up while reciting; pauses
      between ayat don't end the test; Bantu, the hint after 6 s, Selesai and the marks all work.
- [ ] Sambung Ayat: the qari plays first, then the mic. **iOS audio session risk:** after
      `speech_to_text` has used the microphone, the web view's audio can come out quietly or from
      the earpiece. Play the qari after an oral test and check the volume and speaker.
- [ ] Put AppsWarga in the background mid-recitation, come back: no session left running, and
      the mic button is back to "start".
- [ ] Android phone without Google's speech services, or with Arabic missing: `NOT_AVAILABLE` →
      "tidak dapat mengecam bahasa Arab" toast, Semak Sendiri, remembered.
- [ ] An older AppsWarga (version 5): Semak Sendiri as today, no errors.
- [ ] Recognition quality: compare with Chrome on the same recitations. If Arabic recitation is
      poor on one platform, note it in the oral note (it is labelled beta already).

---

## Open questions
- Should `dictation.start` also be allowed for other webapps? The capability switch keeps it
  per mini-app, so yes, but only where an admin turns it on.
- Android on-device Arabic: `dictation.dart` tries on-device first, then online. Check that the
  on-device retry doesn't add a noticeable delay at the start of each restarted session (the
  game restarts sessions after every silence).
- Battery and data: a 60 s session restarted after each pause, for a whole surah. Probably fine;
  check on a mid-range Android phone.
