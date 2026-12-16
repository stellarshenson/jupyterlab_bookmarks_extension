# Defects - jupyterlab_bookmarks_extension

Failures found by the verifier or the final gate of a build run, against the criteria in `docs/acc-crit.md`.

## Authors

- `@kj` Konrad Jelen

## Storage `STORE`

The bookmarks setting: saving, reloading and the stored shape

- log: 2026-10-27T20:36:08Z @kj category created

- [x] `DEF-STORE-1-RELOAD` **folder created in Files missing in the full Galata suite** - MEDIUM; after Accept in New Folder in Files the row 'Files folder' did not appear within 5 s; 'Links folder', created just before, did; fails the test of ACC-STORE-76-RELOAD; cause under investigation - a write lost by the reload-modify-write queue or a save slower than 5 s under 5 workers; `src/model/store.ts`
  - evidence: gate run 2026-10-27T21:21Z, full Galata suite, 5 workers: 50 passed, 0 failed (logs/ui-tests-gate-DEF-STORE-1-RELOAD.log); storage.spec.ts:42 'bookmarks survive a reload' and :96 passed; make test, lint check, make install exit 0; verify-1: 4 full runs 50/50, 0 leaked settings requests
  - root-cause: 2026-10-27T20:48:41Z @kj Test harness, not the product: a mocked-settings links.spec test ends while its favicon write (storeFavicon after Add) is in flight; galata's page teardown unrouteAll (fixtures.ts:431) lets that PUT reach the shared server and replace storage.spec's bookmarks. Evidence: logs/ui-tests-def-store-1-repro-1.log trace - links PUT 33.112 reached [::1] 0.3 ms after Unroute, storage GET 33.122 returned its value, storage PUT/GET 10-40 ms
  - related: ACC-STORE-76-RELOAD
  - repro: in ui-tests/: JUPYTER_TEST_PORT=<free port> jlpm playwright test (all specs, 5 workers) - storage.spec.ts:42 'bookmarks survive a reload' failed 1 of 1 (logs/ui-tests-gate-core.log); alone with --repeat-each=8 --workers=1 it passed 8 of 8 (logs/ui-tests-gate-core-repeat-storage.log)
  - test-tags: FUNCTIONAL
  - log: 2026-10-27T20:36:08Z @kj added
  - log: 2026-10-27T20:48:41Z @kj root-cause recorded; reason: the one line carries the request-trace evidence that separates this cause from the two candidates
  - log: 2026-10-27T21:08:33Z @kj fix attempt 1: mocked specs' page fixture (ui-tests/tests/helpers.ts) sets the context offline before galata's unrouteAll. 5 full runs, 5 workers: 0 settings requests reached the server (pre-fix 8 per run); storage.spec.ts:42 and :96 passed 5/5; runs 3-5 50/50; runs 1-2 failed elsewhere (root-listing 404, restored closed tab)
  - log: 2026-10-27T21:23:55Z @kj closed
- [x] `DEF-STORE-29-CARRY-RACE` **Panel empty after carry when two pages load at once** - MEDIUM; first load after upgrade; result depends on the order of the settings read, the other page save and the old-settings route; panel stays empty until a reload; docs/design.md:216
  - evidence: carry_over.spec.ts 'a page that read the settings before another page carried shows the bookmarks' red then green; removal proof red; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: two lab pages about 550 ms apart on the first load after upgrade
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-31T16:14:53Z @kj page read settings before the other page saved, then asks the route after that page post and gets nothing to carry
  - log: 2026-10-31T16:14:53Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-STORE-32-WRITE-RACE` **Two writers of the settings lose a bookmark** - MAJOR; store.ts:54-63, cli.py:521-523 and cli.py:516-518 each read, change and write the whole value; no version check, so the later write drops the bookmark of the other with no error
  - evidence: POST settings-write refuses a changed base; test_settings_write.py, test_cli.py parallel runs, storage.spec.ts held save red then green; 4 removal proofs red; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: two jupyterlab-bookmarks add runs at once, or the CLI during a favicon save of the panel
  - test-tags: UNIT, FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-STORE-33-FORM-STALE` **Settings Editor form writes bookmarks from an old copy** - MEDIUM; the form saves the whole composite of the page; a bookmark written by the CLI or another window after the page read it is removed, and one removed there returns
  - evidence: no read limit, Set of 53-bit digests; storage.spec.ts 'JSON view text older than twenty adds keeps all twenty', guarded_saves.spec.ts; removal proof red; whole Galata suite 152 of 152, logs/race-fix-3-suite.log; check tmp/workflows/race-fix-3/verify.md; memory not measured; limit in docs/design.md
  - repro: CLI add in a lab terminal, then change Marker colour in the form with no reload
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T18:38:48Z @kj independent check rejected the fix: guarded_saves.ts keeps 16 reads; JSON view text older than 9 adds removes all 9 with no error
  - log: 2026-10-31T19:51:56Z @kj held open: guardSaves keeps a full copy per write with every favicon; to keep a fixed-size digest
  - log: 2026-10-31T21:04:26Z @kj closed
- [x] `DEF-STORE-41-CLI-TIMEOUT` **CLI treats a slow jupyter server list as no server** - MINOR; cli.py:222-229: after the 5 s timeout it writes the file while the lab runs, which is the wrong folder for a lab with its own settings dir, and exits 0
  - evidence: test_cli.py::test_a_slow_server_list_is_refused_and_writes_nothing red then green; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: CLI on a loaded machine where the jupyter command takes over 5 s
  - test-tags: UNIT
  - log: 2026-10-31T16:40:55Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-STORE-46-HAND-EDIT` **Hand edit on an old read deletes outside bookmarks** - CRITICAL; a hand edit of bookmarks in the JSON view saves its whole text, so a bookmark another writer saved since the page's last read is deleted with no error
  - evidence: guarded_saves.spec.ts 'refuses a hand edit of bookmarks on an old read and leaves the file'; storage.spec.ts 'a hand edit in the JSON view on an old read is refused and the file stays' red then green; logs/race-review-galata-storage.log 9 of 9
  - repro: CLI adds a bookmark after the page loaded; edit bookmarks in the JSON view; save; the CLI's bookmark is gone
  - test-tags: UNIT, FUNCTIONAL
  - log: 2026-10-31T21:26:07Z @kj added
  - log: 2026-10-31T21:36:44Z @kj closed
- [x] `DEF-STORE-47-EMPTIED-FILE` **Write route empties the settings file** - MAJOR; save_settings opens the file for writing before it encodes, so a text with a non-UTF-8 byte answers 400 and leaves a 0-byte file, every bookmark gone
  - evidence: test_settings_write.py::test_refuses_a_text_it_cannot_save non-UTF-8 parameter red with no guard, green with raw.encode; real add file with a Latin-1 byte: rc 1, HTTP 400, file unchanged
  - repro: jupyterlab-bookmarks add file with a Latin-1 byte in the path, lab running
  - test-tags: UNIT
  - log: 2026-10-31T21:26:07Z @kj added
  - log: 2026-10-31T21:36:44Z @kj closed
- [x] `DEF-STORE-48-CLI-LIMIT` **5 s limit refuses CLI runs on a slow runner** - MAJOR; cli.py limits jupyter server list to 5 s, so CLI runs under CPU contention exit 1; six runs pinned to one CPU gave 6 of 6 refused
  - evidence: limit 60 s; six runs pinned to one CPU: 6 of 6 refused at 5 s, logs/race-review-c3-six-runs-5s.log; 6 of 6 saved at 60 s, logs/race-review-c3-six-runs-60s.log
  - repro: six parallel CLI runs pinned to one CPU against a lab
  - test-tags: UNIT
  - log: 2026-10-31T21:26:07Z @kj added
  - log: 2026-10-31T21:36:44Z @kj closed
- [-] `DEF-STORE-72-ALL-LOST` **Every bookmark lost** - CRITICAL; Links, Files and Sessions bookmarks gone; settings file held only AWS login on 2026-12-10T05:51Z (home auto-sync 343400f) and nothing on 2026-12-11T08:00Z
  - test-tags: MANUAL
  - repro: unknown; suspects: jupyterlab-bookmarks add link run by agents from 2026-12-02 to 2026-12-11, the panel save, a second lab window
  - root-cause: 2026-12-11T09:13:00Z @kj likely: the lab answers {} when the file is empty or fails the schema; settings_write_handler.py:54 compares the base with the same masked {} via saved_raw, so an add built on nothing replaces the file; reproduced 30 of 30, byte-identical to 343400f; loss between 2026-12-04T04:10Z and 2026-12-08T21:20Z; what made the file read {} is not known
  - root-cause: 2026-12-11T08:34:10Z @kj cause unknown; the remaining AWS login entry points at a jupyterlab-bookmarks add run that wrote a fresh bookmarks value; the file is 2-space JSON with no comments
  - log: 2026-12-11T08:34:10Z @kj added
  - log: 2026-12-11T09:13:00Z @kj root-cause overridden; reason: investigation wf_d629e336-5c4
  - log: 2026-12-11T09:13:00Z @kj no full copy on this machine; remote home_folder.git auto-sync c7f5b4c (2026-12-04 04:36) back to 015bb7f may hold it, needs git fetch approval; tmp/workflows/def-store-loss/synthesis.json
  - log: 2026-12-11T09:24:42Z @kj rejected: owner 2026-12-11: leave it; home auto-sync history (70 syncs) shows the file held no Files or Sessions bookmark since it was created on 2026-11-04, only AWS login links; the reproduced unreadable-file risk is DEF-STORE-73
  - log: 2026-12-11T09:26:17Z @kj edited test-tags added "MANUAL"
- [x] `DEF-STORE-73-UNREADABLE-WRITE` **Write on an unreadable file drops every bookmark** - MAJOR; when the settings file is schema-invalid the lab answers {}; settings_write_handler.py:54 compares the base with the same masked {}, so a jupyterlab-bookmarks add or panel save replaces the file with one bookmark
  - evidence: ACC-STORE-158-UNREADABLE-REFUSED and ACC-STORE-159-ATOMIC-WRITE closed; isolated-lab CLI add on a schema-invalid file exits 1, file unchanged; review wf_b652bb51-9e6 + wf_ea00780b-bb8 last round SHIP, 0 findings; make test exit 0 (Jest 180, pytest 145)
  - test-tags: UNIT
  - related: DEF-STORE-72-ALL-LOST
  - repro: test lab; settings file with bookmarks plus one extra link property; jupyterlab-bookmarks add link /x --name X; file holds only X
  - root-cause: 2026-12-11T09:24:36Z @kj saved_raw returns {} for an absent, empty or schema-invalid file, so the compare-and-set cannot tell a masked file from an empty one; the lab's own write truncates in place (settings_utils.py:444)
  - log: 2026-12-11T09:24:36Z @kj added
  - log: 2026-12-11T09:24:44Z @kj edited test-tags added "UNIT"
  - log: 2026-12-11T09:46:29Z @kj fixed in wf_e5c60b68-7cc: settings-write answers 422 on an unreadable file, CLI exits 1 naming the file, store shows the error once, atomic replace; verifier accepted round 1; close after review
  - log: 2026-12-11T11:22:29Z @kj closed
  - log: 2026-12-11T11:22:36Z @kj edited evidence "ACC-STORE-158 and ACC-STORE-159 closed; isolated-lab CLI add on a schema-invalid file exits 1, file unchanged; review wf_b652bb51-9e6 + wf_ea00780b-bb8 last round SHIP, 0 findings; make test exit 0 (Jest 180, pytest 145)" -> "ACC-STORE-158-UNREADABLE-REFUSED and ACC-STORE-159-ATOMIC-WRITE closed; isolated-lab CLI add on a schema-invalid file exits 1, file unchanged; review wf_b652bb51-9e6 + wf_ea00780b-bb8 last round SHIP, 0 findings; make test exit 0 (Jest 180, pytest 145)"

## Galata Suite `SUITE`

The shared Galata test server, its fixtures and the parallel workers

- log: 2026-10-27T22:09:23Z @kj category created

- [x] `DEF-SUITE-2-ROOT-LISTING` **root folder listing 404 fails a test in the full Galata suite** - MEDIUM; links.spec.ts:137 'added link records the page URL' timed out in Galata waitForCondition behind the dialog 'Directory not found: ""'; third run with this failure, after DEF-STORE-1-RELOAD fix runs 1 and 2 (storage.spec.ts:164, panel.spec.ts:41); fix site not determined
  - evidence: gate run after fix 1: full Galata suite, 6 spec files, 6 workers, 65 passed, 0 failed, 0 root listing 404s, 0 root folder deletes (logs/ui-tests-gate-DEF-SUITE-2-ROOT-LISTING.log); make install 0.1.30, make test and lint check exit 0
  - related: ACC-LINK-21-URL - its test failed
  - repro: in ui-tests/: JUPYTER_TEST_PORT=<free port> jlpm playwright test (all 6 spec files, 6 workers) - links.spec.ts:137 failed, 64 of 65 passed (logs/ui-tests-gate-sessions.log); intermittent
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-27T22:23:31Z @kj upstream race, not this extension: jupyter_server 2.21.1 AsyncFileContentsManager._dir_model stats each entry, then calls get() on it and catches only OSError, so a sibling folder that Galata's tmpPath fixture deletes in between makes the file browser's root listing (content=1) answer 404, shown as the modal 'Directory not found: ""' that blocks Galata's waitForApplication; the suite reaches it because 6 workers create and delete test folders in the one shared server root; evidence: repro run 3 (logs/ui-tests-def-suite-2-repro-3.log:555-556) root listing 1213 ms, 404 naming tests-storage-setting-accepts-a-folder-inside-a-folder deleted 19 ms before, the same signature in all 4 failing runs (4 different tests) and in no passing run; tmp/workflows/bookmarks-fix/DEF-SUITE-2-ROOT-LISTING/probe.py with no browser and the bookmarks server extension disabled: 61 of 254 root listings 404 (logs/def-suite-2-probe-1.log)
  - root-cause: 2026-10-27T22:09:23Z @kj likely: the page's root listing GET /api/contents took 1281 ms and answered 404 'No such file or directory: tests-files-tab-menu-adds-a-file' - files.spec.ts deleted that test folder at 23:06:10.146, during the listing (logs/ui-tests-gate-sessions.log lines 255-258)
  - log: 2026-10-27T22:09:23Z @kj added
  - log: 2026-10-27T22:09:35Z @kj edited repro "in ui-tests/: JUPYTER_TEST_PORT=<free port> jlpm playwright test (all 7 spec files, 6 workers) - links.spec.ts:137 failed, 64 of 65 passed (logs/ui-tests-gate-sessions.log); intermittent" -> "in ui-tests/: JUPYTER_TEST_PORT=<free port> jlpm playwright test (all 6 spec files, 6 workers) - links.spec.ts:137 failed, 64 of 65 passed (logs/ui-tests-gate-sessions.log); intermittent"
  - log: 2026-10-27T22:23:31Z @kj root-cause overridden; reason: the cause and its evidence in one record, as the root-cause step requires
  - log: 2026-10-27T22:42:33Z @kj fix 1: ui-tests/playwright.config.js use serverFiles 'on', so Galata's tmpPath teardown deletes no test folder in the shared server root during a run; make test, lint check, make install (0.1.28) exit 0; 6 full-suite runs, 6 workers: 0 root listing 404s and 0 root folder deletes in each (65 per run before), 4 runs 65/65, runs 2 and 4 failed only links.spec.ts:182, the separate reload issue (tmp/workflows/bookmarks-fix/DEF-SUITE-2-ROOT-LISTING/fix-runs.txt); reason: the attempt needs its change, gates and per-run evidence on one line
  - log: 2026-10-27T22:58:31Z @kj closed
- [x] `DEF-SUITE-3-RELOAD-TAB` **closed tab restored after a quick reload in links.spec.ts:182** - MEDIUM; links.spec.ts:182 'favicon shows after reload without a fetch' reloads about 70 ms after closing the 'Page' tab; the layout restores the tab, the Launcher is not active and Galata's start-up wait times out; cause under investigation; `ui-tests/tests/links.spec.ts`
  - evidence: gate 2026-10-28: full Galata suite (6 workers, every spec file) 65 of 65 passed, exit 0, including links.spec.ts:183 'favicon shows after reload without a fetch' and the close-then-reload tests files.spec.ts:195 and :296 (logs/ui-tests-gate-DEF-SUITE-3-RELOAD-TAB.log); make install rc 0 (v0.1.35); make test rc 0, Jest 31 of 31, pytest 15 of 15, auth gate passed (logs/make-test-gate-DEF-SUITE-3-RELOAD-TAB.log); lint rc 0, 0 errors, 29 warnings, with the gitignored root-cause probe folder moved out (logs/lint-gate-DEF-SUITE-3-RELOAD-TAB-noprobe.log)
  - root-cause: 2026-10-27T23:24:58Z @kj test harness, not the product: the test reloads 22-27 ms after closing the 'Page' tab, inside JupyterLab 4.6.4's 500 ms workspace-save Debouncer, so the close is never saved; it fails when the save after opening the Bookmarks panel lands before the close (favicon wait 818-825 ms) and passes when open to close takes 278-368 ms; evidence: 13 traces, 2 failed (workspace PUT holding the tab 363 and 367 ms before the close, none after it, reload GET holds the tab; logs/ui-tests-def-suite-3-repro-7.log), 11 passed with no such PUT; tmp/workflows/bookmarks-fix/DEF-SUITE-3-RELOAD-TAB/probe, panel unused: tab restored 3 of 3 when a save lands before the close, 0 of 3 when the close falls inside the save delay or the reload waits 1500 ms (logs/ui-tests-def-suite-3-probe-1.log)
  - related: ACC-LINK-26-FAVICON-CACHE
  - repro: in ui-tests/, JUPYTER_TEST_PORT=<free port> jlpm playwright test (all specs, 6 workers) - links.spec.ts:182 failed 2 of 6 runs (logs/ui-tests-def-suite-2-fix-1-run-2.log and run-4.log)
  - test-tags: FUNCTIONAL
  - log: 2026-10-27T23:00:10Z @kj added
  - log: 2026-10-27T23:24:58Z @kj root-cause recorded; reason: the cause and the trace and probe evidence that separate it from the other candidates in one record
  - log: 2026-10-28T00:00:53Z @kj fix-1: layoutSaved(page) in ui-tests/tests/helpers.ts awaits the workspace PUT after closeTab and before page.reload in links.spec.ts:183 and files.spec.ts:196,296; full suite 6 workers 8 of 8 runs 65 passed, run 3 hit the failing timing and passed; forced timing: old 3 of 3 failed, fixed 3 of 3 passed; reason: the change, the repro-condition result and the forced-timing proof in one record (logs/ui-tests-def-suite-3-fix-1-run-1..8.log, logs/ui-tests-def-suite-3-fix-1-forced.log)
  - log: 2026-10-28T00:20:11Z @kj closed; reason: the fix held in one full-suite gate run and the unit, auth and lint checks are green
- [x] `DEF-SUITE-18-RELOAD-ACTIVATE` **Bookmarks panel does not activate after a reload** - MEDIUM; After the reload step the Bookmarks tab is present but not current and openPanel times out at 20.9 s; seen in the 23:35 final gate and two targeted runs, while an earlier full run passed. Suspect the layout restore still running when the tab is clicked.
  - evidence: fix: openPanel awaits jupyterapp.restored before the tab click; the same failing test passed 20/20 at --repeat-each=20 (logs/flake-proof-20.log; 19/20 with the same command before the fix); full Galata suite 87/87 passed (logs/flake-full-galata.log); stylelint, eslint and prettier exit 0
  - root-cause: 2026-10-28T23:03:51Z @kj Test harness, not the product: reloadLab returned before LabShell.restoreLayout rehydrated the left area; galata openTab then clicked the tab after the restore made it current, and Lumino treats a click on the current tab as a deselect (allowDeselect), collapsing the side bar. Evidence: failure video shows it collapsed to timeout.
  - repro: from ui-tests: JUPYTER_TEST_PORT=<free> jlpm playwright test tests/recent.spec.ts -g 'survives a reload'
  - test-tags: FUNCTIONAL
  - log: 2026-10-28T22:42:38Z @kj added
  - log: 2026-10-28T23:03:55Z @kj closed
- [x] `DEF-SUITE-28-PAGE-WEBSOCKET` **Proxy test page never finishes when its WebSocket closes** - MAJOR; recent.spec.ts:320 red on 661a7c2; the page WebSocket closes 16 ms after creation with no handshake and no retry, so data-done is never set; cause not yet known
  - evidence: test page has no socket; recent.spec.ts opens one from the test process; red logs/race-fix-tests-red-old.log, green logs/race-fix-tests-green-forced.log; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md; why Chromium fails the socket not established; failure also with extension off
  - repro: recent.spec.ts:296 with 12 CPU-bound processes on 4 CPUs: 1 failure in 20 repeats; 0 in 20 with no load
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:14:53Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-30-FIXED-WAITS` **Specs wait a fixed time instead of an event** - MEDIUM; proxy.spec.ts:315 and proxy.spec.ts:485 wait 200 ms before asserting; the result depends on the speed of the machine
  - evidence: proxy.spec.ts, carry_over.spec.ts, recent.spec.ts use gates and a fixed clock; old 200 ms form green with the defect, new form red; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: read the lines; a slow runner can assert before the handler ran
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:14:53Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-35-LAYOUT-SAVED` **layoutSaved can miss the save or see an older one** - MEDIUM; helpers.ts:148-154 starts listening after the action, against a PUT sent 500 ms after the last state change; used at recent.spec.ts:127, recent.spec.ts:413, files.spec.ts:200, links.spec.ts:192
  - evidence: helpers.ts workspaceSaved and closedTabSaved replace layoutSaved; order 3 red on old form, green on new; order 2 hang did not reproduce; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: slow runner: PUT answered before waitForResponse starts
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-36-RC-SLEEP` **Session test races the sleep of the rc file** - MEDIUM; sessions.spec.ts:345 must read before sleep 3 of jupyter_server_test_config.py:34 ends
  - evidence: shell held by a file the test removes; sessions.spec.ts second-click tests; old form red, new form held after 4 s; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: slow runner: the shell starts sleep 300 before line 345
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-37-SPIN-WINDOW` **Refresh test must read inside the 500 ms spin** - MEDIUM; panel.spec.ts:133-134 assert the spin state of bookmarks_panel.ts:154 with nothing holding it
  - evidence: panel.spec.ts holds GET api/terminals over the spin assertions; old form red, new green at 1.5 s; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: slow runner: the spin ends before the assertions
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-42-LABEL-LIMIT` **Session label test limits the chain to 2 s** - MINOR; sessions.spec.ts:278-281 fail on a slow runner though the label is right moments later
  - evidence: sessions.spec.ts awaits the terminals request of the right-click; 2 s limit red with the chain held, new form green at 2.5 s; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: slow runner: the add chain takes over 2 s
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:55Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-44-NO-CHANGE` **No-change checks read once** - MINOR; three checks claim no change after one read with no later event, so they can pass before the change would show; one test has a 10 s budget around the product's 3 s read limit
  - evidence: panel.spec.ts and proxy.spec.ts read after an event or a test-held gate; each red on a mutated wheel; logs/race-fix-2-suite.log 145 of 145; check tmp/workflows/race-fix-2/verify.md
  - repro: panel.spec.ts:150, proxy.spec.ts:94, proxy.spec.ts:243; budget at proxy.spec.ts:405
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T18:39:39Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-SUITE-45-WS-DEPENDENCY` **ws not declared** - MINOR; recent.spec.ts imports ws, and ui-tests/package.json does not declare it; it resolves through another package's dependency
  - evidence: ui-tests/package.json declares ws ^8.22.0, ui-tests/yarn.lock holds 8.22.1; immutable install exit 0; logs/race-fix-2-suite.log 145 of 145
  - repro: grep ws in ui-tests/package.json: no entry; ui-tests/tests/recent.spec.ts imports it
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T18:39:39Z @kj added
  - log: 2026-10-31T19:51:56Z @kj closed
- [x] `DEF-SUITE-50-FILES-ROOT` **Every /files/ request of the test server answers 404** - MAJOR; Whole Galata run on 0.7.91 in the runner: 47 of 47 /files/ requests 404, 6 favicon tests fail in links.spec.ts and tree.spec.ts
  - evidence: c.AsyncLargeFileManager.files_handler_params = {path: c.ServerApp.root_dir} in ui-tests/jupyter_server_test_config.py; 5 of 6 favicon tests then passed (logs/test-root-favicon.log), links.spec.ts and sessions.spec.ts 44 of 44 with --retries=0 (logs/test-fixes-check.log)
  - repro: galata-bwrap.sh, playwright test tests/links.spec.ts -g 'row shows the page favicon': server log 404 GET /files/<tmpPath>/page.html
  - test-tags: FUNCTIONAL
  - root-cause: 2026-11-02T23:10:30Z @kj /opt/conda/etc/jupyter/jupyter_lab_config.py sets c.ContentsManager.files_handler_params path to HOME/workspace, which replaces the default root_dir; the test server root is a temp folder
  - log: 2026-11-02T23:10:30Z @kj added
  - log: 2026-11-03T09:40:06Z @kj closed
- [x] `DEF-SUITE-52-TIMING-BUFFER` **Favicon test reads a full timing buffer** - MEDIUM; links.spec.ts:214 finds no favicon.ico entry: Chromium stores 250 resource timing entries, the 65 extensions of this lab fill them 579 ms after navigation; the product read happens; CI-like lab passes with 99 entries
  - evidence: performance.clearResourceTimings() before the add in links.spec.ts; 5 of 5 repeats pass, test still fails with the read stubbed (tmp/workflows/band-divider/debug-favicon.md); links.spec.ts and sessions.spec.ts 44 of 44 (logs/test-fixes-check.log)
  - repro: galata-bwrap.sh, playwright test tests/links.spec.ts:214 --retries=0: Expected > 0, Received 0 at line 229
  - test-tags: FUNCTIONAL
  - root-cause: 2026-11-02T23:59:12Z @kj the test depends on performance.getEntries, whose default buffer of 250 entries is full before the bookmark is added
  - log: 2026-11-02T23:59:12Z @kj added
  - log: 2026-11-03T09:40:07Z @kj closed
- [x] `DEF-SUITE-68-TAB-ICON` **Three Galata tests need an icons extension** - MAJOR; links.spec.ts:478, storage.spec.ts:99 and recent.spec.ts:801 pass only where an extension gives a help:open tab a widget icon; the CI job installs none, so Integration tests is red since 6f72715; recent:801 also reads the tab's close icon as its icon
  - evidence: links:478 gives the tab an icon through addIconTab, storage:99 serves a page icon, recent:801 reads .lm-TabBar-tabIcon; all three passed with only the packages build.yml installs; build_test 2026-11-13: Jest 176, pytest 135, Galata 186 passed
  - root-cause: 2026-11-13T07:50:17Z @kj the tests were written in a lab with jupyterlab_vscode_icons_extension, which gives a help:open tab an icon; recent:801 took the first svg of the tab, the close icon
  - repro: jlpm playwright test in an environment with only the packages build.yml installs: 3 failed, 183 passed
  - test-tags: E2E
  - log: 2026-11-13T07:36:54Z @kj added
  - log: 2026-11-13T07:50:17Z @kj closed

## Files `FILE`

The Files section: bookmarks of files by their path relative to the Jupyter server root

- log: 2026-10-28T00:23:20Z @kj category created

- [x] `DEF-FILE-4-CLICK-STALE` **file deleted after panel load not shown missing on click** - MAJOR; a file deleted while the lab runs keeps its row unmarked, and a click on the row shows no 'File not found' message; cause: _openFile checks the file only when the row is already marked missing; fix: check on every click; `src/panel/bookmarks_panel.ts`
  - evidence: gate-review run 2026-10-28 on 0.1.39: Galata files.spec.ts:296 'click on a missing file opens no tab' (delete, click without reload, File not found dialog, jp-mod-missing) passed (logs/ui-tests-gate-review.log, suite 67 of 67)
  - related: ACC-FILE-81-OPEN-MISSING - its test reloaded before the click
  - repro: bookmark a file, close its tab, delete the file, click the row without a reload: no File not found dialog, row not marked jp-mod-missing
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T00:23:20Z @kj _openFile (bookmarks_panel.ts:129) runs isFileMissing only when this._missing holds true for the path; _trackFiles fills the map once per path, on load or add, so a deletion after that is never seen
  - log: 2026-10-28T00:23:20Z @kj added
  - log: 2026-10-28T00:29:35Z @kj fix attempt 1: _openFile runs isFileMissing on every click, renders only on a state change; files.spec.ts:296 without reload failed on 0.1.35 (no dialog, logs/ui-tests-review-r1-before.log), passed on 0.1.36 in full suite 66 of 66 (logs/ui-tests-review-r1.log); make test, lint rc 0
  - log: 2026-10-28T12:23:31Z @kj closed

## Sessions `SESS`

The Sessions section: bookmarks of terminals, each a launch recipe of working directory, command line and environment

- log: 2026-10-28T00:23:20Z @kj category created

- [x] `DEF-SESS-5-DOUBLE-CLICK` **double-click on a session row starts two terminals** - MAJOR; with no matching terminal running, a double-click on a session row starts two terminals that both run the recipe; breaks the guarantee that a click never starts a second copy of a running session; `src/panel/bookmarks_panel.ts`
  - evidence: gate-review run 2026-10-28 on 0.1.39: Galata sessions.spec.ts:262 'double-click starts the session once' passed (logs/ui-tests-gate-review.log, suite 67 of 67)
  - related: ACC-SESS-66-OPEN-START
  - repro: shut the bookmark's terminal down with DELETE api/terminals/<name>, double-click the row: GET api/terminals lists two new terminals
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T00:23:20Z @kj each click of a double-click calls openSession (open_session.ts:13); both calls await fetchTerminals before either calls TerminalAPI.startNew, so neither sees the other's terminal
  - log: 2026-10-28T00:23:20Z @kj added
  - log: 2026-10-28T00:29:35Z @kj fix attempt 1: panel click handler ignores clicks with event.detail > 1; sessions.spec.ts:262 'double-click starts the session once' failed on 0.1.35 (terminals [1, 2]), passed on 0.1.36 in full suite 66 of 66 (logs/ui-tests-review-r1.log); make test, lint rc 0
  - log: 2026-10-28T12:23:31Z @kj closed
- [-] `DEF-SESS-6-ARGV-TITLE` **command of a process that rewrites its argv recorded as one quoted word** - MAJOR; a terminal running `npm run dev` is recorded with command `'npm run dev'`, so a click that starts the session types one quoted word and bash finds no such command; `jupyterlab_bookmarks_extension/process_reader.py`
  - related: ACC-SESS-54-COMMAND
  - repro: sleep 3 | bash -c "exec -a 'npm run dev' cat", then read_argv(<pid of cat>) gives ['npm run dev'] and read_terminal command "'npm run dev'"
  - test-tags: UNIT
  - root-cause: 2026-10-28T00:23:20Z @kj npm rewrites its process title, so /proc/<pid>/cmdline holds the whole command line as one element; read_terminal (process_reader.py:71) returns shlex.join(argv), which quotes that element
  - log: 2026-10-28T00:23:20Z @kj added
  - log: 2026-10-28T00:29:36Z @kj fix attempt 1: read_terminal records a one-element argv as is, shlex.join otherwise; test_rewritten_title_is_recorded_unquoted failed before (logs/pytest-review-r1-before.log), passed in make test, pytest 21 of 21 (logs/make-test-review-r1.log); design.md lines 26, 155, 321 amended
  - log: 2026-10-28T00:48:09Z @kj fix attempt 1 reverted in review round 2: with npm 11.19.1, `npm run a -- --port 3000` has the title `npm run a --port 3000`; replaying that title gives the script `3000` and the title `npm run a 3000`, which is never recognised, so every later click starts another running copy; left open, deferred to the Star Colonel; reason: the review plan of round 2 prescribes this wording verbatim; it carries the measured npm titles that justify the revert
  - log: 2026-10-28T09:48:42Z @kj rejected: rejected by the Star Colonel 2026-10-28: processes that rewrite their argv (npm, npx) stay out of scope as docs/design.md states; reason: the process title cannot give back the true command line; quoted recording makes such a recipe fail visibly with 'command not found' instead of running a different command
- [x] `DEF-SESS-7-START-TWICE` **Second click within about 3 s of a session start opens a second terminal** - MAJOR; bash needs about 3 s before a typed recipe is the foreground process; meanwhile the server reports a plain shell, so a second single click starts another terminal with the same recipe. The Star Colonel asked on 2026-10-28 for a research session: a click must match the session it requested
  - evidence: gate-review run 2026-10-28 on 0.1.39: Galata sessions.spec.ts:273 'second click while starting opens no second terminal' passed (logs/ui-tests-gate-review.log, suite 67 of 67); pytest test_marker_and_unread_input_of_a_real_pty passed (logs/make-test-gate-review.log, 16 of 16)
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-28T11:27:41Z @kj A plain shell is reported for about 3 s after a start, so a second click matches nothing; remedy: start via POST api/terminals with extra_env JUPYTERLAB_BOOKMARK=<id>, report that marker plus unread pty input as pending, match marker and (pending or same setup)
  - repro: Bookmark a session whose process is stopped; click its row twice with single clicks more than the double-click interval apart within 3 s; GET api/terminals lists two new terminals running the recipe
  - log: 2026-10-28T11:13:43Z @kj added
  - log: 2026-10-28T11:59:43Z @kj fix attempt 1 (review round 3 fix-1.patch): GET terminals reports the JUPYTERLAB_BOOKMARK marker and unread pty input; openSession starts via POST api/terminals with that marker and matches marker plus pending first; Galata 'second click while starting opens no second terminal' failed before (logs/ui-tests-review-r3-before.log), passed after (logs/ui-tests-review-r3.log); left open
  - log: 2026-10-28T11:59:52Z @kj edited test-tags added "UNIT, FUNCTIONAL"
  - log: 2026-10-28T12:23:31Z @kj closed
- [x] `DEF-SESS-8-ROUTE-MISSING` **Panel logs an uncaught 404 rejection every 10 s when the server part is not loaded** - MEDIUM; With the lab server running without this extension's server part, the terminal snapshot refresh gets 404 on every terminal poll and rejects with no catch; the console shows Uncaught (in promise) with the 404 page about every 10 s. Seen in the Star Colonel's live lab console, 2026-10-28
  - evidence: gate-review run 2026-10-28 on 0.1.39: Jest terminal_snapshot.spec.ts 'a poll answered 404 leaves no unhandled rejection' passed (logs/make-test-gate-review.log, Jest 32 of 32)
  - test-tags: UNIT
  - root-cause: 2026-10-28T11:51:06Z @kj TerminalSnapshot connects runningChanged to 'void this.refresh()' (terminal_snapshot.ts:49); refresh awaits requestAPI, which throws ResponseError on the 404 of a missing server route, and nothing catches the promise, so each poll of the terminal manager (about 10 s) logs Uncaught (in promise)
  - repro: Start the Jupyter server, then make install and reload the page with a terminal open; the console shows GET .../jupyterlab-bookmarks-extension/terminals 404 and Uncaught (in promise) about every 10 s
  - log: 2026-10-28T11:13:47Z @kj added
  - log: 2026-10-28T11:59:43Z @kj fix attempt 1 (review round 3 fix-2.patch): the runningChanged handler of TerminalSnapshot catches the refresh rejection; Jest 'a poll answered 404 leaves no unhandled rejection' failed before (logs/jest-review-r3-fix2-before.log), passed after (logs/make-test-review-r3.log, Jest 32 of 32); left open
  - log: 2026-10-28T11:59:52Z @kj edited test-tags added "UNIT"
  - log: 2026-10-28T12:23:32Z @kj closed
- [x] `DEF-SESS-10-WINDOWS-IMPORT` **server extension fails to load on Windows** - MEDIUM; process_reader.py imports fcntl and termios at module level; both are Unix-only, and routes.py imports it through terminals_handler.py, so on a Windows server the whole server extension fails to import and the favicon and terminals routes are missing; found by the README verifier
  - evidence: gate run 2026-10-28T15:27Z: regression test pytest test_process_reader.py::test_package_imports_without_the_unix_only_modules passed, fcntl and termios blocked (logs/make-test-build2-a.log: pytest 19 passed; auth gate green)
  - repro: on a Windows Python, run python -c "import jupyterlab_bookmarks_extension"
  - test-tags: UNIT
  - log: 2026-10-28T12:45:06Z @kj added
  - log: 2026-10-28T15:27:19Z @kj closed
- [x] `DEF-SESS-12-ENV-HINT` **invalid Environment line disables Save with no explanation** - MAJOR; a line that is not NAME=value, such as `1K=x` or `GITHUB_TOKEN=x`, disables Save while the field shows only a red border, so the user cannot tell why; cause the dialog marks `jp-mod-error` and shows no text; `src/dialogs/edit_session.ts`
  - evidence: gate-review run 2026-10-28 on 0.7.62: ui-tests/tests/sessions.spec.ts:428:7 invalid env line disables Save asserts the banner sentence and passed (logs/ui-tests-gate-review.log, 86 passed, 0 failed)
  - repro: Edit a stored session, type `1K=x` into Environment: Save disables and no sentence says what is wrong
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T19:21:49Z @kj `onEnv` only toggles `jp-mod-error`; the dialog has no status text, and the later `:focus` rule overrides the red border while the field has focus
  - log: 2026-10-28T19:21:49Z @kj added
  - log: 2026-10-28T19:31:21Z @kj fix attempt 1: Galata sessions.spec.ts 'invalid env line disables Save' failed on 0.7.58 with no banner element (logs/ui-tests-review-b2-r1-before-sessions.log); passed on 0.7.59 (logs/ui-tests-review-b2-r1.log: 36 passed)
  - log: 2026-10-28T21:01:45Z @kj closed
- [x] `DEF-SESS-34-SECOND-START` **Second click can start the recipe twice** - MEDIUM; open_session.ts:24-26 forgets the bookmark when send has only queued the line; a click whose terminal read arrives before the line reaches the pty finds no match and starts a second terminal
  - evidence: sessions.spec.ts second click and second page tests, open_session.spec.ts, test_terminals.py pending test; red before the fix, removal proofs red; whole Galata suite 152 of 152, logs/race-fix-3-suite.log; check tmp/workflows/race-fix-3/verify.md; limit in docs/design.md: no event ties set_size to the POST, accepted by the session
  - repro: slow terminal WebSocket setup, two clicks further apart than the double-click filter
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:56Z @kj held open: typing before the tab connects starts the program at the default size; line to be typed after the tab connects, gated by the tab's events
  - log: 2026-10-31T21:04:26Z @kj closed
- [x] `DEF-SESS-51-SIZE-COLUMN` **Terminal size test saw one column more** - MEDIUM; sessions.spec.ts:670 'the line waits for the terminal, with the socket connected first' on 0.7.91: stty reported 46 59, the terminal widget held 46 60; cause unknown, reproduce first; an install in /opt/conda by another session ran at 00:00 during the run
  - evidence: fixed in jupyterlab_core_patches_extension 1.0.20 (ACC-PATCH-21-NEW-NOSTEP, ACC-PATCH-22-FIRST-ATTACH), uncommitted: cold clicks one column less 8 of 13 -> 0 of 13, 0.45 s shell 13 of 13 -> 0 of 13; sessions.spec.ts without the mock 27 of 27 (logs/server-step-bookmarks.log)
  - root-cause: 2026-11-02T23:59:12Z @kj jupyterlab_core_patches_extension 1.0.18, plugin terminal-cpr-escape, sends set_size rows, cols-1 after the first fit of a page's first terminal and restores it 120 ms later; test 670 posts the line 5 ms into that window; 10 of 10 pass with the plugin disabled, nodivider still fails
  - repro: galata-bwrap.sh, playwright test tests/sessions.spec.ts:670 --retries=0 --repeat-each=5
  - test-tags: FUNCTIONAL
  - log: 2026-11-02T23:10:30Z @kj added
  - log: 2026-11-02T23:59:12Z @kj root-cause recorded; reason: the cause names the plugin, the window and the two experiments that prove it
  - log: 2026-11-03T09:40:07Z @kj closed; reason: the evidence names both fixes, both measurements and the run
- [x] `DEF-SESS-53-PROGRAM-TERMINAL` **terminal run as a program recorded as a plain shell** - MAJOR; Add Tab to Bookmarks on a terminal whose own process is a program, with no shell above it, records an empty command and env; seen with Claude Code (pid 2672634, parent jupyterhub-singleuser, cwd jupyterlab_ai_code_assistants_extension): Edit Bookmark shows Command and Environment empty
  - evidence: pytest test_process_reader.py::test_program_as_the_terminal_process PASSED (logs/session-capture-close-make-test.log: pytest 116 passed); Galata sessions.spec.ts 'a terminal whose own process is a program is recorded with its command' PASSED (logs/session-capture-close-sessions-spec.log: 30 passed, 3.6m, exit 0), Edit Bookmark Command sleep 300 and Environment K=v
  - related: ACC-SESS-133-PROGRAM-TERMINAL
  - repro: terminal whose pty process is claude, Add Tab to Bookmarks, Edit Bookmark: Command and Environment empty
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-11-03T22:07:49Z @kj read_terminal (process_reader.py:63) returns an empty command and env when the foreground group equals the terminal pid, and never checks that this process is a shell
  - log: 2026-11-03T22:07:49Z @kj added
  - log: 2026-11-03T22:36:34Z @kj fix attempt 1: read_terminal records a terminal's own process as a shell only when its exe is listed in /etc/shells; otherwise its command, cwd and env against terminal_manager.make_term_env(); GET terminals adds shell; gates: make test exit 0 (Jest 133 of 133, pytest 115 passed), lint:check exit 0, sessions.spec.ts exit 0 (30 passed); reason: the event names the changed mechanism and the three gate results the chain reads before closing
  - log: 2026-11-04T10:18:55Z @kj closed
- [x] `DEF-SESS-54-EMPTY-MATCH` **empty-command bookmark opens an unrelated terminal** - MAJOR; a session bookmark with an empty command matches any terminal in its cwd that reads as an empty command, also a program read as a shell (DEF-SESS-53-PROGRAM-TERMINAL) or a process the reader cannot read; the click activates that terminal, so a bookmark that recorded nothing opens Claude Code
  - evidence: Jest terminal_snapshot.spec.ts 'an empty command matches neither a program nor an unreadable process' PASSED (logs/session-capture-close-jest.log: 7 of 7); Galata sessions.spec.ts 'a program terminal in the cwd is not taken for the shell' and 'a terminal whose process cannot be read is not added' PASSED (logs/session-capture-close-sessions-spec.log: 30 passed, exit 0)
  - related: ACC-SESS-134-SHELL-CONFIRMED, ACC-SESS-135-UNREADABLE-REFUSED
  - repro: with the Claude Code terminal open, click the bookmark shell - jupyterlab_ai_code_assistants_extension (empty command): the Claude Code tab activates
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-11-03T22:08:07Z @kj sameSetup (terminal_snapshot.ts:22) compares command and cwd only, and the reader returns the same empty command for an idle shell, a program it took for a shell and an unreadable process (ACC-SESS-59-UNREADABLE)
  - log: 2026-11-03T22:08:07Z @kj added
  - log: 2026-11-03T22:36:34Z @kj fix attempt 1: sameSetup matches an empty command only to a terminal with shell true; Add Tab to Bookmarks refuses a terminal with an empty command and shell false and shows a message; gates: make test exit 0 (Jest 133 of 133, pytest 115 passed), lint:check exit 0, sessions.spec.ts exit 0 (30 passed); reason: the event names the changed mechanism and the three gate results the chain reads before closing
  - log: 2026-11-04T10:18:55Z @kj closed
- [x] `DEF-SESS-55-SCRIPT-SHELL` **terminal running a shell script read as an idle shell** - MEDIUM; a terminal whose own process is a shell from /etc/shells running a script without exec reads as command empty and shell true; the Lab Utils tile (launch-lab-utils.sh ends with lab-utils, no exec) gets an empty-command bookmark, and a plain-shell bookmark in the same folder activates Lab Utils
  - evidence: galaxalab launch-lab-utils.sh final line 'exec lab-utils', file diff only that line and its comment, bash -n exit 0; pty experiment check-answers.json HEAD copy comm=bash, changed copy comm=lab-utils at 3 s; deployed /galaxalab copy root-owned, sha256 e89a8afa... equals git show HEAD, last line lab-utils, next image build
  - related: DEF-SESS-54-EMPTY-MATCH, ACC-SESS-134-SHELL-CONFIRMED - the case the exe check leaves open
  - repro: open the Lab Utils tile, Add Tab to Bookmarks: Edit Bookmark shows Command empty
  - test-tags: UNIT
  - root-cause: 2026-11-03T23:36:23Z @kj _runs_shell checks only the exe against /etc/shells; a script keeps its commands in the shell process group, as a shell running its start-up files does; the round 1 children check made every new fish and bash read as a program for about 2 s and was reverted
  - log: 2026-11-03T23:36:23Z @kj added
  - log: 2026-11-04T10:19:08Z @kj closed
- [x] `DEF-SESS-67-MENU-REJECTION` **Tab menu logs an uncaught rejection** - MINOR; the context menu of a terminal tab reads the terminals with no catch, so a failed GET terminals is an unhandled promise rejection in the console
  - evidence: src/tab_menu.ts: snapshot.refresh().catch(() => undefined), as the snapshot's own poll does; build_test 2026-11-13: Jest 176, pytest 135, Galata 186 passed
  - root-cause: 2026-11-13T07:50:17Z @kj tab_menu.ts called snapshot.refresh() with void and no catch
  - repro: stop the server route or the network, right-click a terminal tab, read the browser console
  - test-tags: MANUAL
  - log: 2026-11-13T07:17:16Z @kj added
  - log: 2026-11-13T07:50:17Z @kj closed

## Side Panel `PANEL`

The panel top bar, its title and the section bands

- log: 2026-10-28T12:41:05Z @kj category created

- [x] `DEF-PANEL-9-TITLE-SIZE` **BOOKMARKS title smaller than other panel titles** - MINOR; the BOOKMARKS title renders at about 9 px, smaller than its own section labels and the CLAUDE CODE title of the AI code assistants panel (about 11 px); likely cause: --jp-ui-font-size0 is 0.83333em and the title sits inside .jp-SidePanel-header, which applies it too; the reference header is not nested
  - evidence: gate run 2026-10-28T15:27Z: regression test Galata tests/panel.spec.ts:90:5 "title has the size of the section labels" passed (logs/ui-tests-build2-a.log: 75 passed, 0 failed; title computes 10.8333 px, equal to a section label)
  - repro: open the Bookmarks panel and the Claude Code panel side by side, compare the BOOKMARKS and CLAUDE CODE titles
  - test-tags: FUNCTIONAL
  - log: 2026-10-28T12:41:05Z @kj added
  - log: 2026-10-28T12:42:00Z @kj amended title "BOOKMARKS title smaller than section labels" -> "BOOKMARKS title smaller than other panel titles"; text "the panel title renders at about 9 px, the LINKS, FILES and SESSIONS labels at about 11 px; likely cause: --jp-ui-font-size0 is 0.83333em and .jp-BookmarksPanel-title sets it inside .jp-SidePanel-header, which sets it too, so the title shrinks twice; style/base.css" -> "MINOR; the BOOKMARKS title renders at about 9 px, smaller than its own section labels and the CLAUDE CODE title of the AI code assistants panel (about 11 px); likely cause: --jp-ui-font-size0 is 0.83333em and the title sits inside .jp-SidePanel-header, which applies it too; the reference header is not nested"
  - log: 2026-10-28T12:42:01Z @kj edited repro "open the Bookmarks panel, compare the BOOKMARKS title with the LINKS label" -> "open the Bookmarks panel and the Claude Code panel side by side, compare the BOOKMARKS and CLAUDE CODE titles"
  - log: 2026-10-28T15:27:18Z @kj closed
- [x] `DEF-PANEL-13-TOP-BAR` **a tab dropped on the panel top bar adds no bookmark** - MAJOR; a tab dragged onto the panel header or filter releases with no bookmark, though design.md:267 promises every part of the panel takes the drop; cause `dropTarget` requires a `.jp-BookmarksPanel-section` ancestor; `src/panel/tab_drop.ts`
  - evidence: gate-review run 2026-10-28 on 0.7.62: src/__tests__/tab_drop.spec.ts a drop on the panel top bar lands at the tab kind section root passed, Jest 47 of 47 (logs/make-test-gate-review.log)
  - repro: drag a file tab onto the panel header and release: no bookmark is added and no drop mark shows
  - test-tags: UNIT
  - root-cause: 2026-10-28T19:22:37Z @kj the guard asks for a section ancestor; the panel root `.jp-BookmarksPanel` is the boundary, and the header sits outside every section
  - log: 2026-10-28T19:22:37Z @kj added
  - log: 2026-10-28T19:31:21Z @kj fix attempt 1: Jest tab_drop.spec.ts 'a drop on the panel top bar lands at the tab kind section root' failed before the guard (1 failed, 4 passed, logs/jest-review-b2-r1-before-tabdrop.log); passes 5 of 5 after it (make test: Jest 47 of 47)
  - log: 2026-10-28T21:01:45Z @kj closed
- [x] `DEF-PANEL-19-PROXY-INDENT` **Proxy row icon too far left** - MINOR; the icon of a Proxy section row sits 14 px left of the icons of Links, Files and Sessions rows
  - evidence: Galata recent.spec.ts:254 passed: Proxy row icon has the x of a Links row icon; removing caret() fails it with 37 against 51, the 14 px of the defect; Jest section_view.spec.ts passed
  - repro: with one Links bookmark and one Proxy section page, compare the left edge of the two row icons
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-30T13:27:48Z @kj renderRecentRow in src/panel/section_view.ts omits the empty caret() spacer that renderRow adds before the icon
  - log: 2026-10-30T13:27:48Z @kj added
  - log: 2026-10-30T15:57:51Z @kj closed: verified at 0.7.82
- [x] `DEF-PANEL-38-PRESS-RENDER` **A render during a press can lose the click or the drop mark** - MEDIUM; bookmarks_panel.ts:341 replaces every row on each signal; a render between press and release removes the pressed row; in a tab drag it removes the marked row, panel.spec.ts:316-318
  - evidence: setTimeout removed; press_gate.ts renders on click, auxclick or later pointer events; panel.spec.ts 'a render during a press' 5 tests, press_gate.spec.ts; removal proofs red; whole Galata suite 152 of 152, logs/race-fix-3-suite.log; check tmp/workflows/race-fix-3/verify.md
  - repro: click a row while a favicon or a proxy row arrives; reproduce first
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:56Z @kj held open: setTimeout after release still orders the render; to be gated by the click and pointer events
  - log: 2026-10-31T21:04:26Z @kj closed
- [x] `DEF-PANEL-49-THEME-LINE` **Title band line wrong in two themes** - MAJOR; Galaxa Steel Light shows no line between title band and first section band with the filter closed; Galaxa Titanium Dark paints two rows there; owner ordered all 5 themes to follow the rule, then a release of all 5
  - evidence: Pixel render on 2026-11-02, tmp/workflows/band-divider/render-themes.md: 5 of 5 themes, filter closed and scrolled, 10 of 10 rows show exactly 1 differing row; Steel Light 1.0.25 y60 #9aa2ac, Titanium Dark 1.0.65 y61 #212121 only
  - repro: open the panel in Steel Light, filter closed: pixel rows y28-85 all #aeb4bc; in Titanium Dark y60 #424242 and y61 #212121 on band #3c3f41
  - test-tags: MANUAL
  - root-cause: 2026-11-02T22:29:47Z @kj Steel Light style/variables.css:115-117 maps --jp-border-color1, 2 and 3 to --jp-layout-color2, the band fill; Titanium Dark style/variables.css:103 keeps --jp-border-color2 #424242 next to its --jp-border-color3 #212121
  - log: 2026-11-02T22:29:47Z @kj added
  - log: 2026-11-02T22:43:30Z @kj closed
- [x] `DEF-PANEL-56-INDENT` **Section label and row icon sit right of the empty text** - MINOR; the section band label starts at 18 px, after 4 px toggle padding and a 14 px caret; the empty-state text starts at 12 px, so the label sits 6 px right of it and a depth-0 row first icon also starts at 18 px
  - evidence: Galata panel.spec.ts 'panel content shares one left inset' PASSED (logs/session-capture-r4-spec.log: 17 passed, exit 0); label, empty text and depth-0 row icon all 12 px from the panel edge, caret computed width 8px (tmp/workflows/session-capture/check-indent.json)
  - test-tags: FUNCTIONAL
  - repro: open the panel with an empty Links section: "No links..." starts 6 px left of "LINKS (0)" in screenshot 2026-11-04 10:07
  - root-cause: 2026-11-04T09:08:57Z @kj .jp-BookmarksPanel-caret is 14 px wide after the 4 px toggle and row padding, while .jp-BookmarksPanel-empty pads 12 px; an 8 px caret puts the label and the first row icon at 12 px
  - log: 2026-11-04T09:08:57Z @kj added
  - log: 2026-11-04T09:09:05Z @kj edited test-tags added "FUNCTIONAL"
  - log: 2026-11-04T10:19:14Z @kj closed
- [x] `DEF-PANEL-59-SECTION-HEIGHT` **Section band is taller than the AI panel's** - MINOR; The band is 24px because the 24px + button sets the header height; the AI extension's band is content-sized at 21px (4px padding plus one ui-font-size0 line). The band must take its height from the label line, not the button.
  - evidence: Galata panel.spec.ts content-sized band test PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)
  - repro: Measure the LINKS band against the AI extension's FAVOURITES band: 24px against 21px; removing the + button leaves a 21px band.
  - test-tags: FUNCTIONAL
  - root-cause: 2026-11-04T14:30:48Z @kj The 24px plus button inside the header is the header's tallest child, so it fixes the band at 24px.
  - log: 2026-11-04T14:30:48Z @kj added
  - log: 2026-11-04T14:33:55Z @kj owner: shrink the + button to the 21px band; no 24px hit box spilling into the neighbour band
  - log: 2026-11-04T16:56:29Z @kj closed
  - log: 2026-11-04T17:59:58Z @kj edited evidence "Galata tests/panel.spec.ts 'a section band is content-sized and its + button fits it' PASSED; logs/panel-batch-close-spec.log: 60 tests, 58 passed, 2 failed" -> "Galata panel.spec.ts content-sized band test PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)"
- [x] `DEF-PANEL-60-HOVER` **Row hover paints the section band colour** - MEDIUM; Hovering a row paints --jp-layout-color2, the section band fill, so the row reads as part of a band; on the current tab's row the hover also replaces the pale tint. The hover must be one step above the band (--jp-layout-color3) on a row that is not the current tab's.
  - evidence: Galata panel.spec.ts row-hover test PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)
  - repro: In Galaxa Dark Theme - Steel, hover the Notification texts row: its background becomes #404b54, the band fill.
  - test-tags: FUNCTIONAL
  - root-cause: 2026-11-04T14:58:56Z @kj .jp-BookmarksPanel-row:hover at style/base.css:271 sets background var(--jp-layout-color2), the same token as .jp-BookmarksPanel-sectionHeader.
  - log: 2026-11-04T14:58:56Z @kj added
  - log: 2026-11-04T14:59:06Z @kj edited severity "MINOR" -> "MEDIUM"
  - log: 2026-11-04T16:56:29Z @kj closed
  - log: 2026-11-04T17:59:58Z @kj edited evidence "Galata tests/panel.spec.ts 'row hover takes one fill above the band and leaves the current tint' PASSED; logs/panel-batch-close-spec.log: 60 tests, 58 passed, 2 failed" -> "Galata panel.spec.ts row-hover test PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)"
- [-] `DEF-PANEL-61-RECENCY` **Proxy recency classes stay stale while the panel is idle** - MINOR; The in-place 30 s age update rewrites a Proxy row's time and aria-label but not jp-mod-recentlyActive and jp-mod-stale, which only renderRecentRow sets; a row under 60 s keeps the brand emphasis after its age passes 60 s until the next render.
  - repro: Open the panel with a Proxy row under 60 s, wait past 60 s with no render: the age reads 1m while the row keeps jp-mod-recentlyActive.
  - test-tags: FUNCTIONAL
  - root-cause: 2026-11-04T16:50:21Z @kj The recency classes are written only by renderRecentRow; the tick updates the time text in place and never recomputes the age bands.
  - log: 2026-11-04T16:50:21Z @kj added
  - log: 2026-11-04T16:50:25Z @kj rejected: adjudicator deferred round 3: MINOR, predates the delta; the age text, aria-label, title and click stay correct and the next render clears the emphasis; a fix is a new mechanism outside the review's plan rules
- [x] `DEF-PANEL-63-HOVER-OVERLAY` **Section + hover overlay oversized** - MINOR; hovering the + of a section band paints a 24px-wide overlay in the 21px band, wider than the band line; cause: the plus overrides only the height of the 24x24 icon button; fix: size the band controls to a compact square; style/base.css
  - evidence: Galata panel.spec.ts band assertions passed in the 123-test targeted run and the whole suite 176 passed, 0 failed, 0 flaky on 0.7.111; 18x18 box, 14px glyph and 21px band measured
  - repro: hover the + of any section header on the live panel; the overlay is wider than the band
  - test-tags: FUNCTIONAL
  - log: 2026-11-05T12:29:36Z @kj added
  - log: 2026-11-05T16:40:27Z @kj closed: fixed: section band controls are 18x18 with a 14px glyph, hover and active paint the control box, the band stays 21px

## Tab Marks `MARK`

The ribbon and the panel dot of a bookmarked tab

- log: 2026-10-28T19:20:19Z @kj category created

- [x] `DEF-MARK-11-DOWN-AREA` **down-area tab loses its ribbon and panel dot** - MAJOR; a bookmarked tab moved to the down area loses its ribbon and its row the open dot, while the tab menu still offers Remove Tab from Bookmarks; cause `TabMarks` reads only `shell.widgets('main')`, and the ribbon rules name `.lm-DockPanel-tabBar`; `src/mark/marks.ts`
  - evidence: gate-review run 2026-10-28 on 0.7.62: ui-tests/tests/tabmark.spec.ts:104:5 a bookmarked tab in the down area carries the ribbon and the row dot passed (logs/ui-tests-gate-review.log, 86 passed, 0 failed)
  - repro: bookmark a file tab, run application:move-widget {area:'down', id:<data-id>}: the ribbon and the row dot are gone
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T19:20:19Z @kj `_sync` loops over main-area widgets only and the four ribbon rules name `.lm-DockPanel-tabBar` as the ancestor; the down stack is a TabPanelSvg whose tab bar carries `.lm-TabPanel-tabBar`
  - log: 2026-10-28T19:20:19Z @kj added
  - log: 2026-10-28T19:31:21Z @kj fix attempt 1: Galata tabmark.spec.ts 'a bookmarked tab in the down area carries the ribbon and the row dot' failed on 0.7.58 with no data-bookmark on the down tab (logs/ui-tests-review-b2-r1-before-tabmark.log); passed on 0.7.59 (logs/ui-tests-review-b2-r1.log: 36 passed)
  - log: 2026-10-28T21:01:45Z @kj closed

## Links `LINK`

Webpage bookmarks: the tab, URL and favicon of a bookmarked page

- log: 2026-10-28T20:01:37Z @kj category created

- [x] `DEF-LINK-14-DOWN-OPEN` **a bookmarked link moved to the down area opens a second copy** - MAJOR; a bookmarked link tab moved to the down area is marked open, but a click on its row opens a second tab of the same page with the same widget id instead of activating the down tab; cause openLink searches the main area only; `src/link/open_link.ts`
  - evidence: gate-review run 2026-10-28 on 0.7.62: ui-tests/tests/links.spec.ts:304:5 a link tab moved out of the main area is reused covers the down area and passed (logs/ui-tests-gate-review.log, 86 passed, 0 failed)
  - repro: bookmark a same-origin link tab, run application:move-widget {area:'down', id:<data-id>}, click the row: a second tab of the page appears in the main area
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T20:01:37Z @kj openLink finds the open tab with Array.from(app.shell.widgets('main')).find(w => w.id === id), so a tab moved to the down area is invisible to it and the create branch adds a second widget with the same id to the main area
  - log: 2026-10-28T20:01:37Z @kj added
  - log: 2026-10-28T20:09:27Z @kj fix attempt 1 (review b2 round 2 fix-2.patch): 'a link tab moved to the down area is reused' failed on 0.7.59, 1 main-dock tab of the id after the click (logs/ui-tests-review-b2-r2-before.log); openLink now searches main and down; passed on 0.7.60, links.spec.ts 16 of 16 (logs/ui-tests-review-b2-r2.log); left open
  - log: 2026-10-28T21:01:45Z @kj closed
- [x] `DEF-LINK-16-SIDE-OPEN` **a bookmarked link moved to a side panel opens a second copy** - MAJOR; a bookmarked link tab moved to the left or right sidebar is marked open, but a click on its row adds a second tab of the page with the same widget id instead of activating the sidebar tab; cause openLink searches the main and down areas only; `src/link/open_link.ts`
  - evidence: gate-review run 2026-10-28 on 0.7.62: ui-tests/tests/links.spec.ts:304:5 a link tab moved out of the main area is reused covers the left and right areas and passed (logs/ui-tests-gate-review.log, 86 passed, 0 failed)
  - repro: bookmark a same-origin link tab, run application:move-widget {area:"left", id:<data-id>}, click the row: a second tab of the page appears in the main area
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T20:33:23Z @kj openLink finds the open tab among shell.widgets('main') and shell.widgets('down') only, so a tab moved to the left or right sidebar is invisible and the create branch adds a second widget with the same id to the main area
  - log: 2026-10-28T20:33:23Z @kj added
  - log: 2026-10-28T20:37:36Z @kj fix attempt 1 (review b2 round 3 fix-1.patch): 'a link tab moved out of the main area is reused' failed on 0.7.60 after the move to the left sidebar, 1 main-dock tab of the id after the row click (logs/ui-tests-review-b2-r3-before.log); openLink now searches main, left, right and down; passed on 0.7.61, links.spec.ts 16 of 16 (logs/ui-tests-review-b2-r3.log); left open; reason: the log records the before and after runs with their log paths, which the next reader needs
  - log: 2026-10-28T21:01:45Z @kj closed
- [x] `DEF-LINK-26-FAVICON-TOKEN` **Favicon read sends the lab token to a proxied service** - MAJOR; src/link/favicon.ts reads a same-origin page and its icon with ServerConnection.makeRequest, which adds Authorization: token; jupyter-server-proxy forwards that header, so the service on the port receives the lab token
  - evidence: a49b4dd: tmp/workflows/favicon-token/driver.js on a lab with a token failed on 34906c1 and passes 8 of 8 after the fix; no Authorization or X-XSRFToken reaches the service; favicon.spec.ts 98 Jest green; links.spec.ts 16 of 16; review round 7 SHIP
  - repro: lab with a token; bookmark a link to /proxy/<port>/; the service on the port logs Authorization: token <lab token>
  - test-tags: UNIT, FUNCTIONAL
  - root-cause: 2026-10-31T14:53:59Z @kj sameOriginIcon uses makeRequest; readServiceName already uses plain fetch for this reason
  - log: 2026-10-31T14:53:59Z @kj added
  - log: 2026-10-31T15:28:59Z @kj review round 6: the plain fetch dropped no-store, so a bookmark on a reused port stored the previous service's icon; adding cache no-store to both reads
  - log: 2026-10-31T15:40:26Z @kj closed
- [x] `DEF-LINK-39-EDIT-ICON` **Edit dialog save drops an icon that arrived after it opened** - MINOR; edit_link.ts:42-50 and folder_select.ts:40 replace the node whole with what the dialog copied; the icon does not return because storeFavicon runs only on a changed URL
  - evidence: links.spec.ts 'Save in the edit dialog keeps an icon that arrived while it was open' red then green; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: New Bookmark for a slow page, Edit at once, Save after the answer
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:54Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-LINK-43-DOUBLE-ADD` **Add to Bookmarks can add the same link twice** - MINOR; commands.ts:226-232 does not test the fresh nodes, while tab_add.ts:64-66 does
  - evidence: recent.spec.ts 'Add to Bookmarks adds one link while its save still runs' red then green; whole Galata suite 145 of 145, logs/race-fix-2-suite.log; independent check tmp/workflows/race-fix/verify.md
  - repro: a second lab window that still lists the row, or a click while the first save runs
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:55Z @kj added
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-LINK-58-FAVICON` **Added link stores no favicon** - MAJOR; A link added from a tab stores its URL but no icon, so the row shows the generic link icon. The saved bookmark for proxy/8770/ has no icon key; the fetch returns nothing or its store update is lost.
  - evidence: Galata links.spec.ts tab-icon fallback test PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)
  - root-cause: 2026-11-04T15:21:05Z @kj The page serves no favicon: no icon link in its HTML and /favicon.ico answers 404, so storeFavicon stored nothing. The owner chose the tab's widget icon instead.
  - repro: Add the tab at <base>proxy/8770/ to Bookmarks, then read the saved settings: the link has no icon.
  - test-tags: UNIT, FUNCTIONAL
  - log: 2026-11-04T14:04:36Z @kj added
  - log: 2026-11-04T14:46:33Z @kj owner ruling: store the tab's widget icon when the page serves none; recorded as a new LINK criterion, not a fallback change
  - log: 2026-11-04T16:56:29Z @kj closed
  - log: 2026-11-04T17:59:58Z @kj edited evidence "Galata tests/links.spec.ts 'a tab widget icon fills in when the page serves no favicon' PASSED; logs/panel-batch-close-spec.log: 60 tests, 58 passed, 2 failed" -> "Galata links.spec.ts tab-icon fallback test PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)"
- [x] `DEF-LINK-65-CLI-SLASH` **CLI link with a leading slash opens a 404** - MAJOR; add link /lab/tree/README.md, the --help example, stores the path as typed; toAbsoluteUrl joins it to the base URL, so the click opens the base URL followed by /lab/tree/README.md, a path with two slashes that no route serves, and its tab gets no ribbon
  - evidence: Jest link_url.spec.ts 'a stored path with a leading slash opens on the origin' passed; toAbsoluteUrl resolves a path with one leading slash on the lab origin; build_test 2026-11-13: Jest 176, pytest 135, Galata 186 passed
  - root-cause: 2026-11-13T07:50:16Z @kj toAbsoluteUrl joined every stored value that has no scheme to the base URL, which ends in a slash
  - repro: jupyterlab-bookmarks add link /lab/tree/README.md, reload the page, click the row: the tab shows 404
  - test-tags: UNIT
  - log: 2026-11-13T07:17:15Z @kj added
  - log: 2026-11-13T07:36:54Z @kj amended text "add link /lab/tree/README.md, the --help example, stores the path as typed; toAbsoluteUrl joins it to the base URL, so the click opens http://host//lab/tree/README.md and its tab gets no ribbon" -> "MAJOR; add link /lab/tree/README.md, the --help example, stores the path as typed; toAbsoluteUrl joins it to the base URL, so the click opens the base URL followed by /lab/tree/README.md, a path with two slashes that no route serves, and its tab gets no ribbon"
  - log: 2026-11-13T07:50:16Z @kj closed
- [x] `DEF-LINK-66-NO-SCHEME` **Typed URL with no scheme saved as a lab path** - MEDIUM; example.com/page typed into the URL field of New Bookmark or Edit Bookmark is stored relative to the lab base URL, so the click opens a 404 page of the lab; the command line refuses the same input
  - evidence: Jest link_url.spec.ts 'a typed host name with no scheme gets https' passed; editLink stores withScheme of the typed text; build_test 2026-11-13: Jest 176, pytest 135, Galata 186 passed
  - root-cause: 2026-11-13T07:50:17Z @kj editLink passed the typed text to toStoredUrl, which resolves a value with no scheme under the lab base URL
  - repro: Links + menu, New Bookmark..., URL example.com/page, Save, click the row: a lab tab shows 404
  - test-tags: UNIT
  - log: 2026-11-13T07:17:15Z @kj added
  - log: 2026-11-13T07:50:17Z @kj closed
- [x] `DEF-LINK-70-OPEN-COPY` **Row click on a link whose bookmarked tab is still open opens a second copy of the page** - MEDIUM; openLink looked only for its own tab id bookmarks-link-<id>, so the tab the bookmark was added from, which the row marks as open, was not found and the click added a second tab of the same page
  - evidence: Galata links.spec.ts 'click activates the tab the link was added from' passed: one tab and one frame after the click; build_test 2026-11-13: Jest 176, pytest 135, Galata 187 passed
  - repro: open a lab page with help:open, Add Tab to Bookmarks, leave the tab open, click the row in Links: two tabs show the page
  - test-tags: FUNCTIONAL
  - root-cause: 2026-11-13T08:45:28Z @kj openLink matched the open tab by widget id only, never by the address the tab shows
  - log: 2026-11-13T08:45:28Z @kj added
  - log: 2026-11-13T08:58:13Z @kj closed
- [x] `DEF-LINK-71-AWS-READDED` **Removed AWS login link comes back** - MINOR; a Links bookmark AWS login, removed in the panel, is in Links again later
  - test-tags: MANUAL
  - evidence: grep -rn jupyterlab-bookmarks over ~/.agents/skills/my-aws and my-delaval prints nothing; expiry rules re-send the Open AWS login notification; make test exit 0 (Jest 176/176, pytest 135); review round 2 SHIP, 0 findings; tmp/workflows/def-link-71
  - repro: remove AWS login in Links; run an AWS login through the my-aws or my-delaval skill; the link is back
  - root-cause: 2026-12-11T08:01:52Z @kj agents run jupyterlab-bookmarks add link ${JUPYTERHUB_SERVICE_PREFIX}proxy/8765/ --name "AWS login" on every AWS login, as my-aws SKILL.md:38 and my-delaval SKILL.md:20, references/login.md:21 instruct; graph-engine session ran it 2026-12-08T09:56Z, 2026-12-08T21:20Z, 2026-12-09T19:56Z, 2026-12-11T07:57Z; extension code not involved
  - log: 2026-12-11T08:01:52Z @kj added
  - log: 2026-12-11T08:30:33Z @kj closed
  - log: 2026-12-11T08:30:42Z @kj edited test-tags added "MANUAL"
- [x] `DEF-LINK-74-REMOVED-RETURNS` **Removed link shown again** - MEDIUM; owner: a removed AWS login link comes back and its page tab shows as bookmarked; owner suspects browser local storage; the agents' jupyterlab-bookmarks add (DEF-LINK-71-AWS-READDED) may not be the only cause
  - evidence: ACC-CLI-161-NO-DUPLICATE and ACC-PANEL-160-REFRESH-VISIBLE closed; Galata removed-link 12/12 on 1.0.28 (2 failed on 1.0.27); whole Galata suite 202 passed; review last round SHIP; make test exit 0
  - test-tags: FUNCTIONAL
  - related: DEF-LINK-71-AWS-READDED
  - repro: reproduce first: remove a Links bookmark of an open page tab, then reload, open a second lab window, reopen the page
  - root-cause: 2026-12-11T09:54:51Z @kj proven: every return was a new jupyterlab-bookmarks add by agents (new id, CLI node shape; DEF-LINK-71-AWS-READDED); the CLI adds a duplicate of an existing page, and Remove Bookmark removes one copy, so other copies keep the row and the tab mark; an open page reads the bookmarks only when it saves or reloads, so it shows an old list
  - root-cause: 2026-12-11T09:24:37Z @kj cause unknown; suspects: a second lab window saving its old list, browser state, the Proxy row Add to Links
  - log: 2026-12-11T09:24:37Z @kj added
  - log: 2026-12-11T09:24:43Z @kj edited test-tags added "FUNCTIONAL"
  - log: 2026-12-11T09:26:17Z @kj amended text "owner: a removed AWS login link comes back and its page tab shows as bookmarked; owner suspects browser local storage; the agents' jupyterlab-bookmarks add (DEF-LINK-71) may not be the only cause" -> "owner: a removed AWS login link comes back and its page tab shows as bookmarked; owner suspects browser local storage; the agents' jupyterlab-bookmarks add (DEF-LINK-71-AWS-READDED) may not be the only cause"
  - log: 2026-12-11T09:54:51Z @kj root-cause overridden; reason: investigation wf_a9c48f97-809
  - log: 2026-12-11T11:22:29Z @kj closed
  - log: 2026-12-11T11:22:37Z @kj edited evidence "ACC-CLI-161 and ACC-PANEL-160 closed; Galata removed-link 12/12 on 1.0.28 (2 failed on 1.0.27); whole Galata suite 202 passed; review wf_b652bb51-9e6 + wf_ea00780b-bb8 last round SHIP; make test exit 0" -> "ACC-CLI-161-NO-DUPLICATE and ACC-PANEL-160-REFRESH-VISIBLE closed; Galata removed-link 12/12 on 1.0.28 (2 failed on 1.0.27); whole Galata suite 202 passed; review last round SHIP; make test exit 0"

## Accessibility `ARIA`

Screen-reader cues: status messages and announcements

- log: 2026-10-28T20:01:43Z @kj category created

- [x] `DEF-ARIA-15-BANNER-STATUS` **error banner is never announced to screen readers** - MINOR; the session Environment and the File not found banners are plain divs with no live-region role, so a screen-reader user who types an invalid line hears the field's invalid state but not the sentence that says what is wrong; cause the banners carry no role=status; `src/dialogs/edit_session.ts`, `src/dialogs/edit_file.ts`
  - evidence: gate-review run 2026-10-28 on 0.7.62: the role=status pins in ui-tests/tests/sessions.spec.ts:428:7 and ui-tests/tests/files.spec.ts:213:5 passed (logs/ui-tests-gate-review.log, 86 passed, 0 failed)
  - repro: with a screen reader, edit a session and type 1K=x into Environment: the banner appears and nothing is announced
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-28T20:01:43Z @kj both banner divs are created without a live-region role, so revealing the hidden element adds no status message an assistive technology announces
  - log: 2026-10-28T20:01:43Z @kj added
  - log: 2026-10-28T20:09:21Z @kj fix attempt 1 (review b2 round 2 fix-3.patch): the role=status pins in 'invalid env line disables Save' and 'missing location shows the banner' failed on 0.7.59 with the attribute null (logs/ui-tests-review-b2-r2-before.log); both banners carry role=status; both cases passed on 0.7.60 (logs/ui-tests-review-b2-r2.log); left open
  - log: 2026-10-28T21:01:45Z @kj closed

## Build and Tooling `BUILD`

The build, lint and CI checks over the repository

- log: 2026-10-28T20:56:37Z @kj category created

- [x] `DEF-BUILD-17-TRACKER-PRETTIER` **lint check fails on docs/acc-crit.md because prettier rewrites its wildcards** - MAJOR; `jlpm run lint:check` exits 1 in its prettier:check stage on `docs/acc-crit.md`, the same check CI runs; prettier reads the `NAME_*` wildcards in the mechanism and evidence lines as emphasis and would rewrite six lines, `JPY_*` to `JPY__` and `src/__tests__` to `src/**tests**`; fix unknown; `docs/acc-crit.md`
  - evidence: .prettierignore now ignores docs/acc-crit*.md, docs/defects*.md, docs/pm-hand-edits.md, .agents/JOURNAL.md; logs/lint-gatefix-stylelint.log exit 0, logs/lint-gatefix-eslint.log exit 0 (0 errors, 43 warnings), logs/lint-gatefix-prettier.log exit 0; trackers and journal byte-identical after the run (cmp)
  - repro: PATH=$PWD/.nodeenv/bin:$PATH jlpm run lint:check; node_modules/.bin/prettier --check docs/acc-crit.md exits 1 naming the file (logs/lint-gate-review.log)
  - test-tags: MANUAL
  - root-cause: 2026-10-28T20:56:37Z @kj .prettierignore lists neither `docs/acc-crit*.md` nor `docs/defects*.md`, so jlpm prettier formats the pm-tools trackers and its markdown emphasis parsing consumes the wildcard asterisks; make install runs the same write on every build
  - log: 2026-10-28T20:56:37Z @kj added
  - log: 2026-10-28T20:59:01Z @kj closed
- [x] `DEF-BUILD-31-MOCK-PYPI` **Check Release gets 400 from the mock PyPI** - MEDIUM; Check Release on 661a7c2: the sdist of the next version was refused with HTTP 400 by the mock PyPI server on port 8081; the bytes of each build decide the result
  - evidence: CI on 5f6b9d2: Check Release run 41302299929 success; Build run 41302299998 success with build, Check Links, test_isolated and Integration tests. The before-publish-assets hook raises MEMFILE_MAX in the installed pypiserver copy, and the mock PyPI accepted the sdist.
  - repro: twine upload of the local sdist to pypiserver 2.3.2 on Python 3.13: MultipartError: Memory limit reached
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-31T16:15:11Z @kj pypiserver 2.3.2 vendors bottle.py with MEMFILE_MAX = 102400
  - log: 2026-10-31T16:15:11Z @kj added
  - log: 2026-11-01T11:01:19Z @kj amended text "Check Release on 661a7c2: sdist of 0.7.88 refused with HTTP 400 from http://0.0.0.0:8081/; the bytes of each build decide the result" -> "Check Release on 661a7c2: the sdist of the next version was refused with HTTP 400 by the mock PyPI server on port 8081; the bytes of each build decide the result"
  - log: 2026-11-01T11:46:07Z @kj closed
- [x] `DEF-BUILD-69-TRACKER-LINKS` **Check Links fails on URLs quoted in the defects tracker** - MAJOR; repro and log lines of docs/defects.md quote loopback and workbench addresses, which the link check reads as links of the file; Check Links is red at 8946e80 with 4 failed
  - evidence: Build 43390555557 green at c411234: Check Links passed with ignore_glob docs/defects.md and the PayPal host in ignore_links; Integration tests passed
  - root-cause: 2026-11-13T07:50:17Z @kj the check-links step had no ignore_glob for docs/defects.md
  - repro: push any commit and read the Check Links job of the Build workflow
  - test-tags: MANUAL
  - log: 2026-11-13T07:36:54Z @kj added
  - log: 2026-11-13T08:22:57Z @kj closed

## Proxy Section `PROXY`

The Proxy section of the panel, its tap and its popup

- log: 2026-10-30T19:45:12Z @kj category created

- [x] `DEF-PROXY-20-SERVERS-UPDATE` **Tap does not load with servers.update** - MAJOR; c.ServerProxy.servers.update(...) in the server config: extension fails to load with TypeError, no page is ever listed
  - evidence: Real lab with c.ServerProxy.servers.update: extension loads, page and named server get rows; assignment form, no config, base URL pass; no proxy stays inert. Old read logs TypeError, no row. pytest test_prefixes_hold_the_config_and_entry_point_servers passes, fails without the fix. Galata 118 of 118
  - repro: set c.ServerProxy.servers.update({'x': {...}}), start the server, open /proxy/<port>/: proxy-opens stays []
  - test-tags: UNIT
  - root-cause: 2026-10-30T19:45:12Z @kj proxy_prefixes iterates the unresolved LazyConfigValue of serverapp.config.ServerProxy.servers
  - log: 2026-10-30T19:45:12Z @kj added
  - log: 2026-10-30T20:36:40Z @kj closed
- [x] `DEF-PROXY-21-SECOND-TAB` **Row click opens a second lab tab after the page moved** - MAJOR; a page opened in a lab tab with an id other than server-proxy:<url>, whose address then changed: row click opens a duplicate tab at the start page; HEAD reused the tab
  - evidence: Real lab: tab id tile-1 after pushState, launcher card tab after a link click: row click keeps 1 tab, current; without the fix 2 tabs. Galata recent.spec.ts:426 passes, fails without the fix at :458. Residual: tab from another route that redirected then navigated gets one duplicate
  - repro: server-proxy:open with id tile-1, history.pushState in the frame, click the row: two tabs
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-30T19:45:13Z @kj openRecent compares only the frame's live address with entry.url, and the feed's generated id is not the opening route's id
  - log: 2026-10-30T19:45:13Z @kj added
  - log: 2026-10-30T20:36:40Z @kj closed
- [x] `DEF-PROXY-22-TWO-ROWS` **One popup open gives two rows on a redirect** - MEDIUM; typed name, no finished read, a page that redirects: rows for the entered URL and the final URL, for one open and one tab
  - evidence: Real lab: Name first, redirecting Path, Open: 1 row with the typed name at the final URL, 1 tab; without the fix 2 rows. Popup blocker on, slow page: page opens, 3,048 ms at most. Galata proxy.spec.ts:642 passes, fails without the fix at :672
  - repro: popup, Name first, then Port and a Path that redirects, Open: PROXY (2)
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-30T19:45:13Z @kj the typed arm of openProxyPage skips the read, so the row holds the entered URL while the proxy reports the final URL
  - log: 2026-10-30T19:45:13Z @kj added
  - log: 2026-10-30T20:36:40Z @kj closed
- [x] `DEF-PROXY-23-PORT-CUE` **Port error cue wrong in both states** - MINOR; Port 70000 with the caret in the field shows the normal focus ring; an untouched empty Port goes red when left
  - evidence: Real lab: Port 70000 under the caret red, untouched empty Port not red, valid Port brand ring; 5 edit dialogs, 72 computed states identical. Galata proxy.spec.ts:248 passes, fails without the fix at :262
  - repro: popup: type 70000, computed border is the brand ring; empty Port, press Tab: red
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-30T19:45:13Z @kj the :focus rule overrides :invalid in style/base.css, only .jp-mod-error has a red focus rule, and :invalid matches an empty required field
  - log: 2026-10-30T19:45:13Z @kj added
  - log: 2026-10-30T20:36:40Z @kj closed
- [x] `DEF-PROXY-24-ROW-TOOLTIP` **Long page title unreadable on its row** - MINOR; a Proxy row ends in an ellipsis and its tooltip shows the URL only, while names now come from page titles
  - evidence: Real lab: 84-character title cut by the ellipsis, tooltip holds name and URL, typed name too. Jest 'puts the name and the URL in the tooltip of a row' passes. No mutation run
  - repro: 84-character page title in the default panel width: tooltip is the URL alone
  - test-tags: UNIT
  - root-cause: 2026-10-30T19:45:13Z @kj renderRecentRow sets row.title to entry.url
  - log: 2026-10-30T19:45:13Z @kj added
  - log: 2026-10-30T20:36:40Z @kj closed
- [x] `DEF-PROXY-25-BROWSER-CHECK` **Plugin fails to activate in the CI browser check** - CRITICAL; commit 1854fbe, CI job build, python -m jupyterlab.browser_check: Plugin 'jupyterlab_bookmarks_manager_extension:plugin' failed to activate; JupyterLab 4.6.5, jupyter-server-proxy 4.6.0; cause unknown, local gates ran 4.6.4; 0.7.84 is not published
  - evidence: scoped name bcb8306 removes the underscore from the plugin id; fleet build_test on JupyterLab 4.6.5: browser check passed, Galata 124 passed 0 failed, Jest 86, pytest 80; logs/fleet-build-test.log
  - root-cause: 2026-10-30T21:57:52Z @kj JupyterLab 4.6.5 bundles fast-uri 3.1.8, which throws 'URI scheme is malformed' on the underscore in the plugin id; the settings registry's load rejects, shown as i.forEach is not a function, and activation stops; dc85385 fails the same on 4.6.5, its green run was on 4.6.4
  - repro: CI-equal environment: jupyterlab>=4.6,<5 plus the wheel with its test extra, then python -m jupyterlab.browser_check
  - test-tags: FUNCTIONAL
  - log: 2026-10-30T21:33:10Z @kj added
  - log: 2026-10-30T21:57:52Z @kj Star Colonel ordered the scoped rename; a version cap is against the skill's rule
  - log: 2026-10-30T23:23:07Z @kj closed
- [-] `DEF-PROXY-27-NAME-COOKIE` **Popup name read sends the login cookie to the entered port** - MINOR; the Open Proxy Page popup sends a GET to the entered port and path to read the service name; it carries the login cookie, never the token
  - repro: open the popup, enter a port; the service on the port receives a GET with the lab login cookie
  - test-tags: FUNCTIONAL
  - root-cause: 2026-10-31T14:54:07Z @kj the proxy requires a login, so the name cannot be read without the cookie; the browser sends the same cookie when the page opens
  - log: 2026-10-31T14:54:07Z @kj added
  - log: 2026-10-31T14:54:07Z @kj rejected: Star Colonel accepted it on 2026-10-31: Name must follow the service name, and that read needs the cookie
- [x] `DEF-PROXY-40-REMOVE-RETURNS` **A removed proxy row returns during a read of the server list** - MINOR; proxy_feed.ts:34-37 and 49-50 merge an entry read before the removal; the row returns named by its raw URL
  - evidence: removal adds a read and holds the URL until it finishes; recent.spec.ts 3 tests, proxy_feed.spec.ts 5 tests; orders A, B red then green; removal proofs red; logs/race-fix-2-suite.log 145 of 145; check tmp/workflows/race-fix-2/verify.md
  - repro: Remove from Proxy while a title read of another page runs
  - test-tags: FUNCTIONAL
  - log: 2026-10-31T16:40:55Z @kj added
  - log: 2026-10-31T18:38:48Z @kj independent check rejected the fix: proxy_feed.ts takes listed after the GET; a row removed during the GET or an earlier read returns
  - log: 2026-10-31T19:51:55Z @kj closed
- [x] `DEF-PROXY-57-CAPTURE` **Proxy page at 8770 not listed** - MAJOR; A page at <base>proxy/8770/ opened through the server proxy is absent from the Proxy section; only btop-web shows. The page is also a Links bookmark, and a bookmarked page is excluded, so the tap may have missed the request or the exclusion hid it.
  - evidence: Galata recent.spec.ts listed-page and reopen tests PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)
  - root-cause: 2026-11-04T15:21:05Z @kj The Proxy render hid the page through recentWithoutBookmarks because a Links bookmark held the same listed URL; the tap captured it. The owner removed the exclusion.
  - repro: Open https://workbench.behemoth.galaxalabs.com/user/konrad.jelen/proxy/8770/ through the lab proxy, then read the Proxy section before bookmarking the page.
  - test-tags: UNIT, INTEGRATION
  - log: 2026-11-04T14:04:34Z @kj added
  - log: 2026-11-04T14:46:30Z @kj owner ruling: list bookmarked proxy pages; remove the recentWithoutBookmarks filter and invert the two Recent tests
  - log: 2026-11-04T16:56:29Z @kj closed
  - log: 2026-11-04T17:59:58Z @kj edited evidence "Galata tests/recent.spec.ts 'a proxy page is listed with its title and survives a reload' and 'a row reopens its page, moves to the top and offers its menu' PASSED; logs/panel-batch-close-spec.log: 60 tests, 58 passed, 2 failed" -> "Galata recent.spec.ts listed-page and reopen tests PASSED; targeted spec 60 of 60, whole Galata suite 167 of 167, 0 failed (logs/panel-batch-close-spec.log, logs/panel-batch-suite.log)"
- [x] `DEF-PROXY-62-MOCKUP` **Mockup proxy page not listed** - MAJOR; the mockup page handed over through the lab proxy in session 823c6e8a is absent from the Proxy section; six opens were held and never read; cause: a soft reload replaces the held list then aborts on the already-registered event schema; proxy_tap.py
  - evidence: double-install pytest 42 passed and fails on the old code with the duplicate-schema error; make test Jest 145, pytest 117, auth gate; live soft reload added the extension; GET proxy/42441/tap-fix-probe.html appeared in proxy-opens
  - root-cause: 2026-11-04T21:26:45Z @kj install_tap replaces settings[HELD_OPENS] with a new empty dict before register_event_schema; a soft reload then raises that the schema is already registered, so the feed empties and the tap is not re-wrapped; proxy_tap.py:141-165
  - repro: open http://127.0.0.1:8888/user/konrad.jelen/proxy/47987/workbench-card-mockup.html, then read the Proxy section: no row, and GET proxy-opens answers []
  - test-tags: FUNCTIONAL
  - log: 2026-11-04T21:11:07Z @kj added
  - log: 2026-11-04T21:26:45Z @kj attempted: GET <base>proxy/8899/probe.html with Accept: text/html through the live proxy returned 200; proxy-opens stayed []
  - log: 2026-11-04T21:26:45Z @kj attempted: soft reload of the live server - jupyterlab_bookmarks_manager_extension not added: The schema, https://github.com/stellarshenson/jupyterlab_bookmarks_extension/events/proxy-open, is already registered.
  - log: 2026-11-04T21:47:51Z @kj confirmed: server log shows six 200 GETs of the mockup proxy page, each followed 13-34 ms later by a proxy-opens read with no entry; last working take 2026-11-03 22:45:08; reloads from 20:52:33 today
  - log: 2026-11-04T21:47:51Z @kj edited repro "open the handed-over mockup URL through the lab proxy, then read the Proxy section" -> "open http://127.0.0.1:8888/user/konrad.jelen/proxy/47987/workbench-card-mockup.html, then read the Proxy section: no row, and GET proxy-opens answers []"
  - log: 2026-11-04T21:47:51Z @kj edited text "the mockup page handed over through the lab proxy in session 823c6e8a is absent from the Proxy section; cause under investigation" -> "the mockup page handed over through the lab proxy in session 823c6e8a is absent from the Proxy section; six opens were held and never read; cause: a soft reload replaces the held list then aborts on the already-registered event schema; proxy_tap.py"
  - log: 2026-11-04T22:04:16Z @kj closed: fixed: install_tap reuses the held dict, registers the proxy-open schema only when absent, returns before wrapping twice; v0.7.104
  - log: 2026-11-04T22:47:16Z @kj hardened after adversarial review: unwrap-and-rewrap at 0.7.105; review round 2 SHIP; live probe proxy/37553/tap-review-probe.html held
- [x] `DEF-PROXY-64-BROKEN-ICON` **Proxy row draws a broken image** - MEDIUM; the Proxy row 'Which file browser extensions move i...' shows the browser's broken-image glyph instead of a favicon or the web icon (owner screenshot 2026-11-06 15:00, lab on 1.0.12); cause unknown: likely the stored icon does not decode as an image and the row has no fallback
  - evidence: capIcon keeps only data:image/ with data; load drops a saved non-image icon; a failed row icon falls back; Jest favicon and section_view specs, Galata blankicon, data:, row and emptypng cases; suite 186 passed on 1.0.17; Jest 174, pytest 135; review round 8 SHIP
  - root-cause: 2026-11-06T14:48:25Z @kj the page declares link rel=icon href="data:," to suppress the favicon request; sameOriginIcon in src/link/favicon.ts returned any data: href unchanged and capIcon checked only length, so the row stored 'data:,' and drew it as an img that does not decode; same path for same-origin Links; present since 0.7.93
  - test-tags: UNIT, FUNCTIONAL
  - related: ACC-RECENT-153-ROW-ICON
  - repro: open the proxied app of that row, reload the lab, look at its Proxy row icon
  - log: 2026-11-06T14:02:06Z @kj added
  - log: 2026-11-06T14:02:11Z @kj edited test-tags added "UNIT, FUNCTIONAL"
  - log: 2026-11-06T14:03:05Z @kj second screenshot: only the newest row (added on 1.0.12) is broken; btop-web shows its favicon, an older row and the row's own lab tab show the globe; likely cause: the page declares an icon that is not a drawable image (such as href data:,) and the read stores it
  - log: 2026-11-06T15:50:51Z @kj variant fixed: an empty image data URL such as data:image/x-icon;, also left a blank slot; capIcon now needs data after the comma (patch r6-2, Jest favicon.spec); 1.0.16, whole Galata suite 185 passed
  - log: 2026-11-06T15:59:28Z @kj review round 7 SHIP; owner ruling 2026-11-06: an undrawable image-typed icon (empty PNG placeholder data:image/png;base64,iVBORw0KGgo=) gets a fallback on load error, no third text rule; workflow wf-img-fallback.js
  - log: 2026-11-06T16:26:36Z @kj fallback on load error applied (patch r7-1): a row icon img that fails to load is replaced by the web icon (Proxy) or link icon (Links); 1.0.17, whole Galata suite 186 passed
  - log: 2026-11-06T16:30:03Z @kj closed
- [x] `DEF-PROXY-75-NEW-FAVICON` **Proxy row misses a favicon its page gained** - MINOR; Proxy row 'AWS login' shows the web icon while its lab tab shows the page's favicon (owner screenshot 2026-12-16 13:12, lab on 1.0.27, same icon code as 1.0.29); the page gained favicon.svg after its row's one icon read in that lab page load
  - evidence: _take forgets a read that found no icon; Galata proxy-new-favicon.spec.ts same-load reopen PASSED on 1.0.30, failed on 1.0.27; Jest can-fail 3 tests; whole suite 204 passed; ACC-RECENT-153-ROW-ICON closed; owner checked live
  - root-cause: 2026-12-16T12:28:58Z @kj RecentProxyStore._take skips a listed row with no icon once its key is in _tried (src/recent/recent.ts:395-402); _tried empties only on a lab page load, as ACC-RECENT-153-ROW-ICON prescribes; Galata same-load reopen fails, after-reload passes
  - repro: open a proxied page that serves no favicon, add a favicon to the page, open it again; the Proxy row keeps the web icon
  - test-tags: UNIT, FUNCTIONAL
  - log: 2026-12-16T12:13:53Z @kj added
  - log: 2026-12-16T12:28:58Z @kj amended text "Proxy row 'AWS login' shows the web icon while its lab tab shows the page's favicon (owner screenshot 2026-12-16 13:12, lab on 1.0.29); likely cause: a row without an icon re-reads it at most once per lab page load, so a favicon added later is missed; reproduce first" -> "Proxy row 'AWS login' shows the web icon while its lab tab shows the page's favicon (owner screenshot 2026-12-16 13:12, lab on 1.0.27, same icon code as 1.0.29); the page gained favicon.svg after its row's one icon read in that lab page load"
  - log: 2026-12-16T13:03:10Z @kj closed

