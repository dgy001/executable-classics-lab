# 典境 MVP · Failure and Solution Log

## 2026-08-27 · Source HTML opened directly and rendered blank

- Task: Open the Vite MVP in the desktop in-app browser.
- Stage: Runtime delivery.
- Expected: The application loads as a usable page.
- Observed failure and evidence: The user saw a white screen while the tab URL was a `file://` path to `index.html`.
- Root cause: A Vite source entry that imports `/src/main.ts` was opened as a static local file instead of through the Vite server.
- Attempts: Claimed the existing local-file tab; direct navigation was blocked by browser URL policy. Opened the live server URL in a fresh tab.
- Solution: Serve and open the app at `http://127.0.0.1:8791/`.
- Verification: Browser DOM snapshot showed the complete entry screen at the HTTP URL with zero console errors.
- Prevention rule: Never hand off a Vite source `index.html` as a `file://` deliverable; verify the exact live URL in the same browser the user will use.
- Status: resolved

## 2026-08-27 · Invented game HUD replaced the requested MVP interaction

- Task: Make the generated cultural scene feel interactive.
- Stage: Product definition and frontend implementation.
- Expected: One generated ancient-painting scene with three interactions only: click to enter, long-press to explain, and free text to change the world.
- Observed failure and evidence: Successive versions added visible hotspots, suggested actions, an identity card, action counts, discovery counts, dialogue panels, and generic game-state language. The user rejected the result as not what they asked for.
- Root cause: The implementation solved the substitute problem “make a chat UI feel game-like” instead of implementing coordinate-based multimodal hit testing against the current generated image.
- Attempts: Added animated backgrounds, hidden hotspot discovery, persistent state, particles, and dialogue styling. These increased interface complexity without proving the requested interaction.
- Solution: Removed the HUD and preset mechanics. Reused Flipbook's image-relative coordinate correction, 1-second long-press with 10px movement cancellation, synthetic click-marker vision input, parent/child scene history, and click-origin drill transition. The new backend sends the actual generated image plus a red circled crosshair, normalized coordinates, idiom, current scene, and remembered world changes to Luna; no hotspot list is consulted at interaction time.
- Verification: Frontend production build and backend TypeScript check pass. In a real browser run, a coordinate click on the generated tree stump made Luna identify `枯树桩` without consulting a hotspot list; Codex image generation then returned a continuous closer scene with the same farmer, clothing, field, stump and rabbit. A separate real one-second press produced the evidence card, and `让天下雨` changed the displayed world immediately before returning a fully redrawn rain scene.
- Prevention rule: Do not add product mechanics absent from the five user acceptance checks. Each implementation step must shorten the path to one of those checks.
- Status: resolved

## 2026-08-27 · Loading illustration was presented as if it were the generated world

- Task: Cover the latency before the first generated scene image returns.
- Stage: Loading-state design.
- Expected: Clearly communicate that the real scene image is still being generated.
- Observed failure and evidence: A generic CSS sun-and-hills composition occupied the scene area while the real image request was still running. The screenshot made the placeholder look like the product result.
- Root cause: The loading state imitated the acceptance surface instead of clearly labeling its lower completion level.
- Attempts: Added status text, timers, and ambient animation, but the dominant visual still falsely implied a generated ancient-painting scene.
- Solution: Never render a substitute scene. Before image completion, show only source text and explicit generation progress; reveal the interactive scene surface only after a real generated image exists.
- Verification: The replacement waiting view compiles. The live browser was reloaded after the change: the entry page contains only the idiom input and entry action, while the developing view's source contains no substitute scene image and explicitly distinguishes story completion from real-image completion. The interactive world is only rendered when both the Luna scene report and a real generated image are present.
- Prevention rule: Label states accurately: text understood, image generating, image returned, interaction verified. Never present an intermediate placeholder as the final world.
- Status: resolved

## 2026-08-27 · Continuity-image drill request returned an empty response

- Task: Reuse the current generated album-leaf image as the visual parent when clicking into the next scene.
- Stage: Real browser end-to-end verification.
- Expected: Clicking the tree stump sends the parent image and click coordinate, Luna identifies the stump, and image generation returns a visually continuous close-up.
- Observed failure and evidence: The live page showed `Failed to execute 'json' on 'Response': Unexpected end of JSON input` immediately after the first click using the new parent-image path.
- Root cause: A transient live-server connection close left the browser with a zero-length body while a Codex image-generation child process continued running; the frontend also assumed every response body was valid JSON.
- Attempts: Reproduced the exact request directly, added safe response-body parsing, and added request/response-close cancellation propagation to the Codex image-generation child process.
- Solution: Scene-generation errors now remain readable when the body is empty or malformed, and abandoned browser requests abort their own generation process. The parent image is resolved only from the generated-image cache by a validated ID and extension.
- Verification: In a fresh live-browser run, clicking the tree stump made Luna identify `枯树桩`, immediately focused the real parent image at that point, and returned a new continuous ancient-painting close-up with the same farmer, clothing, field, stump and rabbit. The page advanced to `守株待兔 · 枯树桩` without an empty response.
- Prevention rule: A scene-generation fetch must tolerate non-JSON error bodies and the server must always return structured JSON for parent-image validation and generation failures.
- Status: resolved

## 2026-08-27 · Long-press evidence showed a book title as if it were a source quotation

- Task: Long-press an arbitrary object and explain what it is, why it was drawn, and what the original text says.
- Stage: Real long-press acceptance test.
- Expected: The evidence card either quotes a verbatim source span or clearly says that the detail is a visual inference.
- Observed failure and evidence: A real one-second press on the generated tree stump produced the correct object and explanation, but the `原文依据` block displayed `《韩非子·五蠹》`, an attribution rather than a quoted source span.
- Root cause: The scene compiler allowed the model to place an attribution-like value in `canonicalSource`; the later vision validator only checked substring membership and therefore could not distinguish a book title from source text.
- Attempts: Recorded immediately before changing source validation, then reproduced against a freshly compiled scene.
- Solution: Title-shaped values are rejected as canonical passages. When an idiom-only scene lacks a valid passage, Luna receives a focused source-recovery request whose schema separates `canonicalSource` from `canonicalAttribution`; uncertain recall remains empty. Point evidence must be a substring of the validated passage, and a valid quoted span is marked direct.
- Verification: A fresh live compile displayed `兔走触株，折颈而死。因释其耒而守株，冀复得兔。` under `原典` and `《韩非子·五蠹》` separately as attribution. A fresh real one-second press on the tree stump displayed `田中有株。兔走触株，折颈而死。因释其耒而守株，冀复得兔。` in the `原文依据` block.
- Prevention rule: `canonicalSource` and `canonicalAttribution` must be semantically validated as different fields; a title-shaped string can never be rendered as an original-text quotation.
- Status: resolved

## 2026-08-27 · A semantic failure looked like a frozen loading screen

- Task: Re-enter an idiom after tightening source validation.
- Stage: Real browser retry.
- Expected: The scene appears, or the page exposes a readable retryable error.
- Observed failure and evidence: The developing view stopped at `45s` with `正在理解典故` even though the network request had already closed and no connection remained on port 8787.
- Root cause: Luna exceeded the backend's fixed 45-second semantic timeout. The request catch path stored `failure`, but `renderDeveloping()` never rendered that state; the ticker correctly stopped, making the invisible failure indistinguishable from a hang.
- Attempts: Confirmed the request had ended and the page had no JavaScript console error other than a missing favicon, then reproduced the backend response `Luna 处理超过时限。` directly.
- Solution: The cultural-scene timeout is now 90 seconds (questions 60 seconds), and the developing view renders the real service error plus a visible `返回重试` action.
- Verification: With the backend intentionally stopped, a fresh `刻舟求剑` submission rendered `这次没有生成成功`, the actual empty-response message, and a visible `返回重试` button on the developing page. The service was then restored on port 8787.
- Prevention rule: Every asynchronous phase must render its terminal error state on the same surface where its progress is shown.
- Status: resolved

## 2026-08-27 · Real image generation exceeded the 5–15 second aspiration

- Task: Generate first, drilled and weather-changed ancient-painting scenes through the required real API.
- Stage: Live end-to-end performance verification.
- Expected: The product brief suggested roughly 5–15 seconds for a scene image.
- Observed failure and evidence: Cached images return immediately, but uncached Codex image generations in this environment took roughly 77–285 seconds; the final rain redraw took about 223 seconds.
- Root cause: The required `Codex image_generation` provider has much higher and variable end-to-end latency than the product aspiration, especially with an attached continuity parent.
- Attempts: Removed fake placeholders, added cache reuse, aborted abandoned image-generation children, and generated text/first image concurrently.
- Solution: While Luna identifies a clicked object, the current real parent image now begins a click-origin camera push immediately; weather commands apply particles and lighting within a second; explicit status and elapsed time remain visible until the real replacement arrives. No substitute image is shown.
- Verification: The live tree-stump click identified the object and began the real-parent zoom before the child image completed; `让天下雨` showed rain immediately, then replaced the parent with a genuinely redrawn rain image when Codex finished.
- Prevention rule: Never promise 5–15 seconds for this provider. Report cache-hit and uncached timings separately, and keep all latency coverage visibly tied to the real current image.
- Status: mitigated; provider latency remains external

## 2026-08-27 · Loaded page remained visible after its frontend server died

- Task: Submit a new idiom from the delivered live page.
- Stage: Post-handoff runtime reliability.
- Expected: The page at port 8791 remains able to proxy real text and image requests to port 8787.
- Observed failure and evidence: The user saw `这次没有生成成功 / Failed to fetch`. Port 8787 was healthy and reported both Luna and Codex image generation configured, while port 8791 had no listening process and a direct request failed to connect.
- Root cause: Both the Vite frontend and API had been launched as temporary development-terminal children. They could exit after handoff even though the browser retained the already-loaded document, so a visible page falsely appeared alive while relative fetches had no durable origin/proxy.
- Attempts: First restored the Vite process and confirmed its proxy, then continued monitoring and caught the API process exiting too; this disproved the narrower frontend-only diagnosis.
- Solution: Installed two current-user LaunchAgents, `com.dianjing.frontend` and `com.dianjing.api`, with `RunAtLoad` and `KeepAlive`. They run the exact local Vite entry and TypeScript API directly with absolute Node paths, and keep logs under the workspace `.runtime` directory.
- Verification: Both plists pass `plutil`. After deliberately terminating both managed child PIDs, launchd returned both jobs to `state = running` with new PIDs and `http://127.0.0.1:8791/api/health` again reported Luna and Codex image generation configured. In the user's live in-app page, a fresh `守株待兔` submission returned the cached ancient painting and then the complete Luna retelling without `Failed to fetch`.
- Prevention rule: A visible previously loaded page is not proof that its origin server is alive; final runtime checks must verify both the page port and its API proxy after handoff.
- Status: resolved

## 2026-08-27 · Browser QA called an unavailable screenshot shortcut

- Task: Visually inspect the returned “典籍穿越器” scene in the in-app browser.
- Stage: Browser acceptance testing.
- Expected: Capture the current viewport after the real scene returned.
- Observed failure and evidence: Calling `travelTab.playwright.screenshot(...)` returned `travelTab.playwright.screenshot is not a function`.
- Root cause: The browser bridge exposes screenshot capture through the tab's page/automation surface, not as a direct method on the `playwright` helper object used for snapshots and waits.
- Attempts: The first direct helper call failed before any screenshot was taken.
- Solution: Inspect the existing browser binding and use its supported screenshot surface.
- Verification: `travelTab.screenshot({fullPage:false})` successfully captured both the returned scene and the live relay overlay in the same tab.
- Prevention rule: Reuse the screenshot pattern exposed by the claimed browser binding; do not assume Playwright Page methods exist directly on its helper facade.
- Status: resolved

## 2026-08-27 · A natural-language follow-up hit the shorter question timeout

- Task: Ask the returned scene `这是什么故事？给我讲讲。` through the “典籍穿越器”.
- Stage: Real browser conversational acceptance test.
- Expected: The relay animation covers real latency, then Luna returns a concise in-world explanation.
- Observed failure and evidence: The live relay advanced through `你的消息正在穿过南天门` and `穿越器正在听取现场回音`, then ended at 60 seconds with `Luna 处理超过时限。`.
- Root cause: Scene questions still used a 60-second backend timeout even though the same Luna service had already required up to 90 seconds for semantic compilation in this environment.
- Attempts: Waited through the full real request instead of replacing it with a canned answer; the server terminated it at its configured limit.
- Solution: Raised the shared cultural-scene Luna budget to 120 seconds and render a truthful, retryable device message while preserving the current photo if the provider still fails.
- Verification: A subsequent failed live follow-up re-enabled the textbox and preserved the real scene instead of freezing or discarding it; provider success remains intermittent.
- Prevention rule: All Luna calls shown behind the same relay metaphor must use the same measured timeout budget and must end in an explicit recoverable device message.
- Status: mitigated; provider latency remains external

## 2026-08-27 · Immediate health probe raced the managed service restart

- Task: Reload the persistent API/frontend processes after changing the Luna question timeout.
- Stage: Runtime verification.
- Expected: Both launch-managed services restart and the proxied health endpoint answers.
- Observed failure and evidence: The health probe was issued in the same command immediately after both `kickstart` calls and returned `Failed to connect to 127.0.0.1 port 8791`.
- Root cause: The frontend listener had not finished binding before the zero-delay probe ran.
- Attempts: The first combined restart-and-probe command did not include a readiness interval.
- Solution: Added a bounded readiness poll against the exact proxied frontend health endpoint after restart.
- Verification: The next poll returned `ok: true` with Luna and Codex image generation both configured.
- Prevention rule: After restarting managed services, verify readiness with a bounded poll; process launch completion is not socket readiness.
- Status: resolved

## 2026-08-27 · Returned photo was still blocked by a second semantic timeout

- Task: Re-enter `守株待兔` after restarting the corrected “典籍穿越器” runtime.
- Stage: Real browser entry acceptance test.
- Expected: A cached real photo can be entered as soon as it arrives while Luna completes the story translation.
- Observed failure and evidence: The real first photo returned immediately, but the page remained on the relay screen for 90 seconds and then showed `Luna 处理超过时限。` instead of letting the user enter the already available image.
- Root cause: The frontend still required both `scene` and `generatedImage` before switching to the interactive world; a slow semantic request therefore blocked an already valid visual result.
- Attempts: Waited through the full expanded 90-second semantic budget; Luna did not return in time.
- Solution: Added an evidence-empty provisional scene derived only from the user's input. A completed real photo now opens the world immediately; the Luna report enriches it in the background and may not invent evidence in the provisional state.
- Verification: In a fresh live run, the cached real `守株待兔` photo became interactive within 2.5 seconds while the device explicitly said the story translation was still crossing 南天门.
- Prevention rule: Independent real outputs must unlock their own truthful interaction level; one slow provider may not hide a different provider's completed artifact.
- Status: resolved

## 2026-08-27 · Photo-first patch missed the compact restart function context

- Task: Let a real returned photo enter the interactive world before Luna's story translation finishes.
- Stage: Frontend implementation.
- Expected: Apply the provisional, evidence-empty scene state and reset it on restart.
- Observed failure and evidence: The patch was rejected because its expected multiline `restart()` context did not match the file's compact one-line implementation.
- Root cause: The patch used a reconstructed function shape instead of the exact current source line.
- Attempts: One atomic patch attempt; no source changes were applied.
- Solution: Reapplied the change as smaller hunks against the exact compact lifecycle function.
- Verification: The frontend production build passed and a fresh browser run entered the photo-first scene correctly; restart also clears the provisional state.
- Prevention rule: Inspect compact lifecycle functions immediately before patching and split unrelated hunks when exact context is uncertain.
- Status: resolved

## 2026-08-27 · TypeScript kept the pre-await phase narrowing

- Task: Build the photo-first entry flow.
- Stage: Frontend verification.
- Expected: TypeScript accepts that the page may have entered the scene while the semantic request was awaiting Luna.
- Observed failure and evidence: The build failed at the post-await `phase === "scene"` check with TS2367, claiming `"developing"` and `"scene"` have no overlap.
- Root cause: TypeScript retained the synchronous assignment `phase = "developing"` across the async closure and did not model the parallel image callback mutating the module-level state during `await`.
- Attempts: First build after implementing photo-first entry.
- Solution: Replaced the incorrectly narrowed phase comparison with the actual cross-request state predicate: a provisional scene plus a completed current image.
- Verification: `npm run build` passed and the photo-first browser flow entered the real scene.
- Prevention rule: Do not rely on control-flow narrowing for shared module state mutated by parallel async callbacks; read it through a helper predicate or explicitly widen it.
- Status: resolved

## 2026-08-27 · Background story completion overwrote a later user exchange

- Task: Ask `这是什么故事？给我讲讲。` immediately after the first real photo appeared.
- Stage: Concurrent semantic/question browser acceptance test.
- Expected: The user's latest question and the device's corresponding Luna answer remain the visible conversation.
- Observed failure and evidence: The textbox became enabled after the question request, but the visible device line changed to `故事译文也回来了。我确认…`, replacing the later exchange when the slower initial semantic request completed.
- Root cause: The background semantic callback only checked that no question was currently running; it did not check whether the user had already spoken since the initial entry request.
- Attempts: One real concurrent run with both Luna requests; both completed, exposing the ordering race.
- Solution: Background completion now updates the device line only when the initial `带我去看看…` sentence is still the latest user message; later user turns always win.
- Verification: The corrected condition passed the production build, and the next live foreground failure remained the visible conversation instead of being replaced during its request window.
- Prevention rule: Async background completions may enrich shared state but must not overwrite a newer foreground conversation turn.
- Status: resolved

## 2026-08-27 · Concurrent Luna follow-up returned an unavailable result

- Task: Re-verify the foreground follow-up after preventing background semantic completion from overwriting it.
- Stage: Real concurrent browser acceptance test.
- Expected: The real follow-up returns an in-world answer while the initial story report may still be running.
- Observed failure and evidence: The photo-first scene stayed interactive, but the follow-up ended with the recoverable device message `南天门的回讯在时限内没有返回…（文化现场编译暂时不可用。）`.
- Root cause: The backend returned its generic structured-output failure rather than a timeout; the previous runtime configuration did not log the underlying exception, so exact provider cause was unavailable for this request.
- Attempts: One fresh real follow-up launched while the initial semantic request was still in flight.
- Solution: The frontend preserves the photo and renders a truthful retryable device message; scoped backend error logging was added so the next provider/output failure records its exact cause.
- Verification: The textbox re-enabled and the real scene remained usable after the failed request.
- Prevention rule: A failed conversational model call must never discard the current image, lock the input, or surface as an unexplained frozen state.
- Status: mitigated; provider/output failure pending diagnosis

## 2026-08-27 · Runtime log probe assumed the wrong filenames

- Task: Diagnose the generic Luna structured-output failure from the persistent API service.
- Stage: Runtime diagnostics.
- Expected: Read the API's launch-managed stdout/stderr logs.
- Observed failure and evidence: `tail` reported that `.runtime/api.err.log` and `.runtime/api.out.log` did not exist.
- Root cause: The diagnostic guessed filenames instead of reading the configured paths from the LaunchAgent or listing the runtime directory.
- Attempts: One read-only log probe; no runtime state changed.
- Solution: Read the exact paths from the LaunchAgent and use `.runtime/dianjing-api.log` plus `.runtime/dianjing-api.error.log`.
- Verification: Both configured files were found and read; the current API catch did not yet emit the underlying exception, so scoped server-side error logging was added for the next request.
- Prevention rule: Resolve persistent-service log paths from configuration or directory contents before reading them.
- Status: resolved

## 2026-08-27 · Finalized browser tab binding became stale after service restart

- Task: Verify the new per-photo introduction in the live page.
- Stage: Browser acceptance testing.
- Expected: Reload the previously retained deliverable tab and enter `守株待兔`.
- Observed failure and evidence: The browser bridge returned `Tab not found: 31. Existing tabs: none.` before interacting with the page.
- Root cause: The previous tab binding had been finalized and was no longer part of the active browser session after the service restart.
- Attempts: One reload against the stale binding; no application request was sent.
- Solution: Discarded only the stale tab object, created a fresh tab from the existing browser binding, and navigated it to the live URL.
- Verification: The fresh tab entered `守株待兔`, displayed the real cached image, and later received the complete Luna-generated per-photo introduction.
- Prevention rule: A finalized tab identifier is not durable across later service restarts; recover a missing tab from the existing browser binding instead of reusing the stale object.
- Status: resolved
