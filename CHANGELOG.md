# Changelog

## [9.1.0](https://github.com/opencloud-eu/web/releases/tag/v9.1.0) - 2026-12-25

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @dschmidt, @gaupe75, @kulmann, @mammuth, @nikof7, @suse-coder, @tammi-23, @treee111, @v-scharf

### 🐛 Bug Fixes

- fix: show modals on top of the mobile navigation [[#4911](https://github.com/opencloud-eu/web/pull/4911)]
- fix(web-runtime): show the apps illustration on the empty account apps page [[#4873](https://github.com/opencloud-eu/web/pull/4873)]
- fix: rename the calendar entry to calendar setup [[#4853](https://github.com/opencloud-eu/web/pull/4853)]
- fix: keep focus inside the versions sidebar [[#4833](https://github.com/opencloud-eu/web/pull/4833)]
- fix(admin-settings): polish the encrypted spaces filter [[#4847](https://github.com/opencloud-eu/web/pull/4847)]
- fix(yjs): install corepack in the server image [[#4857](https://github.com/opencloud-eu/web/pull/4857)]
- fix: accentuate only new or renamed items in the files list [[#4836](https://github.com/opencloud-eu/web/pull/4836)]
- fix: correct a11y markup and add accessibility guidance for agents [[#4842](https://github.com/opencloud-eu/web/pull/4842)]
- fix: show the copy cursor for dropped files only where they can be dropped [[#4824](https://github.com/opencloud-eu/web/pull/4824)]
- fix: percent-encode the space id in WebDAV urls [[#4794](https://github.com/opencloud-eu/web/pull/4794)]
- fix: make the "User Light" role name translatable [[#4825](https://github.com/opencloud-eu/web/pull/4825)]
- fix: count spaces in the footer of favorites and search results [[#4822](https://github.com/opencloud-eu/web/pull/4822)]
- fix: screen reader announcements and focus fixes [[#4798](https://github.com/opencloud-eu/web/pull/4798)]
- fix: files staying in processing after upload or copy [[#4726](https://github.com/opencloud-eu/web/pull/4726)]
- fix(design-system): close a drop on escape when the focus never entered it [[#4805](https://github.com/opencloud-eu/web/pull/4805)]
- fix: blank files list for unknown stored view modes [[#4799](https://github.com/opencloud-eu/web/pull/4799)]
- fix: show copy action in shared with me [[#4734](https://github.com/opencloud-eu/web/pull/4734)]
- fix: allow replacing a folder in another space than the open one [[#4788](https://github.com/opencloud-eu/web/pull/4788)]
- fix: improve upload error handling and quota messages [[#4704](https://github.com/opencloud-eu/web/pull/4704)]
- fix: keep publishing an event to the other subscribers when one fails [[#4778](https://github.com/opencloud-eu/web/pull/4778)]
- fix: fall back to english for unsupported browser languages [[#4768](https://github.com/opencloud-eu/web/pull/4768)]
- fix: say when the groups and quota of a user could not be loaded [[#4689](https://github.com/opencloud-eu/web/pull/4689)]
- fix: wrap entity names in »« in all messages [[#4738](https://github.com/opencloud-eu/web/pull/4738)]
- fix: show actual share expiration time in access details [[#4753](https://github.com/opencloud-eu/web/pull/4753)]

### 📈 Enhancement

- feat(extension-sdk): load the translations of an extension per language [[#4865](https://github.com/opencloud-eu/web/pull/4865)]
- feat: lazy load the views of the remaining built-in apps [[#4863](https://github.com/opencloud-eu/web/pull/4863)]
- feat: typed custom component extension points [[#4849](https://github.com/opencloud-eu/web/pull/4849)]
- feat: independent progress bars for apps [[#4845](https://github.com/opencloud-eu/web/pull/4845)]
- feat(web-runtime): show the name of the current app [[#4858](https://github.com/opencloud-eu/web/pull/4858)]
- feat: lazy load built-in app views and handle missing chunks [[#4846](https://github.com/opencloud-eu/web/pull/4846)]
- feat(web-runtime): add an extension point at the top of the sidebar navigation [[#4856](https://github.com/opencloud-eu/web/pull/4856)]
- feat(yjs): announce the server version and check it in the client [[#4834](https://github.com/opencloud-eu/web/pull/4834)]
- feat(admin-settings): show which spaces are end-to-end encrypted [[#4772](https://github.com/opencloud-eu/web/pull/4772)]
- feat(design-system): load the nodes of a tree with a function [[#4838](https://github.com/opencloud-eu/web/pull/4838)]
- feat: add an expandable folder tree to the sidebar nav [[#4662](https://github.com/opencloud-eu/web/pull/4662)]
- feat(preview): open camera raws that have a server preview [[#4837](https://github.com/opencloud-eu/web/pull/4837)]
- perf(design-system): render only the tree nodes a change concerns [[#4817](https://github.com/opencloud-eu/web/pull/4817)]
- feat(design-system): make OcSelect generic [[#4809](https://github.com/opencloud-eu/web/pull/4809)]
- feat(design-system): make OcTree generic [[#4804](https://github.com/opencloud-eu/web/pull/4804)]
- feat(yjs): let only one writer per room autosave [[#4773](https://github.com/opencloud-eu/web/pull/4773)]
- feat: improve OCM invitations and show the instance of external users [[#4736](https://github.com/opencloud-eu/web/pull/4736)]
- feat(design-system): render an OcTree from data [[#4800](https://github.com/opencloud-eu/web/pull/4800)]
- feat: show an error screen when the user context can't be initialized [[#4763](https://github.com/opencloud-eu/web/pull/4763)]
- feat(design-system): add OcTree [[#4764](https://github.com/opencloud-eu/web/pull/4764)]
- feat: tag length limit, colored tags and an overflow popover for tags [[#4692](https://github.com/opencloud-eu/web/pull/4692)]
- feat: show in the app store if an app requires additional setup [[#4793](https://github.com/opencloud-eu/web/pull/4793)]
- feat: close the right sidebar when switching apps [[#4792](https://github.com/opencloud-eu/web/pull/4792)]
- feat: show the App Store to every signed-in user [[#4791](https://github.com/opencloud-eu/web/pull/4791)]
- feat: report own resource changes and finished transfers on the event bus [[#4779](https://github.com/opencloud-eu/web/pull/4779)]
- feat: make the top bar logo link configurable via theme [[#4787](https://github.com/opencloud-eu/web/pull/4787)]
- feat: set browser theme-color from the active theme [[#4785](https://github.com/opencloud-eu/web/pull/4785)]
- feat: show error on login page when login fails [[#4783](https://github.com/opencloud-eu/web/pull/4783)]
- feat: show the login state of users as a status badge [[#4776](https://github.com/opencloud-eu/web/pull/4776)]
- feat: let the sidebar get wider by dragging its edge [[#4743](https://github.com/opencloud-eu/web/pull/4743)]
- feat: add undo to the move action and name the target folder in copy and move toasts [[#4739](https://github.com/opencloud-eu/web/pull/4739)]
- feat: show spinner on public link password submit [[#4757](https://github.com/opencloud-eu/web/pull/4757)]

### ✅ Tests

- test(e2e): add tests for the sidebar folder tree [[#4864](https://github.com/opencloud-eu/web/pull/4864)]

### 📚 Documentation

- docs(design-system): render the API tables with the page [[#4830](https://github.com/opencloud-eu/web/pull/4830)]

### 📦️ Dependencies

- chore(deps): update traefik docker tag to v3.8.3 [[#4879](https://github.com/opencloud-eu/web/pull/4879)]
- fix(deps): update dependency vue-router to v5.7.5 [[#4876](https://github.com/opencloud-eu/web/pull/4876)]
- fix(deps): update dependency vue-router to v5.7.4 [[#4875](https://github.com/opencloud-eu/web/pull/4875)]
- chore(deps): update dependency vue-component-type-helpers to v3.4.3 [[#4874](https://github.com/opencloud-eu/web/pull/4874)]
- chore(deps): update dependency vue-tsc to v3.4.3 [[#4867](https://github.com/opencloud-eu/web/pull/4867)]
- fix(deps): update dependency vue-router to v5.7.3 [[#4872](https://github.com/opencloud-eu/web/pull/4872)]
- chore(deps): update dependency filesize to v11.0.37 [[#4871](https://github.com/opencloud-eu/web/pull/4871)]
- chore(deps): update node.js to v26.15.1 [[#4868](https://github.com/opencloud-eu/web/pull/4868)]
- fix(deps): update dependency vue-router to v5.7.2 [[#4862](https://github.com/opencloud-eu/web/pull/4862)]
- chore(deps): update dependency @pinia/testing to v2.0.3 [[#4860](https://github.com/opencloud-eu/web/pull/4860)]
- fix(deps): update dependency pinia to v4.1.1 [[#4861](https://github.com/opencloud-eu/web/pull/4861)]
- chore(deps): update devdependencies (non-major) [[#4840](https://github.com/opencloud-eu/web/pull/4840)]
- chore(deps): update hocuspocus monorepo to v4.11.0 [[#4859](https://github.com/opencloud-eu/web/pull/4859)]
- fix(deps): update uppy monorepo [[#4852](https://github.com/opencloud-eu/web/pull/4852)]
- chore(deps): update dependency highlight.js to v11.13.0 [[#4851](https://github.com/opencloud-eu/web/pull/4851)]
- chore(deps): update hocuspocus monorepo to v4.10.0 [[#4742](https://github.com/opencloud-eu/web/pull/4742)]
- chore(deps): update pnpm to v12.29.0 [[#4699](https://github.com/opencloud-eu/web/pull/4699)]
- chore(deps): update dependency typescript-eslint to v8.76.0 [[#4841](https://github.com/opencloud-eu/web/pull/4841)]
- fix(deps): update dependency vue-router to v5.7.1 [[#4813](https://github.com/opencloud-eu/web/pull/4813)]
- chore(deps): update devdependencies (non-major) [[#4720](https://github.com/opencloud-eu/web/pull/4720)]
- chore(deps): update dependency vue-router to v5.7.1 [[#4812](https://github.com/opencloud-eu/web/pull/4812)]
- chore(deps): update traefik docker tag to v3.8.2 [[#4821](https://github.com/opencloud-eu/web/pull/4821)]
- chore(deps): update shumc/imagor docker tag to v1.10.8 [[#4826](https://github.com/opencloud-eu/web/pull/4826)]
- chore(deps): update axllent/mailpit docker tag to v1.35.1 [[#4827](https://github.com/opencloud-eu/web/pull/4827)]
- chore(deps): update apache/tika docker tag to v4.4.0 [[#4811](https://github.com/opencloud-eu/web/pull/4811)]
- fix(deps): update dependency qs to v6.17.2 [[#4807](https://github.com/opencloud-eu/web/pull/4807)]
- chore(deps): update node.js to v26.15.0 [[#4797](https://github.com/opencloud-eu/web/pull/4797)]
- chore(deps): update dependency filesize to v11.0.36 [[#4795](https://github.com/opencloud-eu/web/pull/4795)]
- chore(deps): update node.js to v26.15.0 [[#4786](https://github.com/opencloud-eu/web/pull/4786)]
- chore(deps): update traefik docker tag to v3.8.1 [[#4754](https://github.com/opencloud-eu/web/pull/4754)]
- chore(deps): update dependency eslint-config-prettier to v10.2.0 [[#4774](https://github.com/opencloud-eu/web/pull/4774)]
- chore(deps): update dependency typescript-eslint to v8.75.0 [[#4749](https://github.com/opencloud-eu/web/pull/4749)]
- [full-ci] chore: bump opencloud for tests to v9.3.0 [[#4761](https://github.com/opencloud-eu/web/pull/4761)]

## [9.0.0](https://github.com/opencloud-eu/web/releases/tag/v9.0.0) - 2026-12-08

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @butonic, @dschmidt, @eriktews, @flash7777, @kulmann, @tammi-23, @timseiband, @treee111, @v-scharf, @xhzeem

### 💥 Breaking changes

- refactor(web-client)!: remove the webdav search [[#4693](https://github.com/opencloud-eu/web/pull/4693)]
- refactor!: define sort fields per list instead of guessing them [[#4621](https://github.com/opencloud-eu/web/pull/4621)]
- refactor!: move SpaceImageModal to the files app as ImageCropperModal [[#4622](https://github.com/opencloud-eu/web/pull/4622)]
- feat: invite OX address book contacts as guests [[#4581](https://github.com/opencloud-eu/web/pull/4581)]
- fix: keep sorting in local storage only [[#4586](https://github.com/opencloud-eu/web/pull/4586)]
- fix: keep view options in local storage only [[#4571](https://github.com/opencloud-eu/web/pull/4571)]

### 🔒 Security

- fix: load EPUB resources that browsers render as documents as data URLs [[#4745](https://github.com/opencloud-eu/web/pull/4745)]
- fix: set the folder hint for screen readers as plain text [[#4589](https://github.com/opencloud-eu/web/pull/4589)]
- fix: sanitize inlined SVGs [[#4559](https://github.com/opencloud-eu/web/pull/4559)]
- chore: check translations for markup after compiling [[#4561](https://github.com/opencloud-eu/web/pull/4561)]

### ✅ Tests

- test: wait for async clipboard writes in e2e link steps [[#4755](https://github.com/opencloud-eu/web/pull/4755)]
- test: add e2e tests for sorting the files list [[#4619](https://github.com/opencloud-eu/web/pull/4619)]
- test: add e2e test for the favorites filters [[#4592](https://github.com/opencloud-eu/web/pull/4592)]
- test(e2e): add favorites tests for spaces and shares [[#4563](https://github.com/opencloud-eu/web/pull/4563)]

### 📈 Enhancement

- feat: sort "Shared with me" by "Shared by" [[#4752](https://github.com/opencloud-eu/web/pull/4752)]
- feat: allow camera access in external app iframe [[#4732](https://github.com/opencloud-eu/web/pull/4732)]
- feat: hide disabled personal space from the space list [[#4723](https://github.com/opencloud-eu/web/pull/4723)]
- perf: throttle upload info and read dropped folders concurrently [[#4626](https://github.com/opencloud-eu/web/pull/4626)]
- feat: reload resources on item-metadata-changed SSE events [[#3973](https://github.com/opencloud-eu/web/pull/3973)]
- feat: delete links from the "Shared via link" view [[#4664](https://github.com/opencloud-eu/web/pull/4664)]
- feat: add quick-create buttons above the file list [[#4655](https://github.com/opencloud-eu/web/pull/4655)]
- feat: show details for public links [[#4654](https://github.com/opencloud-eu/web/pull/4654)]
- feat: show the editor sync state as a presence pill [[#4653](https://github.com/opencloud-eu/web/pull/4653)]
- feat: drag files and folders into the trash [[#4643](https://github.com/opencloud-eu/web/pull/4643)]
- feat: show a save indicator instead of a toast when saving [[#4644](https://github.com/opencloud-eu/web/pull/4644)]
- feat: add inline code to the ocnote toolbar [[#4649](https://github.com/opencloud-eu/web/pull/4649)]
- feat(pdf-viewer): view, annotate and edit PDFs based on PDF.js [[#4614](https://github.com/opencloud-eu/web/pull/4614)]
- perf: avoid quadratic work when uploading many files [[#4617](https://github.com/opencloud-eu/web/pull/4617)]
- feat: files infinite scroll [[#4429](https://github.com/opencloud-eu/web/pull/4429)]
- feat: show critical updates more prominently [[#4623](https://github.com/opencloud-eu/web/pull/4623)]
- feat: let apps flush their content before saving [[#4219](https://github.com/opencloud-eu/web/pull/4219)]
- feat: make the support card collapsible instead of dismissable [[#4590](https://github.com/opencloud-eu/web/pull/4590)]
- feat: allow dismissing the support card in the sidebar [[#4560](https://github.com/opencloud-eu/web/pull/4560)]
- feat: read critical versions from a semver range in the version check [[#4551](https://github.com/opencloud-eu/web/pull/4551)]
- feat: add duplicate action for files and folders [[#4534](https://github.com/opencloud-eu/web/pull/4534)]
- feat(sharing): hide the invite form when user sharing is disabled [[#4548](https://github.com/opencloud-eu/web/pull/4548)]
- feat: add favorites for project spaces and share roots [[#4547](https://github.com/opencloud-eu/web/pull/4547)]
- feat: add easy and sign language menu to the top bar [[#4537](https://github.com/opencloud-eu/web/pull/4537)]
- feat: add right-to-left layout support [[#3540](https://github.com/opencloud-eu/web/pull/3540)]
- feat(files): add space header extension point [[#2725](https://github.com/opencloud-eu/web/pull/2725)]

### 🐛 Bug Fixes

- fix: hide "Shared via link" when public link sharing is disabled [[#4750](https://github.com/opencloud-eu/web/pull/4750)]
- fix: ask for credentials again when an app fails to load a file with 401 [[#4735](https://github.com/opencloud-eu/web/pull/4735)]
- fix: disable page overscroll while an external app is open [[#4733](https://github.com/opencloud-eu/web/pull/4733)]
- fix: reject names containing the right-to-left override character [[#4725](https://github.com/opencloud-eu/web/pull/4725)]
- fix(web-runtime): check child routes when apps announce their routes [[#4718](https://github.com/opencloud-eu/web/pull/4718)]
- fix(ocm): stop polling for connections when the view is left while loading [[#4719](https://github.com/opencloud-eu/web/pull/4719)]
- fix: show owner display name on public upload page [[#4724](https://github.com/opencloud-eu/web/pull/4724)]
- fix(preview): don't delete the file from the error page via shortcut [[#4690](https://github.com/opencloud-eu/web/pull/4690)]
- fix: keep the document title when a navigation is cancelled [[#4688](https://github.com/opencloud-eu/web/pull/4688)]
- fix: describe locked files as in use [[#4685](https://github.com/opencloud-eu/web/pull/4685)]
- fix: keep inline svgs from showing a stale src [[#4684](https://github.com/opencloud-eu/web/pull/4684)]
- fix: show an error instead of an empty trash when loading it fails [[#4696](https://github.com/opencloud-eu/web/pull/4696)]
- fix: do not crash uploads when the server does not support TUS [[#4697](https://github.com/opencloud-eu/web/pull/4697)]
- fix: don't add downloadURL to the default dav properties [[#4683](https://github.com/opencloud-eu/web/pull/4683)]
- fix: disable sidebar toggle on app pages without a sidebar [[#4666](https://github.com/opencloud-eu/web/pull/4666)]
- fix: prevent clipped descenders in the breadcrumb [[#4665](https://github.com/opencloud-eu/web/pull/4665)]
- fix: reload the space quota before refusing an upload [[#4637](https://github.com/opencloud-eu/web/pull/4637)]
- fix: allow replacing a folder via a drop on an ancestor [[#4667](https://github.com/opencloud-eu/web/pull/4667)]
- fix: offer sharer as mention in files shared with me [[#4645](https://github.com/opencloud-eu/web/pull/4645)]
- fix: follow the open folder when another session moves it [[#4638](https://github.com/opencloud-eu/web/pull/4638)]
- fix: keep the counter at the end of folder names with a dot [[#4639](https://github.com/opencloud-eu/web/pull/4639)]
- fix: open the details panel for permanent links to folders [[#4641](https://github.com/opencloud-eu/web/pull/4641)]
- fix: resolve stale share URLs relative to the share root [[#4640](https://github.com/opencloud-eu/web/pull/4640)]
- fix: show a loading spinner while app tokens are loading [[#4602](https://github.com/opencloud-eu/web/pull/4602)]
- fix: wrap long names on the encrypted folder setup page [[#4600](https://github.com/opencloud-eu/web/pull/4600)]
- fix: let Back leave Deleted files for users without project spaces [[#4599](https://github.com/opencloud-eu/web/pull/4599)]
- fix: clear the admin Users search on Escape [[#4601](https://github.com/opencloud-eu/web/pull/4601)]
- fix: keep long app versions from overlapping the release date [[#4603](https://github.com/opencloud-eu/web/pull/4603)]
- fix: keep the invite hint visible next to long names [[#4609](https://github.com/opencloud-eu/web/pull/4609)]
- fix: show searching instead of no results while the preview search is pending [[#4611](https://github.com/opencloud-eu/web/pull/4611)]
- fix: show the server message for failed folders in the upload info [[#4610](https://github.com/opencloud-eu/web/pull/4610)]
- fix: enable new button in editable shares within viewer spaces [[#4579](https://github.com/opencloud-eu/web/pull/4579)]
- fix: show the loading spinner on the public upload page [[#4572](https://github.com/opencloud-eu/web/pull/4572)]
- fix: don't define the mail attachment string twice [[#4566](https://github.com/opencloud-eu/web/pull/4566)]
- fix: skip disabled resources when selecting all via keyboard [[#4522](https://github.com/opencloud-eu/web/pull/4522)]
- fix: limit keyboard selection in the spaces overview to the current page [[#4530](https://github.com/opencloud-eu/web/pull/4530)]
- fix: replace history entries of redirect-only steps [[#4523](https://github.com/opencloud-eu/web/pull/4523)]
- fix: show an error message when loading the group memberships fails [[#4529](https://github.com/opencloud-eu/web/pull/4529)]
- fix: report a failed people search instead of showing no results [[#4532](https://github.com/opencloud-eu/web/pull/4532)]
- fix: keep public link password form after a temporary error [[#4533](https://github.com/opencloud-eu/web/pull/4533)]
- fix: ignore arrow keys in the search preview while it is loading or empty [[#4501](https://github.com/opencloud-eu/web/pull/4501)]
- fix: don't confirm modals on Enter while the confirm button is disabled [[#4507](https://github.com/opencloud-eu/web/pull/4507)]
- fix: keep share space id on resources loaded via sse [[#4499](https://github.com/opencloud-eu/web/pull/4499)]
- fix: show full chapter titles in the epub reader [[#4495](https://github.com/opencloud-eu/web/pull/4495)]
- fix: keep preview video inside the stage when its size changes [[#4500](https://github.com/opencloud-eu/web/pull/4500)]
- fix: show an error message when the spaces or trash overview fails to load [[#4521](https://github.com/opencloud-eu/web/pull/4521)]
- fix: shorten duplicate names to fit into 255 bytes [[#4520](https://github.com/opencloud-eu/web/pull/4520)]
- fix: wrap long group names in the user groups field [[#4494](https://github.com/opencloud-eu/web/pull/4494)]
- fix: wrap long text in the preview stage [[#4489](https://github.com/opencloud-eu/web/pull/4489)]
- fix: disable sidebar toggle on account sub pages [[#4490](https://github.com/opencloud-eu/web/pull/4490)]

### 📦️ Dependencies

- chore(deps): update dependency browserslist-useragent-regexp to v5 [[#4730](https://github.com/opencloud-eu/web/pull/4730)]
- chore(deps): update alpine/openssl docker tag to v3.5.10 [[#4729](https://github.com/opencloud-eu/web/pull/4729)]
- chore(deps): update apache/tika docker tag to v4.3.1 [[#4728](https://github.com/opencloud-eu/web/pull/4728)]
- chore(deps): update shumc/imagor docker tag to v1.10.7 [[#4731](https://github.com/opencloud-eu/web/pull/4731)]
- fix(deps): point the new vueuse lockfile entries at the current vue version [[#4722](https://github.com/opencloud-eu/web/pull/4722)]
- chore(deps): update devdependencies (non-major) [[#4716](https://github.com/opencloud-eu/web/pull/4716)]
- chore(deps): update devdependencies (non-major) [[#4681](https://github.com/opencloud-eu/web/pull/4681)]
- chore(deps): update dependency @vitejs/plugin-vue to v6.1.1 [[#4676](https://github.com/opencloud-eu/web/pull/4676)]
- fix(deps): update dependency vue-router to v5.6.1 [[#4687](https://github.com/opencloud-eu/web/pull/4687)]
- chore(deps): update dependency axios to v1.22.0 [[#4691](https://github.com/opencloud-eu/web/pull/4691)]
- chore(deps): update dependency dompurify to v3.5.1 [[#4686](https://github.com/opencloud-eu/web/pull/4686)]
- chore(deps): update dependency @casl/vue to v3.1.1 [[#4677](https://github.com/opencloud-eu/web/pull/4677)]
- fix(deps): update dependency @casl/ability to v7.1.4 [[#4678](https://github.com/opencloud-eu/web/pull/4678)]
- chore(deps): update devdependencies (non-major) to v1.65.2 [[#4679](https://github.com/opencloud-eu/web/pull/4679)]
- chore(deps): update axllent/mailpit docker tag to v1.34.1 [[#4673](https://github.com/opencloud-eu/web/pull/4673)]
- chore(deps): update node.js to v26.14.0 [[#4674](https://github.com/opencloud-eu/web/pull/4674)]
- chore(deps): update dependency @vitejs/plugin-vue to v6.1.0 [[#4675](https://github.com/opencloud-eu/web/pull/4675)]
- fix(deps): update dependency vue-router to v5.6.0 [[#4672](https://github.com/opencloud-eu/web/pull/4672)]
- chore(deps): update pnpm to v12.25.1 [[#4671](https://github.com/opencloud-eu/web/pull/4671)]
- chore(deps): update dependency eslint-plugin-vue to v10.13.0 [[#4669](https://github.com/opencloud-eu/web/pull/4669)]
- chore(deps): update node.js to v26.14.0 [[#4670](https://github.com/opencloud-eu/web/pull/4670)]
- chore(deps): update dependency eslint-config-prettier to v10.1.9 [[#4658](https://github.com/opencloud-eu/web/pull/4658)]
- chore(deps): update shumc/imagor docker tag to v1.10.6 [[#4660](https://github.com/opencloud-eu/web/pull/4660)]
- chore(deps): update devdependencies (non-major) [[#4659](https://github.com/opencloud-eu/web/pull/4659)]
- chore(deps): update dependency vite to v8.4.0 [[#4648](https://github.com/opencloud-eu/web/pull/4648)]
- fix(deps): update dependency vue-router to v5.5.3 [[#4647](https://github.com/opencloud-eu/web/pull/4647)]
- chore(deps): update devdependencies (non-major) [[#4632](https://github.com/opencloud-eu/web/pull/4632)]
- chore(deps): update dependency @types/node to v26.6.7 [[#4624](https://github.com/opencloud-eu/web/pull/4624)]
- chore(deps): update pnpm to v12.23.0 [[#4591](https://github.com/opencloud-eu/web/pull/4591)]
- chore(deps): update dependency @axe-core/playwright to v4.14.1 [[#4620](https://github.com/opencloud-eu/web/pull/4620)]
- chore(deps): update devdependencies (non-major) [[#4553](https://github.com/opencloud-eu/web/pull/4553)]
- chore(deps): update traefik docker tag to v3.8.0 [[#4612](https://github.com/opencloud-eu/web/pull/4612)]
- chore(deps): update dependency typescript-eslint to v8.74.0 [[#4608](https://github.com/opencloud-eu/web/pull/4608)]
- chore(deps): update dependency @vueuse/core to v15.1.0 [[#4593](https://github.com/opencloud-eu/web/pull/4593)]
- chore(deps): update collabora/code docker tag to v26.04.6.2.1 [[#4567](https://github.com/opencloud-eu/web/pull/4567)]
- chore(deps): update dependency filesize to v11.0.35 [[#4555](https://github.com/opencloud-eu/web/pull/4555)]
- chore(deps): update vue monorepo to v3.5.46 [[#4564](https://github.com/opencloud-eu/web/pull/4564)]
- chore(deps): update hocuspocus monorepo to v4.9.0 [[#4565](https://github.com/opencloud-eu/web/pull/4565)]
- chore(deps): update dependency focus-trap to v8.2.6 [[#4576](https://github.com/opencloud-eu/web/pull/4576)]
- chore(deps): update dependency dompurify to v3.5.0 [[#4577](https://github.com/opencloud-eu/web/pull/4577)]
- chore(deps): update shumc/imagor docker tag to v1.10.5 [[#4568](https://github.com/opencloud-eu/web/pull/4568)]
- chore(deps): update dependency @uppy/core to v6.3.2 [[#4554](https://github.com/opencloud-eu/web/pull/4554)]
- chore(deps): update axllent/mailpit docker tag to v1.34.0 [[#4541](https://github.com/opencloud-eu/web/pull/4541)]
- chore(deps): update dependency filesize to v11.0.34 [[#4528](https://github.com/opencloud-eu/web/pull/4528)]
- chore(deps): update collabora/code docker tag to v26.04.6.1.1 [[#4366](https://github.com/opencloud-eu/web/pull/4366)]
- chore(deps): update pnpm to v12 [[#3314](https://github.com/opencloud-eu/web/pull/3314)]

## [8.3.0](https://github.com/opencloud-eu/web/releases/tag/v8.3.0) - 2026-11-17

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @kulmann

### 📈 Enhancement

- feat: bring back ocnote to the new file menu [[#4511](https://github.com/opencloud-eu/web/pull/4511)]
- feat: prefill the space name when creating a space from a selection [[#4508](https://github.com/opencloud-eu/web/pull/4508)]
- feat: add empty state illustrations to activities and versions panels [[#4481](https://github.com/opencloud-eu/web/pull/4481)]

### 🐛 Bug Fixes

- fix: open shortcut targets with noopener [[#4488](https://github.com/opencloud-eu/web/pull/4488)]
- fix: keep focused filter chip below the sticky app bar [[#4480](https://github.com/opencloud-eu/web/pull/4480)]
- fix: show existing recipients in share invite search [[#4477](https://github.com/opencloud-eu/web/pull/4477)]

### 📦️ Dependencies

- chore(deps): update typescript-eslint monorepo to v8.73.0 [[#4492](https://github.com/opencloud-eu/web/pull/4492)]
- chore(deps): update dependency filesize to v11.0.33 [[#4491](https://github.com/opencloud-eu/web/pull/4491)]

## [8.2.3](https://github.com/opencloud-eu/web/releases/tag/v8.2.3) - 2026-11-17

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @kulmann, @v-scharf

### 🔒 Security

- [main] fix: port security fixes from web-internal [[#4502](https://github.com/opencloud-eu/web/pull/4502)]

### 🐛 Bug Fixes

- fix: disable create space from selection when exceeding default quota [[#4475](https://github.com/opencloud-eu/web/pull/4475)]
- fix: remove ocnote from 'New'-menu, re-add txt [[#4474](https://github.com/opencloud-eu/web/pull/4474)]
- fix: keep the final newline of markdown files on save [[#4220](https://github.com/opencloud-eu/web/pull/4220)]
- fix: cancel modals, forms, search inputs and apps with escape [[#4458](https://github.com/opencloud-eu/web/pull/4458)]
- fix: prevent nested vaults and copy/move into received vault shares [[#4460](https://github.com/opencloud-eu/web/pull/4460)]
- fix: keep shared with me items that are still shared through another share [[#4339](https://github.com/opencloud-eu/web/pull/4339)]
- fix: align the critical tag with the version check line [[#4457](https://github.com/opencloud-eu/web/pull/4457)]
- fix: keep upload inputs working after a failed upload [[#4260](https://github.com/opencloud-eu/web/pull/4260)]
- fix: confirm forms and modals with enter [[#4449](https://github.com/opencloud-eu/web/pull/4449)]
- fix: count only the current tab and matching items in share view footers [[#4447](https://github.com/opencloud-eu/web/pull/4447)]
- fix: reload the folder after a silent token renewal [[#4419](https://github.com/opencloud-eu/web/pull/4419)]
- fix: use space id for vault indicator unlock state [[#4448](https://github.com/opencloud-eu/web/pull/4448)]
- fix: don't reopen the notifications stream without a token on logout [[#4420](https://github.com/opencloud-eu/web/pull/4420)]
- fix: update the open shares panel when another session changes shares [[#4371](https://github.com/opencloud-eu/web/pull/4371)]
- fix: add logout for guests [[#4416](https://github.com/opencloud-eu/web/pull/4416)]
- fix: match filter terms literally instead of as fuse operators [[#4437](https://github.com/opencloud-eu/web/pull/4437)]
- fix: sort tag lists for display [[#4430](https://github.com/opencloud-eu/web/pull/4430)]

### 📦️ Dependencies

- chore(deps): update devdependencies (non-major) [[#4462](https://github.com/opencloud-eu/web/pull/4462)]
- chore(deps): update node.js to v26 [[#4046](https://github.com/opencloud-eu/web/pull/4046)]
- chore(deps): update dependency focus-trap to v8.2.5 [[#4473](https://github.com/opencloud-eu/web/pull/4473)]
- chore(deps): update dependency dompurify to v3.4.18 [[#4472](https://github.com/opencloud-eu/web/pull/4472)]
- fix(deps): update dependency vue-router to v5.5.1 [[#4468](https://github.com/opencloud-eu/web/pull/4468)]
- chore(deps): update dependency fast-xml-parser to v5.12.1 [[#4463](https://github.com/opencloud-eu/web/pull/4463)]
- fix(deps): update dependency @casl/ability to v7.1.3 [[#4466](https://github.com/opencloud-eu/web/pull/4466)]
- chore(deps): update dependency filesize to v11.0.32 [[#4465](https://github.com/opencloud-eu/web/pull/4465)]
- chore(deps): update shumc/imagor docker tag to v1.10.4 [[#4464](https://github.com/opencloud-eu/web/pull/4464)]
- chore(deps): update pnpm to v11.28.12 [[#4469](https://github.com/opencloud-eu/web/pull/4469)]
- chore(deps): update traefik docker tag to v3.7.19 [[#4470](https://github.com/opencloud-eu/web/pull/4470)]
- chore(deps): update devdependencies (non-major) [[#4442](https://github.com/opencloud-eu/web/pull/4442)]
- chore(deps): update dependency filesize to v11.0.31 [[#4456](https://github.com/opencloud-eu/web/pull/4456)]
- chore(deps): update traefik docker tag to v3.7.18 [[#4444](https://github.com/opencloud-eu/web/pull/4444)]
- chore(deps): update node.js to v24.22.3 [[#4443](https://github.com/opencloud-eu/web/pull/4443)]
- [full-ci] chore: bump opencloud for tests to v9.1.0 [[#4438](https://github.com/opencloud-eu/web/pull/4438)]

## [8.2.2](https://github.com/opencloud-eu/web/releases/tag/v8.2.2) - 2026-11-11

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @andrewyager, @butonic, @kulmann, @saw-jan, @tammi-23, @v-scharf

### 🔒 Security

- [main] fix: port security fixes from web-internal [[#4433](https://github.com/opencloud-eu/web/pull/4433)]
- fix: render svg previews as images instead of inlining them [[#4298](https://github.com/opencloud-eu/web/pull/4298)]
- fix: only accept delegated tokens from the embedding host [[#4297](https://github.com/opencloud-eu/web/pull/4297)]
- fix: verify the sender of postMessage events in picker modals and external apps [[#4289](https://github.com/opencloud-eu/web/pull/4289)]

### 🐛 Bug Fixes

- fix: show topbar logo on account page for public links and guests [[#4417](https://github.com/opencloud-eu/web/pull/4417)]
- fix: remove the slash when the editor block menu is dismissed [[#4334](https://github.com/opencloud-eu/web/pull/4334)]
- fix: only cancel the embedded picker on Escape without a selection [[#4399](https://github.com/opencloud-eu/web/pull/4399)]
- fix: count down the rate limit wait on the guest link renew page [[#4387](https://github.com/opencloud-eu/web/pull/4387)]
- fix: support card wrap buttons when they exceed the card [[#4415](https://github.com/opencloud-eu/web/pull/4415)]
- fix: pick the target folder when saving or exporting from Collabora [[#4374](https://github.com/opencloud-eu/web/pull/4374)]
- fix: don't render a revoked space image url after the image changed [[#4404](https://github.com/opencloud-eu/web/pull/4404)]
- fix: pick up external file updates in a guest's open editor [[#4385](https://github.com/opencloud-eu/web/pull/4385)]
- fix: keep positioned content inside the sidebar panel body [[#4401](https://github.com/opencloud-eu/web/pull/4401)]
- fix: only show the office settings to users who can manage fonts [[#4398](https://github.com/opencloud-eu/web/pull/4398)]
- fix: escape link and image targets and titles when saving markdown [[#4316](https://github.com/opencloud-eu/web/pull/4316)]
- fix: use object-cover for space overview images [[#4413](https://github.com/opencloud-eu/web/pull/4413)]
- fix: don't select a row when its link starts a navigation [[#4408](https://github.com/opencloud-eu/web/pull/4408)]
- fix: wrap long values in share access details [[#4382](https://github.com/opencloud-eu/web/pull/4382)]
- fix: set remoteItemId on shortcuts and files created in a share [[#4384](https://github.com/opencloud-eu/web/pull/4384)]
- fix: don't query an empty toggle selector when opening a mobile drop [[#4400](https://github.com/opencloud-eu/web/pull/4400)]
- fix: fit rotated preview images into the stage [[#4405](https://github.com/opencloud-eu/web/pull/4405)]
- fix: normalize guest addresses like the server stores them [[#4403](https://github.com/opencloud-eu/web/pull/4403)]
- fix: grammar [[#4409](https://github.com/opencloud-eu/web/pull/4409)]
- fix: keep unlocked vaults in sync when moving their parent folder [[#4383](https://github.com/opencloud-eu/web/pull/4383)]
- fix: show an error when the search fails and search again on resubmit [[#4365](https://github.com/opencloud-eu/web/pull/4365)]
- fix: don't treat text after a dot as file extension when it contains spaces [[#4369](https://github.com/opencloud-eu/web/pull/4369)]
- fix: don't select the whole text field value on click [[#4362](https://github.com/opencloud-eu/web/pull/4362)]
- fix: don't offer creating or copying into a view-only space root [[#4360](https://github.com/opencloud-eu/web/pull/4360)]
- feat: make the support card stand out in the sidebar [[#4346](https://github.com/opencloud-eu/web/pull/4346)]
- fix: wrap long resource names when truncation is disabled [[#4381](https://github.com/opencloud-eu/web/pull/4381)]
- fix: show an error message when loading a folder or list fails [[#4356](https://github.com/opencloud-eu/web/pull/4356)]
- fix: handle name clashes inside a move or copy batch and cancel on closing the conflict dialog [[#4355](https://github.com/opencloud-eu/web/pull/4355)]
- fix: keep deleted files up to date and don't restore items restored elsewhere [[#4283](https://github.com/opencloud-eu/web/pull/4283)]
- fix: show hidden shares when a link points to a hidden share [[#4349](https://github.com/opencloud-eu/web/pull/4349)]
- fix: remove just added tags in the shares views [[#4347](https://github.com/opencloud-eu/web/pull/4347)]
- fix: title the not found page for inaccessible project spaces [[#4337](https://github.com/opencloud-eu/web/pull/4337)]
- fix: hide sponsor link and version in the sidebar in embed mode [[#4370](https://github.com/opencloud-eu/web/pull/4370)]
- fix: don't return to redirect-only routes when cancelling a vault unlock [[#4294](https://github.com/opencloud-eu/web/pull/4294)]
- fix: use the shared sorting and pagination in the spaces and trash overviews [[#4270](https://github.com/opencloud-eu/web/pull/4270)]
- fix: resolve links into another user's personal space via the file id [[#4315](https://github.com/opencloud-eu/web/pull/4315)]
- fix: don't throw when the list refresh after a failed upload fails [[#4336](https://github.com/opencloud-eu/web/pull/4336)]
- fix: enforce the password policy when setting a vault password on the unlock page [[#4335](https://github.com/opencloud-eu/web/pull/4335)]
- fix: skip the access revoked message when access to a share remains [[#4313](https://github.com/opencloud-eu/web/pull/4313)]
- fix: fall back to shared with me when a share's mount point is gone [[#4345](https://github.com/opencloud-eu/web/pull/4345)]
- fix: keep an open app in place when the folder of its file gets renamed [[#4292](https://github.com/opencloud-eu/web/pull/4292)]
- fix: don't load shares of disabled project spaces [[#4338](https://github.com/opencloud-eu/web/pull/4338)]
- fix: list a partially duplicated space and tell the user it's incomplete [[#4290](https://github.com/opencloud-eu/web/pull/4290)]
- fix: scroll to the current search match when the search term changes [[#4314](https://github.com/opencloud-eu/web/pull/4314)]
- fix: keep a space when access remains after a member removal [[#4312](https://github.com/opencloud-eu/web/pull/4312)]
- fix: keep image embeds in markdown when saving [[#4340](https://github.com/opencloud-eu/web/pull/4340)]
- fix: copy only the selected content in the markdown editor [[#4271](https://github.com/opencloud-eu/web/pull/4271)]
- fix: keep moved items in favorites and search results [[#4282](https://github.com/opencloud-eu/web/pull/4282)]
- fix: keep upload batch out of uppy until it is prepared [[#4327](https://github.com/opencloud-eu/web/pull/4327)]
- fix: show the load error for video and audio files that can't be played [[#4251](https://github.com/opencloud-eu/web/pull/4251)]
- fix: ignore update-token messages without an access token in delegated embed mode [[#4215](https://github.com/opencloud-eu/web/pull/4215)]
- fix: report a created space when only some files could not be copied [[#4252](https://github.com/opencloud-eu/web/pull/4252)]
- fix: keep the list filters when stepping through files in the preview [[#4246](https://github.com/opencloud-eu/web/pull/4246)]
- fix: show the server's upload error on servers without TUS [[#4243](https://github.com/opencloud-eu/web/pull/4243)]
- fix: restore notification preference checkboxes when saving fails [[#4244](https://github.com/opencloud-eu/web/pull/4244)]
- fix: open public links with a path after the token [[#4240](https://github.com/opencloud-eu/web/pull/4240)]
- fix: show not found in apps for an unknown space or a route without a file [[#4259](https://github.com/opencloud-eu/web/pull/4259)]
- fix: improve focus management of the select after picking an option [[#4262](https://github.com/opencloud-eu/web/pull/4262)]
- fix: keep the text editor search and replace panel as a drop on mobile [[#4309](https://github.com/opencloud-eu/web/pull/4309)]
- fix: skip the rename request when the name is unchanged [[#4237](https://github.com/opencloud-eu/web/pull/4237)]
- fix: keep the open file unchanged when its store entry is renamed [[#4303](https://github.com/opencloud-eu/web/pull/4303)]
- fix: reload a filtered users list instead of adding a newly created user [[#4239](https://github.com/opencloud-eu/web/pull/4239)]
- fix: follow a rename of the file open in an app [[#4300](https://github.com/opencloud-eu/web/pull/4300)]
- fix: show errors when setting a space icon, image or description fails [[#4211](https://github.com/opencloud-eu/web/pull/4211)]
- fix: reload the user after a partially failed save in the edit user panel [[#4212](https://github.com/opencloud-eu/web/pull/4212)]
- fix: ignore items-per-page values below 1 [[#4213](https://github.com/opencloud-eu/web/pull/4213)]
- fix: keep failed recipients selected in the invite form [[#4206](https://github.com/opencloud-eu/web/pull/4206)]
- fix: don't preselect a quota for several items with different quotas [[#4205](https://github.com/opencloud-eu/web/pull/4205)]
- fix: report delete, paste and restore failures on network errors [[#4192](https://github.com/opencloud-eu/web/pull/4192)]
- fix: show the full value of truncated user content on hover [[#4124](https://github.com/opencloud-eu/web/pull/4124)]
- fix: revert the tags selection when a tag change fails [[#4167](https://github.com/opencloud-eu/web/pull/4167)]
- fix: remove removed resources from the selection [[#4168](https://github.com/opencloud-eu/web/pull/4168)]
- fix: wait for a running save before asking about unsaved changes on close [[#4277](https://github.com/opencloud-eu/web/pull/4277)]
- fix: keep folders with # in their name in the preview and drive redirect URLs [[#4174](https://github.com/opencloud-eu/web/pull/4174)]
- fix: trim embed-file-types values from the URL query [[#4169](https://github.com/opencloud-eu/web/pull/4169)]
- fix: refresh file list when all files of an uploaded folder fail [[#4207](https://github.com/opencloud-eu/web/pull/4207)]
- fix: ignore deferred panzoom transforms after the preview image is gone [[#4216](https://github.com/opencloud-eu/web/pull/4216)]
- fix: keep favorite state and tags on the received share root [[#4208](https://github.com/opencloud-eu/web/pull/4208)]
- fix: show an error for EPUB files that can't be opened [[#4209](https://github.com/opencloud-eu/web/pull/4209)]
- fix: show message for spaces skipped when duplicating [[#4210](https://github.com/opencloud-eu/web/pull/4210)]
- fix: stream vault content encryption block by block [[#4125](https://github.com/opencloud-eu/web/pull/4125)]
- fix: stop the shares panel loader when loading the shares fails [[#4203](https://github.com/opencloud-eu/web/pull/4203)]
- fix: let app tokens expire on the picked day [[#4202](https://github.com/opencloud-eu/web/pull/4202)]
- fix: show the current space size in the space details after uploads and deletions [[#4204](https://github.com/opencloud-eu/web/pull/4204)]
- fix: redirect /files/search to the search results page [[#4214](https://github.com/opencloud-eu/web/pull/4214)]
- fix: rename dot-files correctly when file extensions are hidden [[#4157](https://github.com/opencloud-eu/web/pull/4157)]
- fix: keep parent folder links and name tooltips usable for non-clickable resources [[#4242](https://github.com/opencloud-eu/web/pull/4242)]
- fix: refetch notifications when opening the bell or returning to the tab [[#4166](https://github.com/opencloud-eu/web/pull/4166)]
- fix: stay in folders with a # in their name when the scrollTo param is reset [[#4165](https://github.com/opencloud-eu/web/pull/4165)]
- fix: keep the guest session when unlocking a vault [[#4264](https://github.com/opencloud-eu/web/pull/4264)]
- fix: show an error when creating share links fails in embed mode [[#4170](https://github.com/opencloud-eu/web/pull/4170)]
- fix: save expiration date of shares with custom permissions [[#4172](https://github.com/opencloud-eu/web/pull/4172)]
- fix: use the full name as title for dot-files [[#4173](https://github.com/opencloud-eu/web/pull/4173)]
- fix: keep upload batch out of uppy while the conflict dialog is open [[#4140](https://github.com/opencloud-eu/web/pull/4140)]
- fix: don't return to a permanent link when cancelling a vault unlock [[#4155](https://github.com/opencloud-eu/web/pull/4155)]
- fix: prevent duplicate GDPR export requests on double click [[#4156](https://github.com/opencloud-eu/web/pull/4156)]
- fix: align shift-click range selection in admin lists and files table [[#4236](https://github.com/opencloud-eu/web/pull/4236)]
- fix: replace the selection when dragging an unselected file [[#4153](https://github.com/opencloud-eu/web/pull/4153)]
- fix: match embed file types case-insensitively [[#4154](https://github.com/opencloud-eu/web/pull/4154)]
- fix: stream archive downloads on password protected public links [[#4115](https://github.com/opencloud-eu/web/pull/4115)]
- fix: keep the guest session when a guest opens a route that needs a user [[#4086](https://github.com/opencloud-eu/web/pull/4086)]
- fix: list sharers with the same display name separately in the Shared By filter [[#4152](https://github.com/opencloud-eu/web/pull/4152)]
- fix: show the locked message when uploading onto a locked resource [[#4109](https://github.com/opencloud-eu/web/pull/4109)]
- fix: show restored files again after undoing a delete on the search results page [[#4175](https://github.com/opencloud-eu/web/pull/4175)]
- fix: keep the requested route when delegating authentication in embed mode [[#4191](https://github.com/opencloud-eu/web/pull/4191)]
- fix: leave the oidc callback page when the sign-in fails [[#4218](https://github.com/opencloud-eu/web/pull/4218)]
- fix: keep network errors when loading webdav files fails [[#4171](https://github.com/opencloud-eu/web/pull/4171)]
- fix: ignore cancelled loading when leaving admin users, groups and spaces [[#4138](https://github.com/opencloud-eu/web/pull/4138)]
- fix: escape double quotes in search queries [[#4094](https://github.com/opencloud-eu/web/pull/4094)]
- fix: show error message when refreshing the file after a version restore fails [[#4137](https://github.com/opencloud-eu/web/pull/4137)]
- fix: finish adding space members when the space refresh fails [[#4126](https://github.com/opencloud-eu/web/pull/4126)]
- fix: don't carry the query of other views into the search [[#4128](https://github.com/opencloud-eu/web/pull/4128)]
- fix: reload the folder README when README.md changes [[#4114](https://github.com/opencloud-eu/web/pull/4114)]
- fix: respect reduced motion for the EPUB reader progress shimmer [[#4136](https://github.com/opencloud-eu/web/pull/4136)]
- fix: reload after continuing with an unsupported browser [[#4110](https://github.com/opencloud-eu/web/pull/4110)]
- fix: find scrollTo targets on all pages of the file lists [[#4118](https://github.com/opencloud-eu/web/pull/4118)]
- fix: show error message when loading admin groups or spaces fails [[#4127](https://github.com/opencloud-eu/web/pull/4127)]
- fix: show "No favorites found" when a favorites filter matches nothing [[#4129](https://github.com/opencloud-eu/web/pull/4129)]
- fix: ignore cancelled resource loading when opening an app via fileId [[#4130](https://github.com/opencloud-eu/web/pull/4130)]
- fix: correct forbidden characters in space name error [[#4108](https://github.com/opencloud-eu/web/pull/4108)]
- fix: apply sse file events after running folder load [[#4083](https://github.com/opencloud-eu/web/pull/4083)]
- fix: wait for a running save instead of hanging in AppWrapper [[#4131](https://github.com/opencloud-eu/web/pull/4131)]
- fix: keep long values in the admin users and spaces tables in bounds [[#4116](https://github.com/opencloud-eu/web/pull/4116)]
- fix: prevent double profile picture upload on repeated set [[#4107](https://github.com/opencloud-eu/web/pull/4107)]
- fix: reset avatar file input after a rejected file [[#4106](https://github.com/opencloud-eu/web/pull/4106)]
- fix: trim group names when creating and renaming groups [[#4105](https://github.com/opencloud-eu/web/pull/4105)]
- fix: show error message when restoring a file version fails [[#4102](https://github.com/opencloud-eu/web/pull/4102)]
- fix: hide extension preferences with only one option [[#4112](https://github.com/opencloud-eu/web/pull/4112)]
- fix: focus the first input when opening text entry modals [[#4089](https://github.com/opencloud-eu/web/pull/4089)]
- Rework the EPUB reader [[#3924](https://github.com/opencloud-eu/web/pull/3924)]
- fix: hide guest invites when guest links are disabled [[#4071](https://github.com/opencloud-eu/web/pull/4071)]
- fix: pause toasts, fix pagination semantics and name upload states [[#4069](https://github.com/opencloud-eu/web/pull/4069)]
- fix: show all invite search results returned by the server [[#4081](https://github.com/opencloud-eu/web/pull/4081)]
- fix: restore parent folders before their children from the trash [[#4076](https://github.com/opencloud-eu/web/pull/4076)]
- fix: play flac files in chromium browsers [[#4080](https://github.com/opencloud-eu/web/pull/4080)]
- fix: raise contrast, target sizes and visibility of small UI parts [[#4074](https://github.com/opencloud-eu/web/pull/4074)]
- fix: copy action for the current folder [[#4073](https://github.com/opencloud-eu/web/pull/4073)]
- fix: versions for guest users [[#4067](https://github.com/opencloud-eu/web/pull/4067)]
- fix: prevent clipped descenders in resource names [[#4072](https://github.com/opencloud-eu/web/pull/4072)]
- fix: restore the cleartext name when undoing a deletion in a vault [[#4024](https://github.com/opencloud-eu/web/pull/4024)]
- fix(text-editor): allow inline code inside other marks in markdown [[#4066](https://github.com/opencloud-eu/web/pull/4066)]
- fix: keep upload info closable when folder creation fails [[#4030](https://github.com/opencloud-eu/web/pull/4030)]
- fix: resolve permanent links into unsynced shares [[#4042](https://github.com/opencloud-eu/web/pull/4042)]
- fix: only escape markdown text where it would be read as syntax [[#4038](https://github.com/opencloud-eu/web/pull/4038)]
- fix: more small a11y fixes from the audit [[#4043](https://github.com/opencloud-eu/web/pull/4043)]
- fix: truncate long sidebar nav item labels [[#4056](https://github.com/opencloud-eu/web/pull/4056)]
- fix: validate name length in vaults [[#4054](https://github.com/opencloud-eu/web/pull/4054)]
- fix(preview): keep the active file when the folder changes [[#4051](https://github.com/opencloud-eu/web/pull/4051)]
- fix: keep raw html and decode named entities in markdown files [[#4025](https://github.com/opencloud-eu/web/pull/4025)]
- fix: small a11y fixes from the third audit round [[#4023](https://github.com/opencloud-eu/web/pull/4023)]

### ✅ Tests

- test(e2e): fix yjs test scenario behavior [[#4222](https://github.com/opencloud-eu/web/pull/4222)]

### 📦️ Dependencies

- fix(deps): update dependency vue-router to v5.5.0 [[#4424](https://github.com/opencloud-eu/web/pull/4424)]
- chore(deps): update devdependencies (non-major) [[#4406](https://github.com/opencloud-eu/web/pull/4406)]
- fix(deps): update dependency @casl/ability to v7.1.2 [[#4423](https://github.com/opencloud-eu/web/pull/4423)]
- fix(deps): update dependency vue-inline-svg to v5 [[#4326](https://github.com/opencloud-eu/web/pull/4326)]
- chore(deps): update dependency eslint-plugin-vue to v10.12.1 [[#4414](https://github.com/opencloud-eu/web/pull/4414)]
- fix(deps): update dependency vitest-mock-extended to v6 [[#4402](https://github.com/opencloud-eu/web/pull/4402)]
- chore(deps): update typescript-eslint monorepo to v8.72.2 [[#4411](https://github.com/opencloud-eu/web/pull/4411)]
- chore(deps): update dependency axios to v1.21.1 [[#4410](https://github.com/opencloud-eu/web/pull/4410)]
- chore(deps): update dependency fast-xml-parser to v5.12.0 [[#4253](https://github.com/opencloud-eu/web/pull/4253)]
- chore(deps): update uppy monorepo [[#4254](https://github.com/opencloud-eu/web/pull/4254)]
- chore(deps): update dependency license-checker-rseidelsohn to v5 [[#3386](https://github.com/opencloud-eu/web/pull/3386)]
- chore(deps): update devdependencies (non-major) [[#4351](https://github.com/opencloud-eu/web/pull/4351)]
- chore(deps): update shumc/imagor docker tag to v1.10.1 [[#4350](https://github.com/opencloud-eu/web/pull/4350)]
- chore(deps): update axllent/mailpit docker tag to v1.33.1 [[#4372](https://github.com/opencloud-eu/web/pull/4372)]
- chore(deps): update pnpm to v11.28.11 [[#4310](https://github.com/opencloud-eu/web/pull/4310)]
- chore(deps): update devdependencies (non-major) [[#4324](https://github.com/opencloud-eu/web/pull/4324)]
- chore(deps): update dependency filesize to v11.0.30 [[#4275](https://github.com/opencloud-eu/web/pull/4275)]
- fix(deps): update dependency @casl/ability to v7.1.1 [[#4092](https://github.com/opencloud-eu/web/pull/4092)]
- chore(deps): update pnpm to v11.28.10 [[#4090](https://github.com/opencloud-eu/web/pull/4090)]
- chore(deps): update devdependencies (non-major) to v4.3.4 [[#4225](https://github.com/opencloud-eu/web/pull/4225)]
- chore(deps): update devdependencies (non-major) [[#4079](https://github.com/opencloud-eu/web/pull/4079)]
- chore(deps): update traefik docker tag to v3.7.17 [[#4091](https://github.com/opencloud-eu/web/pull/4091)]
- chore(deps): update axllent/mailpit docker tag to v1.33.0 [[#4093](https://github.com/opencloud-eu/web/pull/4093)]
- chore(deps): update apache/tika docker tag to v4.3.0 [[#4078](https://github.com/opencloud-eu/web/pull/4078)]
- chore(deps): update collabora/code docker tag to v26.04.5.2.1 [[#4010](https://github.com/opencloud-eu/web/pull/4010)]
- fix(deps): update dependency qs to v6.17.1 [[#4070](https://github.com/opencloud-eu/web/pull/4070)]
- chore(deps): update hocuspocus monorepo to v4.8.0 [[#4064](https://github.com/opencloud-eu/web/pull/4064)]
- fix(deps): update dependency @casl/ability to v7.1.0 [[#4065](https://github.com/opencloud-eu/web/pull/4065)]
- chore(deps): update dependency @casl/vue to v3.1.0 [[#4063](https://github.com/opencloud-eu/web/pull/4063)]
- chore(deps): update node.js to v24.22.2 [[#4060](https://github.com/opencloud-eu/web/pull/4060)]
- fix(deps): update dependency @casl/ability to v7.1.0 [[#4062](https://github.com/opencloud-eu/web/pull/4062)]
- chore(deps): update dependency axios to v1.21.0 [[#4044](https://github.com/opencloud-eu/web/pull/4044)]
- fix(deps): update dependency qs to v6.17.0 [[#4045](https://github.com/opencloud-eu/web/pull/4045)]
- chore(deps): update pnpm to v11.28.9 [[#4040](https://github.com/opencloud-eu/web/pull/4040)]
- [full-ci] chore: bump opencloud for tests to 9.0.0 [[#4037](https://github.com/opencloud-eu/web/pull/4037)]
- chore(deps): update dependency focus-trap to v8.2.4 [[#4035](https://github.com/opencloud-eu/web/pull/4035)]
- chore(deps): update dependency eslint-plugin-vue to v10.12.0 [[#4027](https://github.com/opencloud-eu/web/pull/4027)]
- chore(deps): update dependency postcss to v8.5.32 [[#4034](https://github.com/opencloud-eu/web/pull/4034)]

## [8.2.1](https://github.com/opencloud-eu/web/releases/tag/v8.2.1) - 2026-10-27

### ❤️ Thanks to all contributors! ❤️

@JammingBen

### 🐛 Bug Fixes

- fix(editor): patch y-tiptap crash when typing into a new heading [[#4032](https://github.com/opencloud-eu/web/pull/4032)]
- fix(editor): open non-UTF-8 text files read-only in editors [[#4022](https://github.com/opencloud-eu/web/pull/4022)]

### 📦️ Dependencies

- chore(deps): update shumc/imagor docker tag to v1.9.14 [[#4016](https://github.com/opencloud-eu/web/pull/4016)]
- chore(deps): update typescript-eslint monorepo to v8.72.1 [[#4028](https://github.com/opencloud-eu/web/pull/4028)]

## [8.2.0](https://github.com/opencloud-eu/web/releases/tag/v8.2.0) - 2026-10-26

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @BloomyInDev, @JammingBen, @LetsDrinkSomeTea, @aduffeck, @dschmidt, @eriktews, @fredrikblau, @jay23606, @kulmann, @tammi-23, @tbsbdr, @v-scharf

### 📈 Enhancement

- feat(preview): open heic, heif and avif images [[#4009](https://github.com/opencloud-eu/web/pull/4009)]
- fix(preview): truncate long file names in the photo roll [[#4018](https://github.com/opencloud-eu/web/pull/4018)]
- Zoom images in the preview app with ctrl/cmd + mouse wheel [[#3996](https://github.com/opencloud-eu/web/pull/3996)]
- feat: disable guest sharing on spaces [[#3994](https://github.com/opencloud-eu/web/pull/3994)]
- fix: improve readability of the archive and vault icons [[#3991](https://github.com/opencloud-eu/web/pull/3991)]
- set folder color to blue 587DAB [[#3972](https://github.com/opencloud-eu/web/pull/3972)]
- feat: open permanent links as a guest [[#3908](https://github.com/opencloud-eu/web/pull/3908)]
- feat: list all shares for guest users [[#3829](https://github.com/opencloud-eu/web/pull/3829)]
- feat(extension-sdk): add the base element in unit tests [[#3800](https://github.com/opencloud-eu/web/pull/3800)]
- feat(web-pkg): allow following users in the yjs collaborators list [[#3803](https://github.com/opencloud-eu/web/pull/3803)]
- feat(app-store): add sorting and release dates [[#3825](https://github.com/opencloud-eu/web/pull/3825)]
- feat: accept route locations in buildUrl [[#3798](https://github.com/opencloud-eu/web/pull/3798)]
- Handle SSEs for resources in incoming shares [[#3898](https://github.com/opencloud-eu/web/pull/3898)]
- feat: resolve guest links into file listing [[#3816](https://github.com/opencloud-eu/web/pull/3816)]
- feat: renew expired guest sessions [[#3811](https://github.com/opencloud-eu/web/pull/3811)]
- feat: Guest auth [[#3338](https://github.com/opencloud-eu/web/pull/3338)]
- feat: folder first sorting [[#3792](https://github.com/opencloud-eu/web/pull/3792)]
- feat: custom font size and type [[#3649](https://github.com/opencloud-eu/web/pull/3649)]
- [full-ci] feat: support Apple Live Photos [[#3548](https://github.com/opencloud-eu/web/pull/3548)]
- feat: add norwegian nynorsk [[#3623](https://github.com/opencloud-eu/web/pull/3623)]
- feat(web-runtime): show the status of app tokens [[#3607](https://github.com/opencloud-eu/web/pull/3607)]
- feat(external): close the app via the collabora back button [[#3612](https://github.com/opencloud-eu/web/pull/3612)]
- feat: support image icons for apps and extensions [[#3580](https://github.com/opencloud-eu/web/pull/3580)]
- feat: add whiteboard icon for excalidraw files [[#3584](https://github.com/opencloud-eu/web/pull/3584)]
- feat: search for tags in the global search and enhance the visually reasoning for matching results [[#3558](https://github.com/opencloud-eu/web/pull/3558)]
- feat: add app version compatibility checks [[#3568](https://github.com/opencloud-eu/web/pull/3568)]
- feat(app-store): redesign the app store [[#3534](https://github.com/opencloud-eu/web/pull/3534)]
- feat: apply the OpenCloud brand colors to the CTA [[#3521](https://github.com/opencloud-eu/web/pull/3521)]
- feat(preview): preload next and previous image [[#3529](https://github.com/opencloud-eu/web/pull/3529)]
- feat(preview): add support for mkv video files [[#3564](https://github.com/opencloud-eu/web/pull/3564)]
- feat: filter favorites by tags and always show the tag filter [[#3554](https://github.com/opencloud-eu/web/pull/3554)]
- feat: remove condensed list view and switch view modes with toggle buttons [[#3538](https://github.com/opencloud-eu/web/pull/3538)]
- perf: load group memberships only on the account page [[#3553](https://github.com/opencloud-eu/web/pull/3553)]
- chore: use line icons for all sidebar panel actions [[#3539](https://github.com/opencloud-eu/web/pull/3539)]
- feat: add font and app illustrations to the empty states [[#3556](https://github.com/opencloud-eu/web/pull/3556)]
- feat(rclone-crypt): use the password generator and policy for vault passwords [[#3537](https://github.com/opencloud-eu/web/pull/3537)]

### 🐛 Bug Fixes

- fix: improve a11y semantics across files, sharing, editor and forms [[#3970](https://github.com/opencloud-eu/web/pull/3970)]
- Keep the file extension attached to a wrapping resource name [[#4017](https://github.com/opencloud-eu/web/pull/4017)]
- fix: save unsaved changes before deleting the open file [[#3783](https://github.com/opencloud-eu/web/pull/3783)]
- fix: announce search results to screen readers [[#3990](https://github.com/opencloud-eu/web/pull/3990)]
- fix(yjs): keep debounced keystrokes when a peer's recovery lands [[#3582](https://github.com/opencloud-eu/web/pull/3582)]
- fix: show a cancel button in confirmations of destructive actions [[#3958](https://github.com/opencloud-eu/web/pull/3958)]
- fix: revert the share role dropdown when the role change fails [[#3909](https://github.com/opencloud-eu/web/pull/3909)]
- fix: use the secondary color for markdown links and sync the default primary color [[#3974](https://github.com/opencloud-eu/web/pull/3974)]
- fix: sort space members and managers by name within a role [[#3927](https://github.com/opencloud-eu/web/pull/3927)]
- fix: check the matching actions before keyboard copy, cut and paste [[#3925](https://github.com/opencloud-eu/web/pull/3925)]
- fix: handle sse share events for guests [[#3981](https://github.com/opencloud-eu/web/pull/3981)]
- fix: let collaborator names use the full row width [[#3926](https://github.com/opencloud-eu/web/pull/3926)]
- fix: send isMobile information to server for collaboration service [[#3971](https://github.com/opencloud-eu/web/pull/3971)]
- fix(yjs): renew expired token [[#3966](https://github.com/opencloud-eu/web/pull/3966)]
- fix: keyboard focus and space handling from accessibility audit [[#3824](https://github.com/opencloud-eu/web/pull/3824)]
- fix: re-root unlocked vault engines when a vault or its parent folder is renamed [[#3964](https://github.com/opencloud-eu/web/pull/3964)]
- fix: keep filter values from the URL that no longer exist [[#3951](https://github.com/opencloud-eu/web/pull/3951)]
- fix: show a not found message for links to inaccessible project spaces [[#3953](https://github.com/opencloud-eu/web/pull/3953)]
- fix: update tab title and search location chip on language change [[#3923](https://github.com/opencloud-eu/web/pull/3923)]
- fix: drop the search app's /search/list route [[#3965](https://github.com/opencloud-eu/web/pull/3965)]
- fix: address partly fixed accessibility audit findings [[#3939](https://github.com/opencloud-eu/web/pull/3939)]
- fix: update the current folder when changing a resource field [[#3948](https://github.com/opencloud-eu/web/pull/3948)]
- fix: show a no results message in share views when only filters match nothing [[#3919](https://github.com/opencloud-eu/web/pull/3919)]
- fix: only undo the latest deletion with Ctrl+Z [[#3949](https://github.com/opencloud-eu/web/pull/3949)]
- fix: filter and search all shares before paginating the share views [[#3875](https://github.com/opencloud-eu/web/pull/3875)]
- fix: only change sync for the shares that need it in a mixed selection [[#3906](https://github.com/opencloud-eu/web/pull/3906)]
- fix: scale SVG previews to fit the preview stage [[#3911](https://github.com/opencloud-eu/web/pull/3911)]
- fix: address attribute-only accessibility audit findings [[#3823](https://github.com/opencloud-eu/web/pull/3823)]
- fix: reject a whitespace-only password when editing a user [[#3907](https://github.com/opencloud-eu/web/pull/3907)]
- fix: copy link without ClipboardItem and keep the clipboard when there is no single link [[#3871](https://github.com/opencloud-eu/web/pull/3871)]
- fix: show a clear message when a file drop link was deleted [[#3905](https://github.com/opencloud-eu/web/pull/3905)]
- Fix Guest SVG previews across Web and API origins [[#3835](https://github.com/opencloud-eu/web/pull/3835)]
- fix: deselect hidden files when they get hidden [[#3870](https://github.com/opencloud-eu/web/pull/3870)]
- fix: show an error when the user details can't be loaded in admin Users [[#3775](https://github.com/opencloud-eu/web/pull/3775)]
- fix: give the search list its own task so the preview can't cancel it [[#3869](https://github.com/opencloud-eu/web/pull/3869)]
- fix: normalize shortcut URLs without HTML sanitization [[#3814](https://github.com/opencloud-eu/web/pull/3814)]
- fix: keep Save as in folder edit links after a reload [[#3784](https://github.com/opencloud-eu/web/pull/3784)]
- fix: keep search scope in sync across reloads and view changes [[#3703](https://github.com/opencloud-eu/web/pull/3703)]
- fix: offer only keep both and skip for upload conflicts between file and folder [[#3735](https://github.com/opencloud-eu/web/pull/3735)]
- fix: distinguish default and unlimited space quotas [[#3728](https://github.com/opencloud-eu/web/pull/3728)]
- fix: follow the current folder when it is moved [[#3873](https://github.com/opencloud-eu/web/pull/3873)]
- fix: show errors for failed drag and drop moves [[#3872](https://github.com/opencloud-eu/web/pull/3872)]
- Make archiver work with guest link auth [[#3900](https://github.com/opencloud-eu/web/pull/3900)]
- Fix background flash with automatic theme [[#3843](https://github.com/opencloud-eu/web/pull/3843)]
- Keep Preview photo-roll icons centered when the sidebar opens [[#3840](https://github.com/opencloud-eu/web/pull/3840)]
- fix: don't confirm a modal while its confirm button is disabled [[#3880](https://github.com/opencloud-eu/web/pull/3880)]
- fix: leave a space when it gets disabled or deleted [[#3774](https://github.com/opencloud-eu/web/pull/3774)]
- fix: only renew the login when admins rename themselves [[#3882](https://github.com/opencloud-eu/web/pull/3882)]
- fix: wrap long names in notifications and keep placeholders in activity names [[#3892](https://github.com/opencloud-eu/web/pull/3892)]
- fix: show epub content in dark theme in chromium [[#3888](https://github.com/opencloud-eu/web/pull/3888)]
- fix: keep notifications and show an error when marking all as read fails [[#3886](https://github.com/opencloud-eu/web/pull/3886)]
- fix: show the no results message for a tag-only search [[#3885](https://github.com/opencloud-eu/web/pull/3885)]
- fix(preview): show an error for a deep link to a file that can't be previewed [[#3773](https://github.com/opencloud-eu/web/pull/3773)]
- fix: avoid batch name collisions when keeping both on paste and upload [[#3697](https://github.com/opencloud-eu/web/pull/3697)]
- fix: skip the conflict when closing the resource conflict modal [[#3742](https://github.com/opencloud-eu/web/pull/3742)]
- fix: let space toggle a focused checkbox in lists [[#3752](https://github.com/opencloud-eu/web/pull/3752)]
- fix: refresh files list and quota after cancelling uploads [[#3701](https://github.com/opencloud-eu/web/pull/3701)]
- fix: follow the search term in the admin users route query [[#3753](https://github.com/opencloud-eu/web/pull/3753)]
- fix: keep create user and group dialogs open while the name check runs and on errors [[#3694](https://github.com/opencloud-eu/web/pull/3694)]
- fix: address small optional accessibility audit findings [[#3822](https://github.com/opencloud-eu/web/pull/3822)]
- fix: address small accessibility audit findings [[#3821](https://github.com/opencloud-eu/web/pull/3821)]
- fix: only show the link copied message after a successful clipboard write [[#3763](https://github.com/opencloud-eu/web/pull/3763)]
- fix: use a separate upload endpoint per file in public file drops [[#3762](https://github.com/opencloud-eu/web/pull/3762)]
- fix: don't add a tag when only spaces are entered [[#3764](https://github.com/opencloud-eu/web/pull/3764)]
- fix: keep the public link token in the preferences link [[#3778](https://github.com/opencloud-eu/web/pull/3778)]
- Fix small WCAG accessibility failures [[#3820](https://github.com/opencloud-eu/web/pull/3820)]
- Fix modal Escape handling after focus loss [[#3805](https://github.com/opencloud-eu/web/pull/3805)]
- fix: name the existing item's type in the conflict dialog [[#3776](https://github.com/opencloud-eu/web/pull/3776)]
- fix: share the clicked folder from the breadcrumb menu, not the selection [[#3813](https://github.com/opencloud-eu/web/pull/3813)]
- fix: link space notifications once the space is loaded [[#3777](https://github.com/opencloud-eu/web/pull/3777)]
- fix: open the parent folder when a folder url points to a file [[#3779](https://github.com/opencloud-eu/web/pull/3779)]
- fix: show app not found for app store links with a percent sign [[#3787](https://github.com/opencloud-eu/web/pull/3787)]
- fix: show an error when the app store apps can't be loaded [[#3789](https://github.com/opencloud-eu/web/pull/3789)]
- fix: show and hide hidden search results without searching again [[#3716](https://github.com/opencloud-eu/web/pull/3716)]
- fix: keep shift-click ranges contiguous in admin settings lists [[#3744](https://github.com/opencloud-eu/web/pull/3744)]
- fix: ignore spaces around search terms [[#3730](https://github.com/opencloud-eu/web/pull/3730)]
- fix: start on the first page after a new search or filter change [[#3708](https://github.com/opencloud-eu/web/pull/3708)]
- fix: no unhandled error when the server rejects a link password [[#3712](https://github.com/opencloud-eu/web/pull/3712)]
- fix: reject whitespace-only public link names [[#3731](https://github.com/opencloud-eu/web/pull/3731)]
- fix: show a space's size in the details only inside the space [[#3715](https://github.com/opencloud-eu/web/pull/3715)]
- fix: sort unrestricted spaces as largest total quota [[#3729](https://github.com/opencloud-eu/web/pull/3729)]
- fix: show the last page instead of an empty list when the page is out of range [[#3711](https://github.com/opencloud-eu/web/pull/3711)]
- fix: close the notifications drop when a notification is clicked [[#3734](https://github.com/opencloud-eu/web/pull/3734)]
- fix: reject whitespace-only app token notes [[#3732](https://github.com/opencloud-eu/web/pull/3732)]
- fix: stop sending the cached space name on space and quota updates [[#3705](https://github.com/opencloud-eu/web/pull/3705)]
- fix: keep open context menus when a file in the list changes [[#3785](https://github.com/opencloud-eu/web/pull/3785)]
- fix: keep filter chips in sync with the URL on back and forward [[#3699](https://github.com/opencloud-eu/web/pull/3699)]
- fix: don't limit the length of vault passwords [[#3727](https://github.com/opencloud-eu/web/pull/3727)]
- fix: sum up all files in the upload quota check [[#3698](https://github.com/opencloud-eu/web/pull/3698)]
- fix: keep both on upload for special-character and same-named folders [[#3693](https://github.com/opencloud-eu/web/pull/3693)]
- fix: wait for user data before showing the user batch actions [[#3733](https://github.com/opencloud-eu/web/pull/3733)]
- fix: stop the share recipient search spinner when the search fails [[#3717](https://github.com/opencloud-eu/web/pull/3717)]
- fix: show the file name instead of the share id for single file shares in apps [[#3714](https://github.com/opencloud-eu/web/pull/3714)]
- fix: split pasted tags on commas [[#3713](https://github.com/opencloud-eu/web/pull/3713)]
- fix: show the new link type only after the link was updated [[#3704](https://github.com/opencloud-eu/web/pull/3704)]
- fix: no error when a drop is hidden while updating its position [[#3702](https://github.com/opencloud-eu/web/pull/3702)]
- fix(editor): keep escaped thematic breaks as paragraph text [[#3765](https://github.com/opencloud-eu/web/pull/3765)]
- fix: open mobile bottom drawers as named modal dialogs [[#3645](https://github.com/opencloud-eu/web/pull/3645)]
- fix: open external notification links in a new tab [[#3743](https://github.com/opencloud-eu/web/pull/3743)]
- fix: allow svg and webp images in the editor cloud image picker [[#3707](https://github.com/opencloud-eu/web/pull/3707)]
- fix: ignore desktop file drops on breadcrumb items [[#3706](https://github.com/opencloud-eu/web/pull/3706)]
- fix: round custom quotas to whole bytes [[#3695](https://github.com/opencloud-eu/web/pull/3695)]
- fix: keep the selection after link changes in shared via link and shared with others [[#3696](https://github.com/opencloud-eu/web/pull/3696)]
- fix: keep folder and extensionless names intact when renaming with hidden extensions [[#3687](https://github.com/opencloud-eu/web/pull/3687)]
- fix: reload app tokens once a token is created [[#3692](https://github.com/opencloud-eu/web/pull/3692)]
- fix: apply delegated token updates in embed mode [[#3686](https://github.com/opencloud-eu/web/pull/3686)]
- fix: don't add already selected rows again on shift arrow in admin settings [[#3691](https://github.com/opencloud-eu/web/pull/3691)]
- fix: stop the search preview from hanging when a provider search fails [[#3690](https://github.com/opencloud-eu/web/pull/3690)]
- fix(web-runtime): handle wrong passwords on the public link page [[#3592](https://github.com/opencloud-eu/web/pull/3592)]
- fix: select shares from notifications and show the highest share role [[#3598](https://github.com/opencloud-eu/web/pull/3598)]
- fix: make upload actions reactive [[#3651](https://github.com/opencloud-eu/web/pull/3651)]
- fix(editor): keep task list content and indented code fences in markdown [[#3616](https://github.com/opencloud-eu/web/pull/3616)]
- fix: keep public link uploads on the server origin after entering the password [[#3688](https://github.com/opencloud-eu/web/pull/3688)]
- fix: keep skipped files out of uploads [[#3689](https://github.com/opencloud-eu/web/pull/3689)]
- fix: ignore space key in admin settings lists without a selected row [[#3685](https://github.com/opencloud-eu/web/pull/3685)]
- fix: close embedded pickers with Escape [[#3630](https://github.com/opencloud-eu/web/pull/3630)]
- fix: list links on space roots as spaces in shared via link [[#3605](https://github.com/opencloud-eu/web/pull/3605)]
- fix: no image from the cloud in the text editor on public links [[#3632](https://github.com/opencloud-eu/web/pull/3632)]
- fix(design-system): OcSwitch keeps its focus, OcMobileDrop takes it when opened [[#3627](https://github.com/opencloud-eu/web/pull/3627)]
- fix: show folder loading errors in the app wrapper instead of an endless spinner [[#3603](https://github.com/opencloud-eu/web/pull/3603)]
- fix: wait for the sidebar resource before rendering the shares panel [[#3639](https://github.com/opencloud-eu/web/pull/3639)]
- fix(web-pkg): enforce the maximum password length of the password policy [[#3599](https://github.com/opencloud-eu/web/pull/3599)]
- fix: reject images that can't be decoded before cropping [[#3600](https://github.com/opencloud-eu/web/pull/3600)]
- fix: keep the file list up to date after uploads [[#3587](https://github.com/opencloud-eu/web/pull/3587)]
- fix: keep spaces in changed passwords and log out from the profile page without errors [[#3597](https://github.com/opencloud-eu/web/pull/3597)]
- fix(admin-settings): keep users and groups whose deletion failed [[#3596](https://github.com/opencloud-eu/web/pull/3596)]
- fix: let space managers enable disabled spaces [[#3602](https://github.com/opencloud-eu/web/pull/3602)]
- fix(web-pkg): check the event target for disabled key bindings [[#3595](https://github.com/opencloud-eu/web/pull/3595)]
- fix(search): fall back to the first provider on the search list [[#3594](https://github.com/opencloud-eu/web/pull/3594)]
- fix(rclone-crypt): skip the unlock page in the browser history [[#3593](https://github.com/opencloud-eu/web/pull/3593)]
- fix: public link actions and the password policy for anonymous visitors [[#3591](https://github.com/opencloud-eu/web/pull/3591)]
- fix(web-runtime): keep the public link context when unlocking a vault [[#3606](https://github.com/opencloud-eu/web/pull/3606)]
- fix: limit expiration dates to 100 years in the future [[#3601](https://github.com/opencloud-eu/web/pull/3601)]
- fix: update the sidebar preview when switching to a resource with the same mdate [[#3615](https://github.com/opencloud-eu/web/pull/3615)]
- fix: handle deep links to deleted or missing files [[#3590](https://github.com/opencloud-eu/web/pull/3590)]
- fix: show the whole image in the file details preview [[#3609](https://github.com/opencloud-eu/web/pull/3609)]
- fix(files): report moved files after cut & paste and block pasting into own subfolders [[#3588](https://github.com/opencloud-eu/web/pull/3588)]
- fix(web-runtime): keep upload progress sane after resume and show failed upload details [[#3586](https://github.com/opencloud-eu/web/pull/3586)]
- fix(tests): authenticate basic auth requests with the username [[#3318](https://github.com/opencloud-eu/web/pull/3318)]
- fix(design-system): derive a valid color for every icon name [[#3585](https://github.com/opencloud-eu/web/pull/3585)]
- fix(web-pkg): limit resource names to 255 bytes [[#3589](https://github.com/opencloud-eu/web/pull/3589)]
- fix: mobile fixes for form messages, the page size select, the floating action button, batch icons, preview swiping and Save as [[#3578](https://github.com/opencloud-eu/web/pull/3578)]
- fix(yjs): run initial hydration only on the first sync [[#3581](https://github.com/opencloud-eu/web/pull/3581)]
- fix(design-system): stop raw buttons from filling stroke-only shapes in resource icons [[#3575](https://github.com/opencloud-eu/web/pull/3575)]
- fix: mobile layout fixes for long names, search fields and space icons [[#3573](https://github.com/opencloud-eu/web/pull/3573)]
- fix: improve mobile usability of tooltips, switches, editor menus and admin tables [[#3550](https://github.com/opencloud-eu/web/pull/3550)]
- fix(admin-settings): respect the app icon fill type in the apps list [[#3567](https://github.com/opencloud-eu/web/pull/3567)]
- fix: prevent app token from being generated more than once [[#3541](https://github.com/opencloud-eu/web/pull/3541)]
- fix: text editor bugs found during exploratory testing [[#3533](https://github.com/opencloud-eu/web/pull/3533)]
- fix(web-pkg): align the rename button with the name when the path is shown [[#3551](https://github.com/opencloud-eu/web/pull/3551)]
- fix(web-app-files): highlight the search term in the names of the search results [[#3555](https://github.com/opencloud-eu/web/pull/3555)]
- fix: improve mobile layouts with css-only adjustments [[#3549](https://github.com/opencloud-eu/web/pull/3549)]

### ✅ Tests

- test(e2e): only fail on critical and serious best-practice a11y findings [[#3980](https://github.com/opencloud-eu/web/pull/3980)]
- test(e2e): extend a11y coverage and add keyboard checks [[#3795](https://github.com/opencloud-eu/web/pull/3795)]
- test: exclude Claude worktrees from Vitest discovery [[#3815](https://github.com/opencloud-eu/web/pull/3815)]
- test(e2e): cover sse events for share recipients [[#3799](https://github.com/opencloud-eu/web/pull/3799)]
- fix(e2e): retry open-with submenu click to fix flaky context menu [[#3757](https://github.com/opencloud-eu/web/pull/3757)]
- test: remove duplicated sidebar/context-menu variant coverage in e2e [[#3520](https://github.com/opencloud-eu/web/pull/3520)]

### 📦️ Dependencies

- fix(deps): update dependency @vueuse/core to v15 [[#3391](https://github.com/opencloud-eu/web/pull/3391)]
- chore(deps): update devdependencies (non-major) [[#4014](https://github.com/opencloud-eu/web/pull/4014)]
- chore(deps): update pnpm to v11.28.8 [[#3995](https://github.com/opencloud-eu/web/pull/3995)]
- chore(deps): update dependency filesize to v11.0.29 [[#4015](https://github.com/opencloud-eu/web/pull/4015)]
- chore(deps): update apache/tika docker tag to v4.2.1 [[#4012](https://github.com/opencloud-eu/web/pull/4012)]
- chore(deps): update dependency prettier to v3.9.10 [[#3982](https://github.com/opencloud-eu/web/pull/3982)]
- chore(deps): update dependency filesize to v11.0.28 [[#3984](https://github.com/opencloud-eu/web/pull/3984)]
- chore(deps): update pnpm to v11.28.7 [[#3979](https://github.com/opencloud-eu/web/pull/3979)]
- chore(deps): update dependency filesize to v11.0.27 [[#3978](https://github.com/opencloud-eu/web/pull/3978)]
- chore(deps): update dependency vite to v8.3.5 [[#3977](https://github.com/opencloud-eu/web/pull/3977)]
- chore(deps): update traefik docker tag to v3.7.16 [[#3960](https://github.com/opencloud-eu/web/pull/3960)]
- chore(deps): update node.js to v24.22.1 [[#3968](https://github.com/opencloud-eu/web/pull/3968)]
- chore(deps): update dependency happy-dom to v21.0.4 [[#3959](https://github.com/opencloud-eu/web/pull/3959)]
- chore(deps): update dependency knip to v6 [[#3944](https://github.com/opencloud-eu/web/pull/3944)]
- fix(deps): update dependency @casl/ability to v7.0.2 [[#3936](https://github.com/opencloud-eu/web/pull/3936)]
- chore(deps): update dependency @uppy/core to v6.3.0 [[#3941](https://github.com/opencloud-eu/web/pull/3941)]
- fix(deps): update dependency qs to v6.16.1 [[#3940](https://github.com/opencloud-eu/web/pull/3940)]
- chore(deps): update tiptap monorepo [[#3791](https://github.com/opencloud-eu/web/pull/3791)]
- chore(deps): update traefik docker tag to v3.7.15 [[#3935](https://github.com/opencloud-eu/web/pull/3935)]
- fix(deps): update dependency pinia to v4.1.0 [[#3810](https://github.com/opencloud-eu/web/pull/3810)]
- chore(deps): update dependency happy-dom to v21 [[#3650](https://github.com/opencloud-eu/web/pull/3650)]
- chore(deps): update typescript-eslint monorepo to v8.72.0 [[#3747](https://github.com/opencloud-eu/web/pull/3747)]
- chore(deps): update pnpm to v11.28.6 [[#3931](https://github.com/opencloud-eu/web/pull/3931)]
- chore(deps): update node.js to v24.22.0 [[#3802](https://github.com/opencloud-eu/web/pull/3802)]
- chore(deps): update dependency @pinia/testing to v2.0.2 [[#3808](https://github.com/opencloud-eu/web/pull/3808)]
- chore(deps): update dependency cropperjs to v2.3.1 [[#3930](https://github.com/opencloud-eu/web/pull/3930)]
- fix(deps): update dependency zod to v4.6.7 [[#3644](https://github.com/opencloud-eu/web/pull/3644)]
- chore(deps): update devdependencies (non-major) [[#3613](https://github.com/opencloud-eu/web/pull/3613)]
- chore(deps): update dependency filesize to v11.0.26 [[#3643](https://github.com/opencloud-eu/web/pull/3643)]
- chore(deps): update dependency p-queue to v9.3.5 [[#3642](https://github.com/opencloud-eu/web/pull/3642)]
- fix(deps): update dependency uuid to v14.0.3 [[#3640](https://github.com/opencloud-eu/web/pull/3640)]
- chore(deps): update hocuspocus monorepo to v4.7.1 [[#3746](https://github.com/opencloud-eu/web/pull/3746)]
- chore(deps): update dependency dompurify to v3.4.17 [[#3745](https://github.com/opencloud-eu/web/pull/3745)]
- chore(deps): update collabora/code docker tag to v26.04.5.1.1 [[#3634](https://github.com/opencloud-eu/web/pull/3634)]
- fix(deps): update dependency vue-router to v5.4.0 [[#3611](https://github.com/opencloud-eu/web/pull/3611)]
- chore(deps): update dependency cropperjs to v2.3.0 [[#3608](https://github.com/opencloud-eu/web/pull/3608)]
- chore(deps): update traefik docker tag to v3.7.14 [[#3576](https://github.com/opencloud-eu/web/pull/3576)]
- chore(deps): update uppy monorepo [[#3515](https://github.com/opencloud-eu/web/pull/3515)]
- chore(deps): update dependency vite to v8.3.3 [[#3570](https://github.com/opencloud-eu/web/pull/3570)]
- chore(deps): update pnpm to v11.28.5 [[#3571](https://github.com/opencloud-eu/web/pull/3571)]
- chore(deps): update typescript-eslint monorepo to v8.71.1 [[#3566](https://github.com/opencloud-eu/web/pull/3566)]
- chore(deps): update devdependencies (non-major) [[#3528](https://github.com/opencloud-eu/web/pull/3528)]
- [full-ci] chore: bump opencloud for tests to v8.1.0 [[#3565](https://github.com/opencloud-eu/web/pull/3565)]
- chore(deps): update dependency focus-trap to v8.2.3 [[#3560](https://github.com/opencloud-eu/web/pull/3560)]

## [8.1.0](https://github.com/opencloud-eu/web/releases/tag/v8.1.0) - 2026-10-05

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @flimmy, @fredrikblau, @kulmann, @pascalwengerter, @tammi-23, @v-scharf

### 🐛 Bug Fixes

- fix(web-pkg): paste text/plain in plain text editor to keep markdown syntax [[#3526](https://github.com/opencloud-eu/web/pull/3526)]
- fix(web-pkg): embed pasted images in rich text editors [[#3527](https://github.com/opencloud-eu/web/pull/3527)]
- fix(design-system): don't break icons if process is not defined [[#3525](https://github.com/opencloud-eu/web/pull/3525)]
- fix(web-pkg): show resource table columns if any resource has the field [[#3512](https://github.com/opencloud-eu/web/pull/3512)]
- fix: load indirect shares in editors [[#3313](https://github.com/opencloud-eu/web/pull/3313)]
- fix: make current breadcrumb item clickable on mobile [[#3476](https://github.com/opencloud-eu/web/pull/3476)]
- fix(yjs): let the server grant stale recovery to one client [[#3433](https://github.com/opencloud-eu/web/pull/3433)]
- fix: reload favorites and shares when clicking the current breadcrumb or shares tab [[#3477](https://github.com/opencloud-eu/web/pull/3477)]
- fix: select only the clicked space when opening admin space details [[#3487](https://github.com/opencloud-eu/web/pull/3487)]
- fix: show space quota progress bar background in sidebar [[#3491](https://github.com/opencloud-eu/web/pull/3491)]
- fix: move rename action below download in context menu [[#3485](https://github.com/opencloud-eu/web/pull/3485)]
- fix: use full width search inputs on mobile screens [[#3474](https://github.com/opencloud-eu/web/pull/3474)]
- fix: respect file extension setting and validate file name in save as dialog [[#3468](https://github.com/opencloud-eu/web/pull/3468)]
- fix: shift-click multi select in favorites, shares and trash views [[#3472](https://github.com/opencloud-eu/web/pull/3472)]
- fix: prevent truncated resource names from overflowing into adjacent elements [[#3469](https://github.com/opencloud-eu/web/pull/3469)]
- fix: hide announcement banner in embed mode [[#3467](https://github.com/opencloud-eu/web/pull/3467)]
- fix(files): apply the picked member role when creating a space [[#3459](https://github.com/opencloud-eu/web/pull/3459)]
- ci: fix error when trying to delete nonexisting cache [[#3455](https://github.com/opencloud-eu/web/pull/3455)]
- fix: keep editor drops inside the create space modal's focus trap [[#3450](https://github.com/opencloud-eu/web/pull/3450)]
- Lock an encrypted space when it gets disabled [[#3408](https://github.com/opencloud-eu/web/pull/3408)]
- Remove the vault unlock actions and hide the lock action for disabled spaces [[#3404](https://github.com/opencloud-eu/web/pull/3404)]
- Show the action title in mobile text editor toolbar drops [[#3399](https://github.com/opencloud-eu/web/pull/3399)]
- fix: keep editor open when saving fails on close [[#3396](https://github.com/opencloud-eu/web/pull/3396)]
- Fix nested mobile drops in overflow menus [[#3392](https://github.com/opencloud-eu/web/pull/3392)]
- fix(web-pkg): keep full folder names when file extensions are hidden [[#3369](https://github.com/opencloud-eu/web/pull/3369)]

### 📈 Enhancement

- perf: lazy load translations [[#3522](https://github.com/opencloud-eu/web/pull/3522)]
- feat(admin-settings): search users by user name and email as well [[#3517](https://github.com/opencloud-eu/web/pull/3517)]
- refactor(admin-settings): show avatars and space images in the name column [[#3516](https://github.com/opencloud-eu/web/pull/3516)]
- feat(admin-settings): use the web-pkg spaces store, add the customize menu and space images [[#3501](https://github.com/opencloud-eu/web/pull/3501)]
- perf: subset and preload inter font [[#3500](https://github.com/opencloud-eu/web/pull/3500)]
- feat: show breadcrumb context menu on mobile [[#3497](https://github.com/opencloud-eu/web/pull/3497)]
- feat: redesign admin user and group edit panels [[#3489](https://github.com/opencloud-eu/web/pull/3489)]
- feat: show used quota in admin user details [[#3492](https://github.com/opencloud-eu/web/pull/3492)]
- feat: mute verbs and lighten highlighted values in activities panel [[#3494](https://github.com/opencloud-eu/web/pull/3494)]
- feat: explain why the new button is disabled in unsupported views [[#3443](https://github.com/opencloud-eu/web/pull/3443)]
- feat: sort app tokens by creation and expiration date [[#3488](https://github.com/opencloud-eu/web/pull/3488)]
- feat: rename view mode labels to grid and list [[#3486](https://github.com/opencloud-eu/web/pull/3486)]
- feat: make search results breadcrumb consistent with other views [[#3475](https://github.com/opencloud-eu/web/pull/3475)]
- feat: remove actions panel from right sidebar [[#3484](https://github.com/opencloud-eu/web/pull/3484)]
- feat(editor): keep table of contents toggle size and follow active heading [[#3473](https://github.com/opencloud-eu/web/pull/3473)]
- feat: add icon for excalidraw files [[#3483](https://github.com/opencloud-eu/web/pull/3483)]
- feat(office-settings): polish fonts table to match overall design [[#3479](https://github.com/opencloud-eu/web/pull/3479)]
- Guest invite [[#2915](https://github.com/opencloud-eu/web/pull/2915)]
- feat: harmonize the right sidebar panels [[#3470](https://github.com/opencloud-eu/web/pull/3470)]
- feat: add hoverable selection zone to tile checkboxes [[#3471](https://github.com/opencloud-eu/web/pull/3471)]
- feat(editor): add table of contents for markdown and tiptap-json [[#3440](https://github.com/opencloud-eu/web/pull/3440)]
- feat(runtime): show the help to translate link under the language select [[#3464](https://github.com/opencloud-eu/web/pull/3464)]
- feat(admin-settings): persist sorting of users, groups and extensions tables [[#3441](https://github.com/opencloud-eu/web/pull/3441)]
- feat(design-system): round buttons inside the bubble menu [[#3456](https://github.com/opencloud-eu/web/pull/3456)]
- feat: polish announcement banner and details modal [[#3442](https://github.com/opencloud-eu/web/pull/3442)]
- feat: improve readability of the activities and versions timelines [[#3423](https://github.com/opencloud-eu/web/pull/3423)]
- feat: group space customization actions in context menu [[#3444](https://github.com/opencloud-eu/web/pull/3444)]
- feat: show tiles view first in view mode options [[#3454](https://github.com/opencloud-eu/web/pull/3454)]
- feat(files): use NoContentMessage for resource not found message [[#3447](https://github.com/opencloud-eu/web/pull/3447)]
- feat: consistent sorting for spaces and resources [[#3432](https://github.com/opencloud-eu/web/pull/3432)]
- feat(account): improve readability and consistency of account pages [[#3430](https://github.com/opencloud-eu/web/pull/3430)]
- feat: declutter the announcement banner settings [[#3426](https://github.com/opencloud-eu/web/pull/3426)]
- feat(admin-settings): make apps sortable by status [[#3427](https://github.com/opencloud-eu/web/pull/3427)]
- feat(yjs): immediately notify peers about external doc updates [[#3397](https://github.com/opencloud-eu/web/pull/3397)]
- feat: keep modal actions out of the scrollable body [[#3419](https://github.com/opencloud-eu/web/pull/3419)]
- feat: share yjs with external apps [[#3398](https://github.com/opencloud-eu/web/pull/3398)]
- feat: create a space with quota, subtitle, description, image and members [[#3413](https://github.com/opencloud-eu/web/pull/3413)]
- feat: always sort folders above files [[#3411](https://github.com/opencloud-eu/web/pull/3411)]
- Improve mobile table size picker [[#3393](https://github.com/opencloud-eu/web/pull/3393)]
- perf: optimize chunk sizes [[#3378](https://github.com/opencloud-eu/web/pull/3378)]
- perf: load the editor chunk lazily [[#3373](https://github.com/opencloud-eu/web/pull/3373)]
- Editor: preserve markdown when copying and pasting [[#3371](https://github.com/opencloud-eu/web/pull/3371)]
- Show vault breadcrumb icons from breadcrumb item props [[#3367](https://github.com/opencloud-eu/web/pull/3367)]

### ✅ Tests

- e2e-tests: move resources in received shares [[#3506](https://github.com/opencloud-eu/web/pull/3506)]
- e2e: simplify e2e project space creation steps [[#3457](https://github.com/opencloud-eu/web/pull/3457)]
- e2e: create space with options [[#3458](https://github.com/opencloud-eu/web/pull/3458)]
- refactor(e2e): clean up test structure [[#3425](https://github.com/opencloud-eu/web/pull/3425)]
- e2e: mentioning collaborator in file [[#3389](https://github.com/opencloud-eu/web/pull/3389)]

### 📦️ Dependencies

- chore(deps): update pnpm to v11.28.4 [[#3557](https://github.com/opencloud-eu/web/pull/3557)]
- chore(deps): update alpine/openssl docker tag to v3.5.9 [[#3552](https://github.com/opencloud-eu/web/pull/3552)]
- chore(deps): update tiptap monorepo to v3.31.4 [[#3513](https://github.com/opencloud-eu/web/pull/3513)]
- chore(deps): update devdependencies (non-major) to v5.0.3 [[#3510](https://github.com/opencloud-eu/web/pull/3510)]
- chore(deps): update apache/tika docker tag to v4.2.0 [[#3514](https://github.com/opencloud-eu/web/pull/3514)]
- chore(deps): update pnpm to v11.28.3 [[#3511](https://github.com/opencloud-eu/web/pull/3511)]
- chore(deps): update devdependencies (non-major) [[#3446](https://github.com/opencloud-eu/web/pull/3446)]
- chore(deps): update dependency eslint-plugin-vue to v10.11.1 [[#3453](https://github.com/opencloud-eu/web/pull/3453)]
- fix(deps): update dependency webdav to v5.11.0 [[#3051](https://github.com/opencloud-eu/web/pull/3051)]
- chore(deps): update dependency fast-xml-parser to v5.11.2 [[#3490](https://github.com/opencloud-eu/web/pull/3490)]
- chore(deps): update dependency filesize to v11.0.25 [[#3465](https://github.com/opencloud-eu/web/pull/3465)]
- chore(deps): update dependency @uppy/core to v6.1.0 [[#3480](https://github.com/opencloud-eu/web/pull/3480)]
- chore(deps): update typescript-eslint monorepo to v8.71.0 [[#3481](https://github.com/opencloud-eu/web/pull/3481)]
- chore(deps): update pnpm to v11.28.2 [[#3482](https://github.com/opencloud-eu/web/pull/3482)]
- chore(deps): update pnpm to v11.28.1 [[#3478](https://github.com/opencloud-eu/web/pull/3478)]
- chore(deps): update collabora/code docker tag to v26.04.4.2.1 [[#3452](https://github.com/opencloud-eu/web/pull/3452)]
- chore(deps): update dependency @uppy/core to v6.0.2 [[#3461](https://github.com/opencloud-eu/web/pull/3461)]
- chore(deps): update pnpm to v11.28.0 [[#3462](https://github.com/opencloud-eu/web/pull/3462)]
- chore(deps): update dependency prosemirror-transform to v1.12.2 [[#3463](https://github.com/opencloud-eu/web/pull/3463)]
- chore(deps): update dependency dompurify to v3.4.16 [[#3445](https://github.com/opencloud-eu/web/pull/3445)]
- chore(deps): update dependency yjs to v13.6.33 [[#3448](https://github.com/opencloud-eu/web/pull/3448)]
- chore(deps): update pnpm to v11.27.1 [[#3414](https://github.com/opencloud-eu/web/pull/3414)]
- chore(deps): update apache/tika docker tag to v4.1.1 [[#3417](https://github.com/opencloud-eu/web/pull/3417)]
- chore(deps): update typescript-eslint monorepo to v8.70.1 [[#3418](https://github.com/opencloud-eu/web/pull/3418)]
- chore(deps): update collabora/code docker tag to v26.04.4.1.1 [[#3401](https://github.com/opencloud-eu/web/pull/3401)]
- chore(deps): update devdependencies (non-major) [[#3402](https://github.com/opencloud-eu/web/pull/3402)]
- Update dependency @vue/test-utils to v2.5.1 [[#3390](https://github.com/opencloud-eu/web/pull/3390)]
- Update dependency zod to v4.6.5 [[#3343](https://github.com/opencloud-eu/web/pull/3343)]
- Update Node.js to v24.21.0 [[#3344](https://github.com/opencloud-eu/web/pull/3344)]
- Update hocuspocus monorepo to v4.7.0 [[#3341](https://github.com/opencloud-eu/web/pull/3341)]
- Update dependency filesize to v11.0.24 [[#3384](https://github.com/opencloud-eu/web/pull/3384)]
- Update devDependencies (non-major) [[#3370](https://github.com/opencloud-eu/web/pull/3370)]
- Update collabora/code Docker tag to v26.04.3.2.1 [[#3083](https://github.com/opencloud-eu/web/pull/3083)]

## [8.0.0](https://github.com/opencloud-eu/web/releases/tag/v8.0.0) - 2026-09-14

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @dschmidt, @fredrikblau, @fschade, @kulmann, @saw-jan, @tammi-23, @v-scharf

### 💥 Breaking changes

- refactor!: useSpaceActionsCreate to files app [[#3303](https://github.com/opencloud-eu/web/pull/3303)]
- refactor!: put save actions into one composable [[#3299](https://github.com/opencloud-eu/web/pull/3299)]
- refactor!: move more file actions from web-pkg [[#3296](https://github.com/opencloud-eu/web/pull/3296)]
- perf!: one shared intersection observer [[#3281](https://github.com/opencloud-eu/web/pull/3281)]
- fix(design-system): useIsVisible observer look-ahead [[#3210](https://github.com/opencloud-eu/web/pull/3210)]
- chore!: remove @sentry/vue [[#3258](https://github.com/opencloud-eu/web/pull/3258)]
- refactor!: drop mark.js [[#3253](https://github.com/opencloud-eu/web/pull/3253)]

### 🔒 Security

- chore(deps): bump @xmldom/xmldom to 0.9.12 [[#3350](https://github.com/opencloud-eu/web/pull/3350)]

### 📈 Enhancement

- feat: add tooltip for fab when creating spaces is disabled [[#3364](https://github.com/opencloud-eu/web/pull/3364)]
- feat(runtime): sync auto theme with system preference changes [[#3363](https://github.com/opencloud-eu/web/pull/3363)]
- feat(editor): show users in active yjs session [[#3345](https://github.com/opencloud-eu/web/pull/3345)]
- feat(editor): rework toolbar [[#3336](https://github.com/opencloud-eu/web/pull/3336)]
- feat: motion photo support [[#2819](https://github.com/opencloud-eu/web/pull/2819)]
- feat: add mention users for TipTap [[#3060](https://github.com/opencloud-eu/web/pull/3060)]
- feat: improve shares navigation, checkbox contrast, search drop [[#3290](https://github.com/opencloud-eu/web/pull/3290)]
- feat(web-pkg): support markdown YAML frontmatter in the text editor [[#3272](https://github.com/opencloud-eu/web/pull/3272)]
- Harden yjs container readiness and shutdown behavior [[#3247](https://github.com/opencloud-eu/web/pull/3247)]
- feat(yjs): improve handling of external file conflicts [[#3246](https://github.com/opencloud-eu/web/pull/3246)]
- Isolate Yjs rooms by web version [[#3243](https://github.com/opencloud-eu/web/pull/3243)]
- feat: redesign secret file drop [[#3238](https://github.com/opencloud-eu/web/pull/3238)]
- feat(text-editor): show collaboration-ready indicator in toolbar [[#3235](https://github.com/opencloud-eu/web/pull/3235)]
- feat: redesign plain layout pages [[#3232](https://github.com/opencloud-eu/web/pull/3232)]
- Disable collaboration for vault files [[#3234](https://github.com/opencloud-eu/web/pull/3234)]
- Add basic print action to text editor toolbar [[#3215](https://github.com/opencloud-eu/web/pull/3215)]

### 🐛 Bug Fixes

- fix (tiptap): enhance mobile toolbar actions [[#3353](https://github.com/opencloud-eu/web/pull/3353)]
- fix: validate shortcut filename when URL is pasted [[#3356](https://github.com/opencloud-eu/web/pull/3356)]
- fix (tiptap): equalize collaborator avatar and indicator icon size [[#3355](https://github.com/opencloud-eu/web/pull/3355)]
- fix (tiptap): toolbar spacing [[#3354](https://github.com/opencloud-eu/web/pull/3354)]
- fix: restore redo for collaborative text editor [[#3360](https://github.com/opencloud-eu/web/pull/3360)]
- fix(yjs): let the server decide who seeds an empty room [[#3331](https://github.com/opencloud-eu/web/pull/3331)]
- fix(preview): re-fetch signed URL when video playback fails [[#3340](https://github.com/opencloud-eu/web/pull/3340)]
- fix: add emoji slash entry and tighten emoji picker modal width [[#3310](https://github.com/opencloud-eu/web/pull/3310)]
- fix: stop re-fetching resources in AppWrapper on every context change [[#3324](https://github.com/opencloud-eu/web/pull/3324)]
- fix: defer sidebar actions until resource loads [[#3312](https://github.com/opencloud-eu/web/pull/3312)]
- Editor: Add Default font-size reset and simplify zoom styling [[#3304](https://github.com/opencloud-eu/web/pull/3304)]
- fix: send mtime metadata for public link uploads [[#3322](https://github.com/opencloud-eu/web/pull/3322)]
- fix: prevent browser login dialog on upload [[#3308](https://github.com/opencloud-eu/web/pull/3308)]
- fix: new button flickering during navigation [[#3293](https://github.com/opencloud-eu/web/pull/3293)]
- fix: table header position overflow [[#3288](https://github.com/opencloud-eu/web/pull/3288)]
- fix(yjs): report why a handshake was refused and keep editing locally [[#3270](https://github.com/opencloud-eu/web/pull/3270)]
- fix: safari file list performance [[#3283](https://github.com/opencloud-eu/web/pull/3283)]
- fix: remove system actions from getAllOpenWithActions [[#3254](https://github.com/opencloud-eu/web/pull/3254)]
- fix: remove pasted text/background colors in Tiptap editor [[#3275](https://github.com/opencloud-eu/web/pull/3275)]
- Hide duplicate 'Insert from cloud' action in text editor toolbar [[#3274](https://github.com/opencloud-eu/web/pull/3274)]
- fix: show trash breadcrumb with one space [[#3271](https://github.com/opencloud-eu/web/pull/3271)]
- Fix default Open action for .url files and add Text Editor support [[#3266](https://github.com/opencloud-eu/web/pull/3266)]
- fix: bound space file ID matching [[#3262](https://github.com/opencloud-eu/web/pull/3262)]
- fix: preserve lazy tile height [[#3264](https://github.com/opencloud-eu/web/pull/3264)]
- fix: share the tooltip escape listener [[#3261](https://github.com/opencloud-eu/web/pull/3261)]
- Fix chapter updates for fast EPUB slider seeks [[#3267](https://github.com/opencloud-eu/web/pull/3267)]
- Persist selected language for plain layout pages [[#3244](https://github.com/opencloud-eu/web/pull/3244)]
- fix(preview): reload thumbnails when preview profile changes [[#3230](https://github.com/opencloud-eu/web/pull/3230)]
- Show cloud image insert action in slash command menu [[#3225](https://github.com/opencloud-eu/web/pull/3225)]

### ✅ Tests

- test(e2e): repeat the global search while waiting for an indexed result [[#3333](https://github.com/opencloud-eu/web/pull/3333)]
- test(yjs): add unit tests [[#3286](https://github.com/opencloud-eu/web/pull/3286)]
- test(e2e): add test to search using keyboard shortcuts [[#3242](https://github.com/opencloud-eu/web/pull/3242)]
- test(e2e): add yjs collaboration tests for public links and conflicts [[#3224](https://github.com/opencloud-eu/web/pull/3224)]
- test(e2e): add yjs tests for solo editing (& more) [[#3222](https://github.com/opencloud-eu/web/pull/3222)]
- test(e2e): more yjs collaboration tests [[#3216](https://github.com/opencloud-eu/web/pull/3216)]

### 📦️ Dependencies

- chore(deps): update pnpm to v11.27.0 [[#3357](https://github.com/opencloud-eu/web/pull/3357)]
- chore(deps): update devdependencies (non-major) [[#3342](https://github.com/opencloud-eu/web/pull/3342)]
- chore(deps): update node.js to v24.21.0 [[#3335](https://github.com/opencloud-eu/web/pull/3335)]
- chore(deps): update typescript-eslint monorepo to v8.70.0 [[#3329](https://github.com/opencloud-eu/web/pull/3329)]
- chore(deps): update tiptap monorepo to v3.31.3 [[#3305](https://github.com/opencloud-eu/web/pull/3305)]
- chore(deps): update pnpm to v11.26.0 [[#3326](https://github.com/opencloud-eu/web/pull/3326)]
- chore(deps): update dependency @uppy/core to v6.0.1 [[#3327](https://github.com/opencloud-eu/web/pull/3327)]
- chore(deps): update dependency playwright-bdd to v9.2.1 [[#3320](https://github.com/opencloud-eu/web/pull/3320)]
- chore(deps): update dependency dompurify to v3.4.15 [[#3316](https://github.com/opencloud-eu/web/pull/3316)]
- chore(deps): update dependency eslint-plugin-vue to v10.11.0 [[#3317](https://github.com/opencloud-eu/web/pull/3317)]
- chore(deps): update traefik docker tag to v3.7.13 [[#3311](https://github.com/opencloud-eu/web/pull/3311)]
- chore(deps): update devdependencies (non-major) [[#3309](https://github.com/opencloud-eu/web/pull/3309)]
- chore(deps): update devdependencies (non-major) [[#3292](https://github.com/opencloud-eu/web/pull/3292)]
- chore(deps): update dependency filesize to v11.0.23 [[#3306](https://github.com/opencloud-eu/web/pull/3306)]
- chore(deps): update vitest monorepo to v5 [[#3307](https://github.com/opencloud-eu/web/pull/3307)]
- fix(deps): update dependency vue-router to v5.3.1 [[#3295](https://github.com/opencloud-eu/web/pull/3295)]
- chore(deps): update dependency prosemirror-transform to v1.12.1 [[#3294](https://github.com/opencloud-eu/web/pull/3294)]
- chore(deps): update tiptap monorepo to v3.31.0 [[#3277](https://github.com/opencloud-eu/web/pull/3277)]
- chore(deps): update pnpm to v11.25.0 [[#3276](https://github.com/opencloud-eu/web/pull/3276)]
- chore(deps): update dependency axios to v1.20.0 [[#3050](https://github.com/opencloud-eu/web/pull/3050)]
- chore(deps): update typescript-eslint monorepo to v8.69.0 [[#3278](https://github.com/opencloud-eu/web/pull/3278)]
- fix(deps): update dependency zod to v4.5.4 [[#3259](https://github.com/opencloud-eu/web/pull/3259)]
- fix(deps): update dependency qs to v6.16.0 [[#3268](https://github.com/opencloud-eu/web/pull/3268)]
- chore(deps): update alpine/openssl docker tag to v3.5.8 [[#3260](https://github.com/opencloud-eu/web/pull/3260)]
- chore(deps): update devdependencies (non-major) [[#3257](https://github.com/opencloud-eu/web/pull/3257)]
- chore(deps): update node.js to v24.20.0 [[#3255](https://github.com/opencloud-eu/web/pull/3255)]
- chore(deps): update dependency happy-dom to v20.11.12 [[#3251](https://github.com/opencloud-eu/web/pull/3251)]
- fix(deps): update dependency vue-router to v5.3.0 [[#3250](https://github.com/opencloud-eu/web/pull/3250)]
- chore(deps): update dependency fast-xml-parser to v5.11.1 [[#3248](https://github.com/opencloud-eu/web/pull/3248)]
- chore(deps): update devdependencies (non-major) [[#3245](https://github.com/opencloud-eu/web/pull/3245)]
- chore(deps): update traefik docker tag to v3.7.12 [[#3240](https://github.com/opencloud-eu/web/pull/3240)]
- fix(deps): update uppy monorepo to v6 [[#3237](https://github.com/opencloud-eu/web/pull/3237)]
- chore(deps): update tiptap monorepo to v3.30.5 [[#3236](https://github.com/opencloud-eu/web/pull/3236)]
- chore(deps): update node.js to v24.20.0 [[#3233](https://github.com/opencloud-eu/web/pull/3233)]
- chore(deps): update hocuspocus monorepo to v4.6.0 [[#3090](https://github.com/opencloud-eu/web/pull/3090)]
- chore(deps): update devdependencies (non-major) [[#3089](https://github.com/opencloud-eu/web/pull/3089)]
- chore(deps): update pnpm to v11.24.0 [[#3227](https://github.com/opencloud-eu/web/pull/3227)]

## [7.4.0](https://github.com/opencloud-eu/web/releases/tag/v7.4.0) - 2026-08-25

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @dschmidt, @fschade, @junkerderprovinz, @kulmann, @maki5, @saw-jan, @schweigisito, @tammi-23, @v-scharf

### 📈 Enhancement

- enhance code block language picker [[#3214](https://github.com/opencloud-eu/web/pull/3214)]
- perf: preview cache optimizations [[#3194](https://github.com/opencloud-eu/web/pull/3194)]
- perf: decode thumbnails asynchronously [[#3204](https://github.com/opencloud-eu/web/pull/3204)]
- feat: add accessibility hint for code block exit [[#3209](https://github.com/opencloud-eu/web/pull/3209)]
- feat(epub-reader): improve chapter resolution and progress slider UX [[#3201](https://github.com/opencloud-eu/web/pull/3201)]
- Tip tap code block tab indetation [[#3208](https://github.com/opencloud-eu/web/pull/3208)]
- feat(editor): add lowlight code blocks [[#3199](https://github.com/opencloud-eu/web/pull/3199)]
- feat: add notebook assets [[#3200](https://github.com/opencloud-eu/web/pull/3200)]
- perf: drop queued previews leaving the viewport [[#3198](https://github.com/opencloud-eu/web/pull/3198)]
- perf: dynamic tile preview dimensions [[#3192](https://github.com/opencloud-eu/web/pull/3192)]
- feat(web-pkg): move text align into toolbar submenu [[#3196](https://github.com/opencloud-eu/web/pull/3196)]
- feat(web-pkg): add text align support to tiptap-json strategy [[#3195](https://github.com/opencloud-eu/web/pull/3195)]
- feat(web-runtime): add sponsor emoji transition on hover [[#3191](https://github.com/opencloud-eu/web/pull/3191)]
- Rename extensions to apps in admin and account settings [[#3190](https://github.com/opencloud-eu/web/pull/3190)]
- perf: introduce cache for active location checks [[#3182](https://github.com/opencloud-eu/web/pull/3182)]
- feat: make space header more compact [[#3173](https://github.com/opencloud-eu/web/pull/3173)]
- perf: remove location checks from resource actions [[#3177](https://github.com/opencloud-eu/web/pull/3177)]
- Wire ocnote to tiptap-json and add Note new-file entry [[#3175](https://github.com/opencloud-eu/web/pull/3175)]
- feat: e2ee vault spaces [[#3115](https://github.com/opencloud-eu/web/pull/3115)]
- add sanitized SVG rendering in preview app [[#3144](https://github.com/opencloud-eu/web/pull/3144)]
- feat: update default space icon [[#3146](https://github.com/opencloud-eu/web/pull/3146)]
- feat: enhance preview media controls layout and migrate to bubble menu [[#3138](https://github.com/opencloud-eu/web/pull/3138)]
- feat: move bubble menu styling to design system [[#3134](https://github.com/opencloud-eu/web/pull/3134)]
- feat(web-pkg): optional unload warning for loading tasks [[#3135](https://github.com/opencloud-eu/web/pull/3135)]
- feat: add filters to favorites view [[#3087](https://github.com/opencloud-eu/web/pull/3087)]
- feat: modernize ebup reader [[#3088](https://github.com/opencloud-eu/web/pull/3088)]
- feat(yjs): collaborative editing framework [[#2785](https://github.com/opencloud-eu/web/pull/2785)]
- feat: update more resource icons [[#2898](https://github.com/opencloud-eu/web/pull/2898)]
- feat: add subscript and superscript support to text editor [[#3068](https://github.com/opencloud-eu/web/pull/3068)]
- feat: enhance text editor table functionality with custom size picker and toggle header action [[#3063](https://github.com/opencloud-eu/web/pull/3063)]
- feat: rework vault setup process [[#3031](https://github.com/opencloud-eu/web/pull/3031)]
- feat(tiptap): add insert image from cloud [[#3024](https://github.com/opencloud-eu/web/pull/3024)]
- enhance: listen on favourite events [[#3019](https://github.com/opencloud-eu/web/pull/3019)]
- feat(vault): use integrity id as passphrase verifier [[#3018](https://github.com/opencloud-eu/web/pull/3018)]
- feat(tiptap): add find and replace [[#3015](https://github.com/opencloud-eu/web/pull/3015)]
- feat(tiptap): add inline table actions toolbar [[#2997](https://github.com/opencloud-eu/web/pull/2997)]

### 🐛 Bug Fixes

- fix: improve code block visibility in dark mode [[#3213](https://github.com/opencloud-eu/web/pull/3213)]
- fix(epub-reader): select first chapter when opening EPUB for the first time [[#3212](https://github.com/opencloud-eu/web/pull/3212)]
- fix(web-pkg): improve text editor action-group consistency [[#3197](https://github.com/opencloud-eu/web/pull/3197)]
- fix(design-system): avoid duplicated SVG ids [[#3157](https://github.com/opencloud-eu/web/pull/3157)]
- Fix empty right sidebar when opening space context menu [[#3153](https://github.com/opencloud-eu/web/pull/3153)]
- fix: improve media controls layout stability [[#3145](https://github.com/opencloud-eu/web/pull/3145)]
- fix: only mark shares nav item active on shares routes [[#3148](https://github.com/opencloud-eu/web/pull/3148)]
- fix: render action buttons in move/copy dialogs [[#3147](https://github.com/opencloud-eu/web/pull/3147)]
- fix: remove delay for vault password error message [[#3140](https://github.com/opencloud-eu/web/pull/3140)]
- fix(extension-sdk): ignore module federation temp files in the dev watcher [[#3136](https://github.com/opencloud-eu/web/pull/3136)]
- fix(files): guard FileDetails against transient null resource [[#3098](https://github.com/opencloud-eu/web/pull/3098)]
- fix: make ESC app close behave like top-bar close [[#3094](https://github.com/opencloud-eu/web/pull/3094)]
- fix: add cache-buster for provided images [[#3082](https://github.com/opencloud-eu/web/pull/3082)]
- fix:  let the drop flip again after its content grew [[#3077](https://github.com/opencloud-eu/web/pull/3077)]
- fix: encode hash character in app route URLs to prevent truncation [[#3075](https://github.com/opencloud-eu/web/pull/3075)]
- fix(admin-settings): opening user sidebar panels  [[#3067](https://github.com/opencloud-eu/web/pull/3067)]
- fix: position versions loading spinner without shifting the details layout [[#3065](https://github.com/opencloud-eu/web/pull/3065)]
- correct resource id in restore file version link [[#3053](https://github.com/opencloud-eu/web/pull/3053)]
- fix: reset shift selection anchor when deselecting all files [[#3061](https://github.com/opencloud-eu/web/pull/3061)]
- fix: keep the file details panel stable while loading [[#3057](https://github.com/opencloud-eu/web/pull/3057)]
- fix: white flash on page relaod when dark theme is applied [[#3055](https://github.com/opencloud-eu/web/pull/3055)]
- fix(web-pkg): keep sidebar panels mounted while loading [[#3056](https://github.com/opencloud-eu/web/pull/3056)]
- fix(tip tap): don't show drag handle on mobile as it's not compatible [[#3052](https://github.com/opencloud-eu/web/pull/3052)]
- fix(sort): explorer-like ordering for leading-zero prefixes [[#3047](https://github.com/opencloud-eu/web/pull/3047)]
- fix (tiptap): slash menu is lacking hover state [[#3035](https://github.com/opencloud-eu/web/pull/3035)]
- fix: improve file sorting to handle duplicates with extensions correctly [[#3046](https://github.com/opencloud-eu/web/pull/3046)]
- fix: autofocus public link pasword input [[#3034](https://github.com/opencloud-eu/web/pull/3034)]
- fix(tip tap): drag handle overflows narrow editors (e.G announcement banner) [[#3030](https://github.com/opencloud-eu/web/pull/3030)]
- fix: keep slash menu open when returning to command [[#3017](https://github.com/opencloud-eu/web/pull/3017)]
- fix: prevent closing editor from slash menu [[#3020](https://github.com/opencloud-eu/web/pull/3020)]

### ✅ Tests

- test(e2e): add test to copy and move file to a new folder [[#3206](https://github.com/opencloud-eu/web/pull/3206)]
- test(e2e): fix e2ee space tests by creating ocnote instead of txt [[#3193](https://github.com/opencloud-eu/web/pull/3193)]
- test(e2e): add e2ee space tests [[#3189](https://github.com/opencloud-eu/web/pull/3189)]
- test(e2e): add test for saving file as different [[#3176](https://github.com/opencloud-eu/web/pull/3176)]
- e2e-test: yjs collaboration tests [[#3179](https://github.com/opencloud-eu/web/pull/3179)]
- e2e-test: cover favorite SSE events across tabs [[#3154](https://github.com/opencloud-eu/web/pull/3154)]
- test(e2e): add sidebar details check for shared resources [[#3116](https://github.com/opencloud-eu/web/pull/3116)]
- test(e2e): extend e2e coverage for rclone-crypt vault [[#3102](https://github.com/opencloud-eu/web/pull/3102)]
- test(e2e): add coverage for opening files with special characters [[#3099](https://github.com/opencloud-eu/web/pull/3099)]
- e2e-test/fix pagination test flaky [[#3078](https://github.com/opencloud-eu/web/pull/3078)]
- e2e-test: pagination in spaces/trashbin [[#3037](https://github.com/opencloud-eu/web/pull/3037)]
- e2e-test: announcement banner [[#2998](https://github.com/opencloud-eu/web/pull/2998)]
- fix(e2e): wait for login form after logout to avoid teardown hang [[#3022](https://github.com/opencloud-eu/web/pull/3022)]

### 📚 Documentation

- docs: add GitHub workflow guidelines to AGENTS.md [[#3121](https://github.com/opencloud-eu/web/pull/3121)]

### 📦️ Dependencies

- fix(deps): update dependency @sentry/vue to v10.71.0 [[#3219](https://github.com/opencloud-eu/web/pull/3219)]
- chore(deps): update typescript-eslint monorepo to v8.68.0 [[#3218](https://github.com/opencloud-eu/web/pull/3218)]
- chore(deps): update dependency cropperjs to v2.2.0 [[#3202](https://github.com/opencloud-eu/web/pull/3202)]
- chore(deps): update dependency highlight.js to v11.12.0 [[#3207](https://github.com/opencloud-eu/web/pull/3207)]
- chore(deps): update pnpm to v11.23.0 [[#3203](https://github.com/opencloud-eu/web/pull/3203)]
- chore(deps): update node.js to v24 [[#3092](https://github.com/opencloud-eu/web/pull/3092)]
- chore(deps): update dependency @tiptap/y-tiptap to v3.0.9 [[#3158](https://github.com/opencloud-eu/web/pull/3158)]
- chore(deps): update traefik docker tag to v3.7.11 [[#3186](https://github.com/opencloud-eu/web/pull/3186)]
- fix(deps): update dependency uuid to v14.0.2 [[#3160](https://github.com/opencloud-eu/web/pull/3160)]
- chore(deps): update dependency dompurify to v3.4.14 [[#3180](https://github.com/opencloud-eu/web/pull/3180)]
- chore(client): bump libre-graph-sdk [[#3149](https://github.com/opencloud-eu/web/pull/3149)]
- chore(client): bump libre-graph-sdk [[#3143](https://github.com/opencloud-eu/web/pull/3143)]
- chore(deps): update dependency fast-xml-parser to v5.11.0 [[#3139](https://github.com/opencloud-eu/web/pull/3139)]
- chore(deps): update pnpm to v11.22.0 [[#3137](https://github.com/opencloud-eu/web/pull/3137)]
- fix(deps): update dependency pinia to v4.0.3 [[#3096](https://github.com/opencloud-eu/web/pull/3096)]
- fix(deps): update dependency @sentry/vue to v10.70.0 [[#3071](https://github.com/opencloud-eu/web/pull/3071)]
- chore(deps): update dependency @axe-core/playwright to v4.13.0 [[#3085](https://github.com/opencloud-eu/web/pull/3085)]
- chore(deps): update typescript-eslint monorepo to v8.67.0 [[#3072](https://github.com/opencloud-eu/web/pull/3072)]
- chore(deps): update pnpm to v11.21.0 [[#3059](https://github.com/opencloud-eu/web/pull/3059)]
- chore(deps): update devdependencies (non-major) [[#3054](https://github.com/opencloud-eu/web/pull/3054)]
- chore(deps): update dependency vite to v8.2.1 [[#3049](https://github.com/opencloud-eu/web/pull/3049)]
- chore(deps): update devdependencies (non-major) [[#3048](https://github.com/opencloud-eu/web/pull/3048)]
- chore(deps): update devdependencies (non-major) to v3.5.41 [[#3043](https://github.com/opencloud-eu/web/pull/3043)]
- chore(deps): update typescript-eslint monorepo to v8.66.0 [[#3027](https://github.com/opencloud-eu/web/pull/3027)]
- chore(deps): update pnpm to v11.20.0 [[#3023](https://github.com/opencloud-eu/web/pull/3023)]
- chore(deps): update dependency dompurify to v3.4.13 [[#3026](https://github.com/opencloud-eu/web/pull/3026)]
- chore(deps): update node.js to v24.19.0 [[#3021](https://github.com/opencloud-eu/web/pull/3021)]
- chore(deps): update devdependencies (non-major) [[#2999](https://github.com/opencloud-eu/web/pull/2999)]

## [7.3.0](https://github.com/opencloud-eu/web/releases/tag/v7.3.0) - 2026-08-03

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @Svanvith, @cheneyveron, @dschmidt, @kost, @tammi-23, @tbsbdr, @v-scharf

### 🐛 Bug Fixes

- Fix pagination and items-per-page behavior in Spaces and Trash overview [[#3007](https://github.com/opencloud-eu/web/pull/3007)]
- fix: loading trash bin overview with lots of spaces [[#2986](https://github.com/opencloud-eu/web/pull/2986)]
- fix: use Inter as the default font [[#2988](https://github.com/opencloud-eu/web/pull/2988)]
- fix: reset custom props not defined by the active theme [[#2972](https://github.com/opencloud-eu/web/pull/2972)]
- fix: retry silent token renewal before logout on auth error [[#2951](https://github.com/opencloud-eu/web/pull/2951)]
- fix: loading user avatars won't get cancelled when changing route [[#2962](https://github.com/opencloud-eu/web/pull/2962)]
- fix: resolve hardcoded absolute image paths under a subpath deployment [[#2956](https://github.com/opencloud-eu/web/pull/2956)]
- fix(pdf-viewer): harden rendering of PDFs [[#2933](https://github.com/opencloud-eu/web/pull/2933)]
- fix(tiptap): prevent images from stretching while increasing size [[#2927](https://github.com/opencloud-eu/web/pull/2927)]
- fix: batch action labels with limited screen size [[#2931](https://github.com/opencloud-eu/web/pull/2931)]
- fix: admin settings icon color in dark mode [[#2911](https://github.com/opencloud-eu/web/pull/2911)]
- fix: topbar left extension point placement [[#2901](https://github.com/opencloud-eu/web/pull/2901)]
- fix: bring back space image submenu grouping [[#2880](https://github.com/opencloud-eu/web/pull/2880)]
- fix: app top bar resource name colors [[#2886](https://github.com/opencloud-eu/web/pull/2886)]
- fix: add space after password label when copying [[#2881](https://github.com/opencloud-eu/web/pull/2881)]
- Vault status indicator icon [[#2873](https://github.com/opencloud-eu/web/pull/2873)]
- fix (vault): cancel button width [[#2872](https://github.com/opencloud-eu/web/pull/2872)]

### 📈 Enhancement

- feat: rework public and permanent link resolving [[#2981](https://github.com/opencloud-eu/web/pull/2981)]
- feat (tiptap): plus menu [[#2973](https://github.com/opencloud-eu/web/pull/2973)]
- feat: add empty extensions state icon [[#2991](https://github.com/opencloud-eu/web/pull/2991)]
- feat: add announcement banner [[#2967](https://github.com/opencloud-eu/web/pull/2967)]
- perf: use pagination in sidebar user lists [[#2965](https://github.com/opencloud-eu/web/pull/2965)]
- feat: tiptap - Insert and edit Links [[#2930](https://github.com/opencloud-eu/web/pull/2930)]
- feat: expose the active theme as html[data-theme] [[#2971](https://github.com/opencloud-eu/web/pull/2971)]
- perf: improve user and groups list loading in admin-settings [[#2963](https://github.com/opencloud-eu/web/pull/2963)]
- perf: improve render times with lots of paginated items [[#2958](https://github.com/opencloud-eu/web/pull/2958)]
- feat (tiptap): move blocks [[#2950](https://github.com/opencloud-eu/web/pull/2950)]
- perf: improve folder loading times in tiles view [[#2945](https://github.com/opencloud-eu/web/pull/2945)]
- perf: improve file selection in table view [[#2940](https://github.com/opencloud-eu/web/pull/2940)]
- perf: improve file selection in tiles view [[#2939](https://github.com/opencloud-eu/web/pull/2939)]
- feat(tiptap): add Tiptap toolbar support [[#2793](https://github.com/opencloud-eu/web/pull/2793)]
- feat(tiptap): add image drag and drop [[#2926](https://github.com/opencloud-eu/web/pull/2926)]
- feat(tiptap): add image resizing [[#2924](https://github.com/opencloud-eu/web/pull/2924)]
- feat(tiptap): add zoom feature [[#2922](https://github.com/opencloud-eu/web/pull/2922)]
- feat(tiptap): add emoji menu [[#2923](https://github.com/opencloud-eu/web/pull/2923)]
- feat(admin-settings): enable name sorting for extension overview [[#2907](https://github.com/opencloud-eu/web/pull/2907)]
- feat(admin-settings): extension overview [[#2889](https://github.com/opencloud-eu/web/pull/2889)]
- feat(extension-sdk): inject package.json metadata into manifest.json [[#2894](https://github.com/opencloud-eu/web/pull/2894)]
- feat: Support registration for submenus on context menu for plugins [[#2830](https://github.com/opencloud-eu/web/pull/2830)]

### 📚 Documentation

- ci: sync e2e/README.md to docs [[#2938](https://github.com/opencloud-eu/web/pull/2938)]
- docs(e2e): add README how to run e2e tests [[#2884](https://github.com/opencloud-eu/web/pull/2884)]

### ✅ Tests

- e2e-fix: a11y flaky in webkit [[#2913](https://github.com/opencloud-eu/web/pull/2913)]
- add settings for e2e tests in vscode [[#2870](https://github.com/opencloud-eu/web/pull/2870)]

### 📦️ Dependencies

- chore(deps): update traefik docker tag to v3.7.10 [[#3000](https://github.com/opencloud-eu/web/pull/3000)]
- chore(deps): update devdependencies (non-major) [[#2990](https://github.com/opencloud-eu/web/pull/2990)]
- chore(deps): update node.js to v24.18.1 [[#2976](https://github.com/opencloud-eu/web/pull/2976)]
- chore(deps): update dependency postcss to v8.5.25 [[#2980](https://github.com/opencloud-eu/web/pull/2980)]
- chore(deps): update dependency @vueuse/core to v14.4.0 [[#2974](https://github.com/opencloud-eu/web/pull/2974)]
- chore(deps): update pnpm to v11.18.0 - autoclosed [[#2978](https://github.com/opencloud-eu/web/pull/2978)]
- fix(deps): update dependency @sentry/vue to v10.69.0 [[#2979](https://github.com/opencloud-eu/web/pull/2979)]
- chore(deps): update dependency postcss to v8.5.24 [[#2968](https://github.com/opencloud-eu/web/pull/2968)]
- chore(deps): update tiptap monorepo to v3.29.2 [[#2969](https://github.com/opencloud-eu/web/pull/2969)]
- chore(deps): update tiptap monorepo to v3.29.1 [[#2960](https://github.com/opencloud-eu/web/pull/2960)]
- chore(deps): update devdependencies (non-major) [[#2952](https://github.com/opencloud-eu/web/pull/2952)]
- chore(deps): update collabora/code docker tag to v26.04.2.4.1 [[#2920](https://github.com/opencloud-eu/web/pull/2920)]
- fix(deps): update dependency @sentry/vue to v10.68.0 [[#2953](https://github.com/opencloud-eu/web/pull/2953)]
- chore(deps): update tiptap monorepo to v3.29.0 - autoclosed [[#2954](https://github.com/opencloud-eu/web/pull/2954)]
- chore(deps): update traefik docker tag to v3.7.9 [[#2955](https://github.com/opencloud-eu/web/pull/2955)]
- chore(deps): update pnpm to v11.17.0 [[#2948](https://github.com/opencloud-eu/web/pull/2948)]
- chore(deps): update pnpm to v11.17.0 [[#2947](https://github.com/opencloud-eu/web/pull/2947)]
- chore(deps): update dependency sass to v1.101.6 [[#2946](https://github.com/opencloud-eu/web/pull/2946)]
- chore(deps): update devdependencies (non-major) [[#2943](https://github.com/opencloud-eu/web/pull/2943)]
- chore(deps): update dependency p-queue to v9.3.3 [[#2942](https://github.com/opencloud-eu/web/pull/2942)]
- chore(deps): update dependency postcss to v8.5.22 [[#2941](https://github.com/opencloud-eu/web/pull/2941)]
- chore(deps): update typescript-eslint monorepo to v8.65.0 [[#2932](https://github.com/opencloud-eu/web/pull/2932)]
- chore(deps): update dependency eslint-plugin-vue to v10.10.0 [[#2928](https://github.com/opencloud-eu/web/pull/2928)]
- chore(deps): update devdependencies (non-major) [[#2919](https://github.com/opencloud-eu/web/pull/2919)]
- chore(deps): update pnpm to v11.15.1 [[#2917](https://github.com/opencloud-eu/web/pull/2917)]
- fix(deps): update dependency @sentry/vue to v10.67.0 [[#2929](https://github.com/opencloud-eu/web/pull/2929)]
- chore(deps): update dependency p-queue to v9.3.2 [[#2934](https://github.com/opencloud-eu/web/pull/2934)]
- fix(deps): update dependency @sentry/vue to v10.66.0 [[#2912](https://github.com/opencloud-eu/web/pull/2912)]
- chore(deps): update dependency vite to v8.1.5 [[#2905](https://github.com/opencloud-eu/web/pull/2905)]
- chore(deps): update tiptap monorepo to v3.28.0 [[#2903](https://github.com/opencloud-eu/web/pull/2903)]
- chore(deps): update dependency @tailwindcss/vite to v4.3.3 [[#2908](https://github.com/opencloud-eu/web/pull/2908)]
- chore(deps): update vue monorepo to v3.5.40 [[#2910](https://github.com/opencloud-eu/web/pull/2910)]
- chore(deps): update traefik docker tag to v3.7.8 [[#2899](https://github.com/opencloud-eu/web/pull/2899)]
- chore(deps): update dependency fast-xml-parser to v5.10.1 - autoclosed [[#2904](https://github.com/opencloud-eu/web/pull/2904)]
- chore(deps): update pnpm to v11.13.1 [[#2902](https://github.com/opencloud-eu/web/pull/2902)]
- fix(deps): update dependency @pinia/testing to v2 [[#2890](https://github.com/opencloud-eu/web/pull/2890)]
- fix(deps): update dependency pinia to v4 [[#2891](https://github.com/opencloud-eu/web/pull/2891)]
- fix(deps): update dependency vue-router to v5.2.0 [[#2896](https://github.com/opencloud-eu/web/pull/2896)]
- chore(deps): update devdependencies (non-major) [[#2874](https://github.com/opencloud-eu/web/pull/2874)]
- chore(deps): update tiptap monorepo to v3.27.4 [[#2876](https://github.com/opencloud-eu/web/pull/2876)]
- fix(deps): update dependency fuse.js to v7.5.0 [[#2877](https://github.com/opencloud-eu/web/pull/2877)]
- chore(deps): update typescript-eslint monorepo to v8.64.0 - autoclosed [[#2878](https://github.com/opencloud-eu/web/pull/2878)]
- fix(deps): update dependency vitest-mock-extended to v5 [[#2879](https://github.com/opencloud-eu/web/pull/2879)]
- chore(deps): update pnpm to v11.13.0 [[#2883](https://github.com/opencloud-eu/web/pull/2883)]
- chore(deps): update dependency postcss to v8.5.18 [[#2869](https://github.com/opencloud-eu/web/pull/2869)]

## [7.2.0](https://github.com/opencloud-eu/web/releases/tag/v7.2.0) - 2026-07-13

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @cheneyveron, @dschmidt, @flash7777, @fschade, @kulmann, @neverether, @openclouders, @pbleser-oc, @tammi-23, @tbsbdr, @tralph3, @v-scharf

### 🔒 Security

- chore(deps): bump transitive axios to v1.6 [[#2640](https://github.com/opencloud-eu/web/pull/2640)]

### 🐛 Bug Fixes

- fix: batch actions space issues [[#2852](https://github.com/opencloud-eu/web/pull/2852)]
- fix: adjust vault to our overall design language [[#2865](https://github.com/opencloud-eu/web/pull/2865)]
- fix (tiptap): no content hint color on dark mode [[#2851](https://github.com/opencloud-eu/web/pull/2851)]
- fix: name sorting in files table is off when folder name contains a dot [[#2843](https://github.com/opencloud-eu/web/pull/2843)]
- fix: include registered extra props in PROPFIND request body [[#2726](https://github.com/opencloud-eu/web/pull/2726)]
- fix: Prevent Enter during IME compose in submission dialogs [[#2803](https://github.com/opencloud-eu/web/pull/2803)]
- fix: fixing mailcompose Tiptap toolbar dropdowns [[#2795](https://github.com/opencloud-eu/web/pull/2795)]
- fix: align inline search inputs & a11y [[#2775](https://github.com/opencloud-eu/web/pull/2775)]
- fix (tiptap): don't render html files via html strategy [[#2774](https://github.com/opencloud-eu/web/pull/2774)]
- fix: isolate module federation shared scope per app [[#2768](https://github.com/opencloud-eu/web/pull/2768)]
- fix: select personal account (isPersonal) instead of first in account… [[#2762](https://github.com/opencloud-eu/web/pull/2762)]
- fix: file list scroll after closing an editor [[#2752](https://github.com/opencloud-eu/web/pull/2752)]
- fix: markdown toggle source [[#2733](https://github.com/opencloud-eu/web/pull/2733)]
- fix: delete space action showing for space managers [[#2649](https://github.com/opencloud-eu/web/pull/2649)]
- fix: hide restore action in the version sidebar panel if the resource permission is missing [[#2704](https://github.com/opencloud-eu/web/pull/2704)]
- fix: reduce fields in Upload-Metadata header [[#2702](https://github.com/opencloud-eu/web/pull/2702)]
- fix: version loading on search and favorite pages [[#2676](https://github.com/opencloud-eu/web/pull/2676)]
- fix: make upload dialog collapsible so it won't overlap certain views [[#2688](https://github.com/opencloud-eu/web/pull/2688)]
- fix: after disabling and enabling space user cannot create resources/… [[#2687](https://github.com/opencloud-eu/web/pull/2687)]
- fix: don't query contacts for space members [[#2678](https://github.com/opencloud-eu/web/pull/2678)]
- fix: listing versions for share receivers [[#2667](https://github.com/opencloud-eu/web/pull/2667)]
- fix: finetune contact invite error messages [[#2669](https://github.com/opencloud-eu/web/pull/2669)]
- fix: load missing space permissions in app wrapper [[#2653](https://github.com/opencloud-eu/web/pull/2653)]
- fix: prevent loosing mailcompose state [[#2618](https://github.com/opencloud-eu/web/pull/2618)]
- fix: some logos won't be shown in top bar [[#2627](https://github.com/opencloud-eu/web/pull/2627)]

### 📈 Enhancement

- feat: LocationPickerModal allow file name suggestions [[#2829](https://github.com/opencloud-eu/web/pull/2829)]
- feat: set icon for game files [[#2856](https://github.com/opencloud-eu/web/pull/2856)]
- feat: add icon for nes files [[#2846](https://github.com/opencloud-eu/web/pull/2846)]
- feat: add sponsor link to left sidebar [[#2839](https://github.com/opencloud-eu/web/pull/2839)]
- feat: new file type icons [[#2822](https://github.com/opencloud-eu/web/pull/2822)]
- feat: adjust no content message image colors design system tokens [[#2805](https://github.com/opencloud-eu/web/pull/2805)]
- feat: remove unnecessary white spaces [[#2806](https://github.com/opencloud-eu/web/pull/2806)]
- feat: redesign app top bar [[#2797](https://github.com/opencloud-eu/web/pull/2797)]
- feat(tiptap): make heading toolbar more versatile (turn into) [[#2786](https://github.com/opencloud-eu/web/pull/2786)]
- feat: add gradient to new fab button [[#2783](https://github.com/opencloud-eu/web/pull/2783)]
- feat(tiptap): add text alignment controls [[#2778](https://github.com/opencloud-eu/web/pull/2778)]
- feat(tiptap): show colors in text color and background color actions [[#2779](https://github.com/opencloud-eu/web/pull/2779)]
- feat (tiptap): enable source mode for html files [[#2760](https://github.com/opencloud-eu/web/pull/2760)]
- feat: redesign batch actions [[#2589](https://github.com/opencloud-eu/web/pull/2589)]
- feat: add extra extensions to text editor app [[#2512](https://github.com/opencloud-eu/web/pull/2512)]
- feat: make collaboration settings app public [[#2654](https://github.com/opencloud-eu/web/pull/2654)]
-  feat: rclone-crypt folder vault [[#2639](https://github.com/opencloud-eu/web/pull/2639)]
- feat: add sse event handler for space enabled [[#2652](https://github.com/opencloud-eu/web/pull/2652)]
- feat: implement user mentions in Collabora docs [[#2601](https://github.com/opencloud-eu/web/pull/2601)]

### ✅ Tests

- e2e-test: add to favorites using batch action [[#2840](https://github.com/opencloud-eu/web/pull/2840)]
- fix(e2e): sync singular/plural wording in step tables [[#2799](https://github.com/opencloud-eu/web/pull/2799)]
- tests: use native locator.drop() [[#2798](https://github.com/opencloud-eu/web/pull/2798)]
- [full-ci] replace cucumber [[#2476](https://github.com/opencloud-eu/web/pull/2476)]
- [e2e-test] Vault test [[#2730](https://github.com/opencloud-eu/web/pull/2730)]
- e2e-test: archive uses folder name [[#2694](https://github.com/opencloud-eu/web/pull/2694)]
- e2e-test: enable-disable-delete sse event [[#2670](https://github.com/opencloud-eu/web/pull/2670)]

### 📦️ Dependencies

- fix(deps): update dependency @sentry/vue to v10.65.0 [[#2859](https://github.com/opencloud-eu/web/pull/2859)]
- chore(deps): update pnpm to v11.12.0 [[#2850](https://github.com/opencloud-eu/web/pull/2850)]
- chore(deps): update devdependencies (non-major) [[#2861](https://github.com/opencloud-eu/web/pull/2861)]
- chore(deps): update dependency @floating-ui/dom to v1.8.0 [[#2862](https://github.com/opencloud-eu/web/pull/2862)]
- chore(deps): update dependency dompurify to v3.4.12 [[#2863](https://github.com/opencloud-eu/web/pull/2863)]
- chore(deps): update dependency fast-xml-parser to v5.10.0 [[#2864](https://github.com/opencloud-eu/web/pull/2864)]
- chore(deps): update devdependencies (non-major) [[#2844](https://github.com/opencloud-eu/web/pull/2844)]
- chore(deps): update tiptap monorepo to v3.27.3 [[#2833](https://github.com/opencloud-eu/web/pull/2833)]
- chore(deps): update dependency filesize to v11.0.22 [[#2848](https://github.com/opencloud-eu/web/pull/2848)]
- chore(deps): update traefik docker tag to v3.7.7 [[#2847](https://github.com/opencloud-eu/web/pull/2847)]
- fix(deps): update dependency @sentry/vue to v10.64.0 [[#2834](https://github.com/opencloud-eu/web/pull/2834)]
- fix(deps): update dependency @casl/ability to v7.0.1 [[#2815](https://github.com/opencloud-eu/web/pull/2815)]
- chore(deps): update dependency @casl/vue to v3.0.1 [[#2813](https://github.com/opencloud-eu/web/pull/2813)]
- chore(deps): update tiptap monorepo to v3.27.2 [[#2809](https://github.com/opencloud-eu/web/pull/2809)]
- chore(deps): update typescript-eslint monorepo to v8.63.0 [[#2811](https://github.com/opencloud-eu/web/pull/2811)]
- chore(deps): update devdependencies (non-major) to v4.1.10 [[#2808](https://github.com/opencloud-eu/web/pull/2808)]
- chore(deps): update pnpm to v11.10.0 [[#2804](https://github.com/opencloud-eu/web/pull/2804)]
- chore(deps): update dependency p-queue to v9.3.1 [[#2802](https://github.com/opencloud-eu/web/pull/2802)]
- chore(deps): update dependency vite to v8.1.3 [[#2801](https://github.com/opencloud-eu/web/pull/2801)]
- chore(deps): update collabora/code docker tag to v26.04.2.1.1 [[#2790](https://github.com/opencloud-eu/web/pull/2790)]
- chore(deps): update collabora/code docker tag to v26.04.2.1.1 [[#2787](https://github.com/opencloud-eu/web/pull/2787)]
- fix(deps): update dependency @sentry/vue to v10.63.0 [[#2788](https://github.com/opencloud-eu/web/pull/2788)]
- chore(deps): update traefik docker tag to v3.7.6 [[#2784](https://github.com/opencloud-eu/web/pull/2784)]
- chore(deps): update devdependencies (non-major) [[#2781](https://github.com/opencloud-eu/web/pull/2781)]
- Update devDependencies (non-major) to v4.3.2 [[#2766](https://github.com/opencloud-eu/web/pull/2766)]
- Update typescript-eslint monorepo to v8.62.1 [[#2769](https://github.com/opencloud-eu/web/pull/2769)]
- Update dependency filesize to v11.0.19 [[#2753](https://github.com/opencloud-eu/web/pull/2753)]
- Update devDependencies (non-major) [[#2749](https://github.com/opencloud-eu/web/pull/2749)]
- Update dependency @sentry/vue to v10.62.0 [[#2754](https://github.com/opencloud-eu/web/pull/2754)]
- Update dependency @sentry/vue to v10.61.0 [[#2751](https://github.com/opencloud-eu/web/pull/2751)]
- Update vue monorepo to v3.5.39 [[#2750](https://github.com/opencloud-eu/web/pull/2750)]
- Update dependency qs to v6.15.3 [[#2747](https://github.com/opencloud-eu/web/pull/2747)]
- Update devDependencies (non-major) [[#2738](https://github.com/opencloud-eu/web/pull/2738)]
- Update devDependencies (non-major) [[#2734](https://github.com/opencloud-eu/web/pull/2734)]
- Update pnpm to v11.9.0 [[#2736](https://github.com/opencloud-eu/web/pull/2736)]
- Update tiptap monorepo to v3.27.1 [[#2717](https://github.com/opencloud-eu/web/pull/2717)]
- Update dependency focus-trap to v8 [[#2685](https://github.com/opencloud-eu/web/pull/2685)]
- Update sentry-javascript monorepo [[#2735](https://github.com/opencloud-eu/web/pull/2735)]
- Update Node.js to v24.18.0 [[#2718](https://github.com/opencloud-eu/web/pull/2718)]
- Update typescript-eslint monorepo to v8.62.0 [[#2732](https://github.com/opencloud-eu/web/pull/2732)]
- Update dependency axios to v1.18.1 [[#2731](https://github.com/opencloud-eu/web/pull/2731)]
- Update devDependencies (non-major) [[#2713](https://github.com/opencloud-eu/web/pull/2713)]
- Update dependency fast-xml-parser to v5.9.3 [[#2716](https://github.com/opencloud-eu/web/pull/2716)]
- Update dependency uuid to v14.0.1 [[#2724](https://github.com/opencloud-eu/web/pull/2724)]
- Update sentry-javascript monorepo [[#2722](https://github.com/opencloud-eu/web/pull/2722)]
- Update pnpm to v11.8.0 [[#2719](https://github.com/opencloud-eu/web/pull/2719)]
- Update dependency dompurify to v3.4.11 [SECURITY] [[#2723](https://github.com/opencloud-eu/web/pull/2723)]
- chore(deps): update devdependencies (non-major) [[#2603](https://github.com/opencloud-eu/web/pull/2603)]
- fix(deps): update dependency vue3-gettext to v4.0.1 [[#2643](https://github.com/opencloud-eu/web/pull/2643)]
- chore(deps): update dependency fast-xml-parser to v5.9.0 [[#2696](https://github.com/opencloud-eu/web/pull/2696)]
- chore(deps): update pnpm to v11.7.0 [[#2697](https://github.com/opencloud-eu/web/pull/2697)]
- chore(deps): update typescript-eslint monorepo to v8.61.1 [[#2701](https://github.com/opencloud-eu/web/pull/2701)]
- fix(deps): update sentry-javascript monorepo to v10.58.0 [[#2698](https://github.com/opencloud-eu/web/pull/2698)]
- chore(deps): update tiptap monorepo to v3.26.1 [[#2673](https://github.com/opencloud-eu/web/pull/2673)]
- chore(deps): update dependency axios to v1.18.0 [[#2689](https://github.com/opencloud-eu/web/pull/2689)]
- Update tailwindcss monorepo to v4.3.1 [[#2681](https://github.com/opencloud-eu/web/pull/2681)]
- Update traefik Docker tag to v3.7.5 [[#2666](https://github.com/opencloud-eu/web/pull/2666)]
- Update pnpm to v11.6.0 [[#2679](https://github.com/opencloud-eu/web/pull/2679)]
- Update dependency dompurify to v3.4.10 [[#2680](https://github.com/opencloud-eu/web/pull/2680)]
- chore(deps): update dependency dompurify to v3.4.9 [[#2663](https://github.com/opencloud-eu/web/pull/2663)]
- chore(deps): update pnpm to v11.5.3 [[#2665](https://github.com/opencloud-eu/web/pull/2665)]
- fix(deps): update sentry-javascript monorepo to v10.57.0 [[#2656](https://github.com/opencloud-eu/web/pull/2656)]
- chore(deps): update collabora/code docker tag to v26 [[#2645](https://github.com/opencloud-eu/web/pull/2645)]
- chore(deps): update typescript-eslint monorepo to v8.61.0 [[#2647](https://github.com/opencloud-eu/web/pull/2647)]
- chore(deps): update dependency axios to v1.17.0 [[#2644](https://github.com/opencloud-eu/web/pull/2644)]
- fix(deps): update sentry-javascript monorepo to v10.56.0 [[#2615](https://github.com/opencloud-eu/web/pull/2615)]
- fix(deps): update dependency vue-router to v5.1.0 [[#2617](https://github.com/opencloud-eu/web/pull/2617)]
- chore(deps): update tiptap monorepo to v3.26.0 [[#2620](https://github.com/opencloud-eu/web/pull/2620)]
- chore(deps): update typescript-eslint monorepo to v8.60.1 [[#2630](https://github.com/opencloud-eu/web/pull/2630)]
- chore(deps): update dependency dompurify to v3.4.8 [[#2641](https://github.com/opencloud-eu/web/pull/2641)]
- chore(deps): update traefik docker tag to v3.7.4 [[#2642](https://github.com/opencloud-eu/web/pull/2642)]
- chore(deps): update apache/tika docker tag to v3.3.1.0 [[#2607](https://github.com/opencloud-eu/web/pull/2607)]
- chore(deps): update pnpm to v11.5.2 [[#2619](https://github.com/opencloud-eu/web/pull/2619)]
- fix(deps): update dependency fuse.js to v7.4.2 [[#2623](https://github.com/opencloud-eu/web/pull/2623)]
- chore(deps): update dependency eslint-plugin-vue to v10.9.2 [[#2635](https://github.com/opencloud-eu/web/pull/2635)]

## [7.1.0](https://github.com/opencloud-eu/web/releases/tag/v7.1.0) - 2026-06-01

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @Svanvith, @dschmidt, @kulmann, @saw-jan, @tammi-23

### 🐛 Bug Fixes

- fix: help to translate text breaks settings page layout [[#2625](https://github.com/opencloud-eu/web/pull/2625)]
- fix: sse event on space delete has no effect [[#2614](https://github.com/opencloud-eu/web/pull/2614)]
- fix: prevent components from being proxied in Vue's reactivity system [[#2588](https://github.com/opencloud-eu/web/pull/2588)]
- fix: video loading inside share spaces [[#2613](https://github.com/opencloud-eu/web/pull/2613)]
- fix: legacy WebDav url [[#2577](https://github.com/opencloud-eu/web/pull/2577)]
- fix: account settings, extension names not translated [[#2595](https://github.com/opencloud-eu/web/pull/2595)]
- fix: missing undo and redo actions in plain text editor [[#2592](https://github.com/opencloud-eu/web/pull/2592)]
- fix(design-system): add id to OcSearchBar [[#2587](https://github.com/opencloud-eu/web/pull/2587)]
- fix: cleanup event listener [[#2532](https://github.com/opencloud-eu/web/pull/2532)]
- fix(editor): json rendering, plaintext serialization [[#2573](https://github.com/opencloud-eu/web/pull/2573)]
- fix: tags contextual helper text is out of viewport [[#2582](https://github.com/opencloud-eu/web/pull/2582)]
- fix: view mode not translated [[#2581](https://github.com/opencloud-eu/web/pull/2581)]
- fix: remove all folders from file drop upload queue [[#2510](https://github.com/opencloud-eu/web/pull/2510)]
- fix(editor): slash menu scroll [[#2572](https://github.com/opencloud-eu/web/pull/2572)]
- fix(public-links): rename expiry date label to expiration date [[#2575](https://github.com/opencloud-eu/web/pull/2575)]
- fix: disabled space has navigate actions [[#2569](https://github.com/opencloud-eu/web/pull/2569)]
- fix: cancel generic space folder loading  [[#2567](https://github.com/opencloud-eu/web/pull/2567)]
- fix: upload overlay wording [[#2564](https://github.com/opencloud-eu/web/pull/2564)]
- fix(client): dedupe search results [[#2555](https://github.com/opencloud-eu/web/pull/2555)]
- fix: prevent csp error logs in browser console [[#2562](https://github.com/opencloud-eu/web/pull/2562)]
- fix(design-system): silence OcDrop attr-inheritance warning storm [[#2560](https://github.com/opencloud-eu/web/pull/2560)]
- fix: empty markdown documents [[#2553](https://github.com/opencloud-eu/web/pull/2553)]
- fix: prevents unsightly line breaks [[#2546](https://github.com/opencloud-eu/web/pull/2546)]
- fix: readme.md header content won't get rendered on public link access [[#2542](https://github.com/opencloud-eu/web/pull/2542)]
- fix: upload overlay when merging folders [[#2544](https://github.com/opencloud-eu/web/pull/2544)]

### 📈 Enhancement

- feat: use embed mode for copy and move actions [[#2599](https://github.com/opencloud-eu/web/pull/2599)]

### ✅ Tests

- test(e2e): do not empty clipboard beforehand [[#2612](https://github.com/opencloud-eu/web/pull/2612)]

### 📦️ Dependencies

- fix(deps): update dependency @sentry/vue to v10.54.0 [[#2597](https://github.com/opencloud-eu/web/pull/2597)]
- chore(deps): update dependency dompurify to v3.4.7 [[#2608](https://github.com/opencloud-eu/web/pull/2608)]
- chore(deps): update pnpm to v11.4.0 [[#2609](https://github.com/opencloud-eu/web/pull/2609)]
- chore(deps): update vue monorepo to v3.5.35 [[#2606](https://github.com/opencloud-eu/web/pull/2606)]
- chore(deps): update devdependencies (non-major) [[#2583](https://github.com/opencloud-eu/web/pull/2583)]
- chore(deps): update dependency dompurify to v3.4.6 [[#2596](https://github.com/opencloud-eu/web/pull/2596)]
- chore(deps): update typescript-eslint monorepo to v8.60.0 [[#2593](https://github.com/opencloud-eu/web/pull/2593)]
- chore(deps): update tiptap monorepo to v3.23.6 [[#2586](https://github.com/opencloud-eu/web/pull/2586)]
- chore(deps): update pnpm to v11.3.0 [[#2591](https://github.com/opencloud-eu/web/pull/2591)]
- fix(deps): update dependency @casl/ability to v7 [[#2584](https://github.com/opencloud-eu/web/pull/2584)]
- chore(deps): update pnpm to v11.2.2 [[#2578](https://github.com/opencloud-eu/web/pull/2578)]
- chore(deps): update node.js to v24.16.0 [[#2576](https://github.com/opencloud-eu/web/pull/2576)]
- chore(deps): update devdependencies (non-major) to v4.1.7 [[#2570](https://github.com/opencloud-eu/web/pull/2570)]
- chore(deps): update tiptap monorepo to v3.23.5 [[#2554](https://github.com/opencloud-eu/web/pull/2554)]
- chore(deps): update devdependencies (non-major) [[#2559](https://github.com/opencloud-eu/web/pull/2559)]
- chore(deps): update pnpm to v11 [[#2538](https://github.com/opencloud-eu/web/pull/2538)]
- chore(deps): update typescript-eslint monorepo to v8.59.4 [[#2540](https://github.com/opencloud-eu/web/pull/2540)]
- chore(deps): update dependency postcss to v8.5.15 [[#2547](https://github.com/opencloud-eu/web/pull/2547)]
- chore(deps): remove dependency clean-publish [[#2537](https://github.com/opencloud-eu/web/pull/2537)]

## [7.0.1](https://github.com/opencloud-eu/web/releases/tag/v7.0.1) - 2026-05-19

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @dschmidt, @tammi-23

### ✅ Tests

- test(e2e): add expiration date indicator checks for public link and s… [[#2539](https://github.com/opencloud-eu/web/pull/2539)]
- [e2e-tests] waiting upload response [[#2494](https://github.com/opencloud-eu/web/pull/2494)]
- [e2e-tests] upload folder with different options [[#2483](https://github.com/opencloud-eu/web/pull/2483)]

### 🐛 Bug Fixes

- fix: skip upload conflict check when uploads target a non-current folder [[#2513](https://github.com/opencloud-eu/web/pull/2513)]
- fix: expiration date does not get applied when creating a new share [[#2514](https://github.com/opencloud-eu/web/pull/2514)]
- fix: secret file drop share view is cut off on mobile [[#2511](https://github.com/opencloud-eu/web/pull/2511)]
- fix: pixelated space images [[#2509](https://github.com/opencloud-eu/web/pull/2509)]
- fix: mobile bottom drawer is not setting aria attributes [[#2508](https://github.com/opencloud-eu/web/pull/2508)]
- fix: service announcement order [[#2506](https://github.com/opencloud-eu/web/pull/2506)]
- fix: left sidebar doesn't scroll [[#2502](https://github.com/opencloud-eu/web/pull/2502)]
- fix(editor): missing content [[#2501](https://github.com/opencloud-eu/web/pull/2501)]
- fix: search term overlaps filter in global search [[#2497](https://github.com/opencloud-eu/web/pull/2497)]
- fix: modal actions when creating links are missing disable during cre… [[#2498](https://github.com/opencloud-eu/web/pull/2498)]
- fix: rename icon overlaps quota column when space name is truncated [[#2493](https://github.com/opencloud-eu/web/pull/2493)]
- fix: changing username of the current user shows error after successf… [[#2499](https://github.com/opencloud-eu/web/pull/2499)]
- fix: prevent modal title actions from wrapping [[#2495](https://github.com/opencloud-eu/web/pull/2495)]
- Fix mail validation layout issue [[#2492](https://github.com/opencloud-eu/web/pull/2492)]
- fix: missing space actions in favorites and search [[#2488](https://github.com/opencloud-eu/web/pull/2488)]
- fix: FAB overlaps actions in embed mode [[#2489](https://github.com/opencloud-eu/web/pull/2489)]
- fix: checkboxes are not vertically centered in file tables [[#2491](https://github.com/opencloud-eu/web/pull/2491)]

### 📦️ Dependencies

- chore(deps): update dependency p-queue to v9.3.0 [[#2541](https://github.com/opencloud-eu/web/pull/2541)]
- fix(deps): update dependency zod to v4.4.3 [[#2536](https://github.com/opencloud-eu/web/pull/2536)]
- chore(deps): update traefik docker tag to v3.7.1 [[#2534](https://github.com/opencloud-eu/web/pull/2534)]
- chore(deps): update dependency @types/node to v25.9.0 [[#2533](https://github.com/opencloud-eu/web/pull/2533)]
- fix(deps): update dependency vue-router to v5.0.7 [[#2523](https://github.com/opencloud-eu/web/pull/2523)]
- chore(deps): update dependency axios to v1.16.1 [[#2525](https://github.com/opencloud-eu/web/pull/2525)]
- chore(deps): update dependency vue-tsc to v3.3.0 [[#2530](https://github.com/opencloud-eu/web/pull/2530)]
- fix(deps): update dependency @sentry/vue to v10.53.1 [[#2531](https://github.com/opencloud-eu/web/pull/2531)]
- chore(deps): update dependency @vueuse/core to v14.3.0 [[#2524](https://github.com/opencloud-eu/web/pull/2524)]
- chore(deps): update tiptap monorepo to v3.23.4 [[#2528](https://github.com/opencloud-eu/web/pull/2528)]
- chore(deps): update dependency vue-router to v5.0.7 [[#2518](https://github.com/opencloud-eu/web/pull/2518)]
- chore(deps): update dependency fast-xml-parser to v5.8.0 [[#2526](https://github.com/opencloud-eu/web/pull/2526)]
- chore(deps): update typescript-eslint monorepo to v8.59.3 [[#2519](https://github.com/opencloud-eu/web/pull/2519)]
- fix(deps): update dependency qs to v6.15.2 [[#2522](https://github.com/opencloud-eu/web/pull/2522)]
- chore(deps): update dependency dompurify to v3.4.5 [[#2478](https://github.com/opencloud-eu/web/pull/2478)]
- chore(deps): update dependency eslint-plugin-vue to v10.9.1 [[#2516](https://github.com/opencloud-eu/web/pull/2516)]
- chore(deps): update devdependencies (non-major) [[#2481](https://github.com/opencloud-eu/web/pull/2481)]
- chore(deps): update pnpm to v10.33.4 [[#2482](https://github.com/opencloud-eu/web/pull/2482)]

## [7.0.0](https://github.com/opencloud-eu/web/releases/tag/v7.0.0) - 2026-05-11

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @Cassolette, @JammingBen, @ScharfViktor, @kulmann, @pedropintosilva, @tammi-23

### 💥 Breaking changes

- refactor!: move downloadArchive move copy actions to web-app-files [[#2471](https://github.com/opencloud-eu/web/pull/2471)]
- refactor!: add extension point for right sidebar actions, move enable and disable sync actions to web-app-files [[#2466](https://github.com/opencloud-eu/web/pull/2466)]
- refactor!: move certain file and space actions to files app [[#2456](https://github.com/opencloud-eu/web/pull/2456)]
- feat!: tiptap integration [[#2195](https://github.com/opencloud-eu/web/pull/2195)]
- feat!: remove amd app loading [[#2405](https://github.com/opencloud-eu/web/pull/2405)]
- feat!: remove unmaintained project specific features [[#2399](https://github.com/opencloud-eu/web/pull/2399)]

### 📈 Enhancement

- feat: adds client-side search to the contact list [[#2472](https://github.com/opencloud-eu/web/pull/2472)]
- feat: handle UI_PickLink postMessage from Collabora Online [[#2435](https://github.com/opencloud-eu/web/pull/2435)]
- feat: retrieve extensions by their id [[#2468](https://github.com/opencloud-eu/web/pull/2468)]
- feat: create new contacts [[#2458](https://github.com/opencloud-eu/web/pull/2458)]
- feat(search): clear on esc keypress + misc fixes [[#2423](https://github.com/opencloud-eu/web/pull/2423)]
- perf: improve initial loading times [[#2414](https://github.com/opencloud-eu/web/pull/2414)]
- feat: show mobile sidebar and FAB on tablets in portrait mode [[#2433](https://github.com/opencloud-eu/web/pull/2433)]
- feat: redesign file input [[#2416](https://github.com/opencloud-eu/web/pull/2416)]
- feat: redesign color picker [[#2407](https://github.com/opencloud-eu/web/pull/2407)]
- feat: reduce mobile sidebar width to make it easier to dismiss [[#2410](https://github.com/opencloud-eu/web/pull/2410)]
- feat: add the ability to show critical badge to version check if CVE … [[#2397](https://github.com/opencloud-eu/web/pull/2397)]

### 🐛 Bug Fixes

- fix: prevent 'keep both' conflict handling from losing files [[#2474](https://github.com/opencloud-eu/web/pull/2474)]
- fix: context actions is using wrong extension point [[#2463](https://github.com/opencloud-eu/web/pull/2463)]
- fix: spaces view doesn't have a dedicated multipe select context menu [[#2464](https://github.com/opencloud-eu/web/pull/2464)]
- fix(extension-sdk): use posix path to support windows build [[#2404](https://github.com/opencloud-eu/web/pull/2404)]
- fix: sorting of spaces is faulty when space names contain numbers [[#2429](https://github.com/opencloud-eu/web/pull/2429)]

### ✅ Tests

- fix-flaky: safari upload test [[#2417](https://github.com/opencloud-eu/web/pull/2417)]

### 📦️ Dependencies

- chore(deps): update dependency fast-xml-parser to v5.7.3 [[#2480](https://github.com/opencloud-eu/web/pull/2480)]
- chore(deps): update dependency eslint-plugin-vue to v10.9.1 [[#2479](https://github.com/opencloud-eu/web/pull/2479)]
- chore(deps): update tiptap monorepo to v3.22.5 [[#2448](https://github.com/opencloud-eu/web/pull/2448)]
- chore(deps): update devdependencies (non-major) [[#2449](https://github.com/opencloud-eu/web/pull/2449)]
- chore(deps): update dependency vue-router to v5.0.6 [[#2451](https://github.com/opencloud-eu/web/pull/2451)]
- chore(deps): update typescript-eslint monorepo to v8.59.1 [[#2446](https://github.com/opencloud-eu/web/pull/2446)]
- chore(deps): update dependency filesize to v11.0.17 [[#2445](https://github.com/opencloud-eu/web/pull/2445)]
- chore(deps): update dependency @vue/test-utils to v2.4.9 [[#2444](https://github.com/opencloud-eu/web/pull/2444)]
- fix(deps): update dependency @sentry/vue to v10.50.0 [[#2436](https://github.com/opencloud-eu/web/pull/2436)]
- chore(deps): update dependency dompurify to v3.4.1 [[#2418](https://github.com/opencloud-eu/web/pull/2418)]
- fix(deps): update dependency axios to v1.15.2 [[#2419](https://github.com/opencloud-eu/web/pull/2419)]
- chore(deps): update dependency eslint-plugin-vue to v10.9.0 [[#2421](https://github.com/opencloud-eu/web/pull/2421)]
- chore(deps): update dependency fast-xml-parser to v5.7.2 [[#2440](https://github.com/opencloud-eu/web/pull/2440)]
- fix(deps): update dependency p-queue to v9.2.0 [[#2442](https://github.com/opencloud-eu/web/pull/2442)]
- chore(deps): update traefik docker tag to v3.6.14 [[#2431](https://github.com/opencloud-eu/web/pull/2431)]
- fix(deps): update dependency vue-router to v5.0.6 [[#2432](https://github.com/opencloud-eu/web/pull/2432)]
- chore(deps): update pnpm to v10.33.2 [[#2427](https://github.com/opencloud-eu/web/pull/2427)]
- chore(deps): update devdependencies (non-major) [[#2425](https://github.com/opencloud-eu/web/pull/2425)]
- chore(deps): update devdependencies (non-major) [[#2415](https://github.com/opencloud-eu/web/pull/2415)]
- chore(deps): update tiptap monorepo to v3.22.4 [[#2389](https://github.com/opencloud-eu/web/pull/2389)]
- chore(deps): update dependency @codemirror/view to v6.41.1 [[#2390](https://github.com/opencloud-eu/web/pull/2390)]
- chore(deps): update typescript-eslint monorepo to v8.59.0 [[#2406](https://github.com/opencloud-eu/web/pull/2406)]
- chore(deps): update devdependencies (non-major) to v4.2.3 [[#2409](https://github.com/opencloud-eu/web/pull/2409)]

## [6.2.0](https://github.com/opencloud-eu/web/releases/tag/v6.2.0) - 2026-04-20

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @FrankM64, @JammingBen, @ScharfViktor, @kulmann, @pascalwengerter, @pedropintosilva, @tammi-23, @tiran133

### 📈 Enhancement

- change: exchange icons [[#2385](https://github.com/opencloud-eu/web/pull/2385)]
-  Merge header and file info in file sidebar [[#2377](https://github.com/opencloud-eu/web/pull/2377)]
- feat: set global color-scheme [[#2379](https://github.com/opencloud-eu/web/pull/2379)]
- feat: adjust mobile nav bar [[#2372](https://github.com/opencloud-eu/web/pull/2372)]
- feat(preview): play next audio file automatically after current track… [[#2351](https://github.com/opencloud-eu/web/pull/2351)]
- feat: active state for navigation in sidebar [[#2374](https://github.com/opencloud-eu/web/pull/2374)]
- Scroll selected mail into view after reload [[#2341](https://github.com/opencloud-eu/web/pull/2341)]
- Add contact details view [[#2322](https://github.com/opencloud-eu/web/pull/2322)]
- perf: use standalone silent redirect instead of bootstrapping the app [[#2333](https://github.com/opencloud-eu/web/pull/2333)]
- feat(design-system): add support for nuxt-link [[#2318](https://github.com/opencloud-eu/web/pull/2318)]
- feat: add drop with truncated items to oc-breadcrumb [[#2309](https://github.com/opencloud-eu/web/pull/2309)]
- feat: redesign share sidebar panel [[#2293](https://github.com/opencloud-eu/web/pull/2293)]
- feat: handle UI_InsertFile postMessage from Collabora [[#2270](https://github.com/opencloud-eu/web/pull/2270)]
- feat: focus global search bar via keyboard shortcut [[#2274](https://github.com/opencloud-eu/web/pull/2274)]
- feat: redesign sidebar file/space details panel [[#2273](https://github.com/opencloud-eu/web/pull/2273)]
- feat(design-system): redesign checkbox active state [[#2266](https://github.com/opencloud-eu/web/pull/2266)]
- feat: move favorite resource indicator to resource name [[#2261](https://github.com/opencloud-eu/web/pull/2261)]
- feat: add to favorites in preview app [[#2251](https://github.com/opencloud-eu/web/pull/2251)]

### 🐛 Bug Fixes

- fix: favorites list, undo delte doesn't return item to the favorites … [[#2382](https://github.com/opencloud-eu/web/pull/2382)]
- fix: extension action 'context' category  [[#2369](https://github.com/opencloud-eu/web/pull/2369)]
- fix: prevent scroll when opening resource context menu [[#2375](https://github.com/opencloud-eu/web/pull/2375)]
- fix: mobile floating action button is too small [[#2353](https://github.com/opencloud-eu/web/pull/2353)]
- fix(runtime): optimize auth flow with expired token [[#2346](https://github.com/opencloud-eu/web/pull/2346)]
- fix(extension-sdk): add missing color roles [[#2339](https://github.com/opencloud-eu/web/pull/2339)]
- fix: optimize route change announcer [[#2328](https://github.com/opencloud-eu/web/pull/2328)]
- fix: prevent accidental space reset on public links [[#2319](https://github.com/opencloud-eu/web/pull/2319)]
- fix: markdown editor: incorrect rendering of unordered lists [[#2315](https://github.com/opencloud-eu/web/pull/2315)]
- Fix: #2262 accesssToken tripe S event [[#2271](https://github.com/opencloud-eu/web/pull/2271)]
- fix: preview app doesn't show video and mp3 meta data preview in phot… [[#2302](https://github.com/opencloud-eu/web/pull/2302)]
- fix(extension-sdk): do not run federation plugin in test mode [[#2291](https://github.com/opencloud-eu/web/pull/2291)]
- fix: v-oc-tooltip not reactive [[#2255](https://github.com/opencloud-eu/web/pull/2255)]

### ✅ Tests

- e2e-tests: favorites [[#2370](https://github.com/opencloud-eu/web/pull/2370)]

### 📦️ Dependencies

- fix(deps): update dependency @casl/ability to v6.8.1 [[#2396](https://github.com/opencloud-eu/web/pull/2396)]
- fix(deps): update dependency axios to v1.15.1 [[#2392](https://github.com/opencloud-eu/web/pull/2392)]
- chore(deps): update dependency filesize to v11.0.16 [[#2395](https://github.com/opencloud-eu/web/pull/2395)]
- chore(deps): update dependency fast-xml-parser to v5.7.1 [[#2388](https://github.com/opencloud-eu/web/pull/2388)]
- fix(deps): update dependency @sentry/vue to v10.49.0 [[#2381](https://github.com/opencloud-eu/web/pull/2381)]
- chore(deps): update node.js to v24.15.0 [[#2380](https://github.com/opencloud-eu/web/pull/2380)]
- chore(deps): update devdependencies (non-major) - autoclosed [[#2387](https://github.com/opencloud-eu/web/pull/2387)]
- fix(deps): update dependency uuid to v14 [[#2393](https://github.com/opencloud-eu/web/pull/2393)]
- chore(deps): update devdependencies (non-major) [[#2378](https://github.com/opencloud-eu/web/pull/2378)]
- chore(deps): update dependency @cucumber/cucumber to v12.8.1 [[#2362](https://github.com/opencloud-eu/web/pull/2362)]
- chore(deps): update dependency fast-xml-parser to v5.6.0 [[#2373](https://github.com/opencloud-eu/web/pull/2373)]
- chore(deps): update dependency dompurify to v3.4.0 [[#2363](https://github.com/opencloud-eu/web/pull/2363)]
- chore(deps): update typescript-eslint monorepo to v8.58.2 [[#2360](https://github.com/opencloud-eu/web/pull/2360)]
- chore(deps): update devdependencies (non-major) [[#2358](https://github.com/opencloud-eu/web/pull/2358)]
- chore(deps): update tiptap monorepo to v3.22.3 [[#2320](https://github.com/opencloud-eu/web/pull/2320)]
- chore(deps): update dependency globals to v17.5.0 [[#2352](https://github.com/opencloud-eu/web/pull/2352)]
- chore(deps): update dependency fast-xml-parser to v5.5.12 [[#2354](https://github.com/opencloud-eu/web/pull/2354)]
- chore(deps): update devdependencies (non-major) [[#2350](https://github.com/opencloud-eu/web/pull/2350)]
- chore(deps): update dependency @types/node to v25.6.0 [[#2338](https://github.com/opencloud-eu/web/pull/2338)]
- fix(deps): update dependency @unhead/vue to v3 [[#2337](https://github.com/opencloud-eu/web/pull/2337)]
- fix(deps): update dependency @sentry/vue to v10.48.0 [[#2336](https://github.com/opencloud-eu/web/pull/2336)]
- fix(deps): update dependency qs to v6.15.1 [[#2327](https://github.com/opencloud-eu/web/pull/2327)]
- chore(deps): update devdependencies (non-major) [[#2331](https://github.com/opencloud-eu/web/pull/2331)]
- chore(deps): update dependency fast-xml-parser to v5.5.11 [[#2324](https://github.com/opencloud-eu/web/pull/2324)]
- fix(deps): update dependency axios to v1.15.0 [[#2330](https://github.com/opencloud-eu/web/pull/2330)]
- chore(deps): update devdependencies (non-major) [[#2325](https://github.com/opencloud-eu/web/pull/2325)]
- chore(deps): update traefik docker tag to v3.6.13 [[#2316](https://github.com/opencloud-eu/web/pull/2316)]
- chore(deps): update typescript-eslint monorepo to v8.58.1 [[#2317](https://github.com/opencloud-eu/web/pull/2317)]
- chore(deps): update devdependencies (non-major) [[#2313](https://github.com/opencloud-eu/web/pull/2313)]
- chore(deps): update devdependencies (non-major) [[#2307](https://github.com/opencloud-eu/web/pull/2307)]
- fix(deps): update dependency p-queue to v9.1.2 [[#2308](https://github.com/opencloud-eu/web/pull/2308)]
- fix(deps): update dependency typescript to v6 [[#2204](https://github.com/opencloud-eu/web/pull/2204)]
- chore(deps): update dependency @unhead/vue to v2.1.13 [[#2303](https://github.com/opencloud-eu/web/pull/2303)]
- fix(deps): update dependency fuse.js to v7.3.0 [[#2297](https://github.com/opencloud-eu/web/pull/2297)]
- chore(deps): update tiptap monorepo to v3.22.2 [[#2285](https://github.com/opencloud-eu/web/pull/2285)]
- chore(deps): update dependency @panzoom/panzoom to v4.6.2 [[#2295](https://github.com/opencloud-eu/web/pull/2295)]
- chore(deps): update dependency fast-xml-parser to v5.5.10 [[#2299](https://github.com/opencloud-eu/web/pull/2299)]
- chore(deps): update dependency md-editor-v3 to v6.4.2 [[#2304](https://github.com/opencloud-eu/web/pull/2304)]
- chore(deps): update devdependencies (non-major) [[#2294](https://github.com/opencloud-eu/web/pull/2294)]
- fix(deps): update dependency vitest-mock-extended to v4 [[#2306](https://github.com/opencloud-eu/web/pull/2306)]
- chore(deps): update dependency vite to v8.0.5 [security] [[#2305](https://github.com/opencloud-eu/web/pull/2305)]
- chore(deps): update dependency vitest-mock-extended to v3.1.1 [[#2289](https://github.com/opencloud-eu/web/pull/2289)]
- fix(deps): update dependency lodash-es to v4.18.1 [security] [[#2282](https://github.com/opencloud-eu/web/pull/2282)]
- chore(deps): update tiptap monorepo to v3.22.0 [[#2248](https://github.com/opencloud-eu/web/pull/2248)]
- chore(deps): update dependency @playwright/test to v1.59.1 [[#2277](https://github.com/opencloud-eu/web/pull/2277)]
- fix(deps): update dependency p-queue to v9.1.1 [[#2278](https://github.com/opencloud-eu/web/pull/2278)]
- chore(deps): update dependency @codemirror/view to v6.41.0 [[#2275](https://github.com/opencloud-eu/web/pull/2275)]
- chore(deps): update devdependencies (non-major) [[#2268](https://github.com/opencloud-eu/web/pull/2268)]
- fix(deps): update dependency @sentry/vue to v10.47.0 [[#2269](https://github.com/opencloud-eu/web/pull/2269)]
- chore(deps): update dependency filesize to v11.0.15 [[#2223](https://github.com/opencloud-eu/web/pull/2223)]
- fix(deps): update dependency axios to v1.14.0 [[#2250](https://github.com/opencloud-eu/web/pull/2250)]
- chore(deps): update dependency @module-federation/vite to v1.13.6 [[#2264](https://github.com/opencloud-eu/web/pull/2264)]
- chore(deps): update typescript-eslint monorepo to v8.58.0 [[#2265](https://github.com/opencloud-eu/web/pull/2265)]
- chore(deps): update devdependencies (non-major) [[#2257](https://github.com/opencloud-eu/web/pull/2257)]

## [6.1.0](https://github.com/opencloud-eu/web/releases/tag/v6.1.0) - 2026-03-30

### ⚠️ Deprecation

- The AMD format for external apps is now deprecated. External apps need to be built with the latest `extension-sdk` to use the new ESM format. Support for the AMD format will be removed in an upcoming version. [[#2213](https://github.com/opencloud-eu/web/pull/2213)]

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @dschmidt, @kulmann, @pascalwengerter, @saw-jan, @smoothscholar, @tammi-23

### 🐛 Bug Fixes

- fix: remove search limit from favorites request [[#2245](https://github.com/opencloud-eu/web/pull/2245)]
- fix: add missing breadcrumb in favorites view [[#2243](https://github.com/opencloud-eu/web/pull/2243)]
- fix: idp logout on network errors [[#2230](https://github.com/opencloud-eu/web/pull/2230)]
- fix: breadcrumb in admin settings info section not clickable [[#2237](https://github.com/opencloud-eu/web/pull/2237)]
- fix: metadataUrl in user manager [[#2239](https://github.com/opencloud-eu/web/pull/2239)]
- fix: remove redundant header in admin settings info section [[#2236](https://github.com/opencloud-eu/web/pull/2236)]
- fix: admin settings user avatar take too much space and divergend fro… [[#2222](https://github.com/opencloud-eu/web/pull/2222)]
- Fix password modal can be confirmed even if the password is empty [[#2219](https://github.com/opencloud-eu/web/pull/2219)]
- fix: context menu does not close when favorite item [[#2212](https://github.com/opencloud-eu/web/pull/2212)]
- fix: preserve query params on public link redirect [[#2199](https://github.com/opencloud-eu/web/pull/2199)]
- fix: version check in conjunction with dev docker image leads to left… [[#2156](https://github.com/opencloud-eu/web/pull/2156)]
- fix: sidebar top margin too low when no FAB is present [[#2147](https://github.com/opencloud-eu/web/pull/2147)]
- fix: files with name e.G. .space won't be shown when 'show file extens… [[#2149](https://github.com/opencloud-eu/web/pull/2149)]
- fix: account settings on mobile view [[#2148](https://github.com/opencloud-eu/web/pull/2148)]
- fix: app top bar gets removed, even if unsaved changes modal appears [[#2141](https://github.com/opencloud-eu/web/pull/2141)]
- fix: oc-drop a11y and overflow issues [[#2100](https://github.com/opencloud-eu/web/pull/2100)]
- fix: search bar disappears when entering account preferences [[#2122](https://github.com/opencloud-eu/web/pull/2122)]
- fix: bring back disabled space indicator in tiles view [[#2110](https://github.com/opencloud-eu/web/pull/2110)]
- fix: focus ring for upload buttons [[#2111](https://github.com/opencloud-eu/web/pull/2111)]

### 📈 Enhancement

- feat: add openFilesInNewTab config option [[#2218](https://github.com/opencloud-eu/web/pull/2218)]
- feat: auto-register extension dev servers with host [[#2220](https://github.com/opencloud-eu/web/pull/2220)]
- feat: add logo to admin settings info section [[#2228](https://github.com/opencloud-eu/web/pull/2228)]
- feat: add module federation support for external apps [[#2213](https://github.com/opencloud-eu/web/pull/2213)]
- feat: add empty state icon for favorites [[#2211](https://github.com/opencloud-eu/web/pull/2211)]
- Use favorites from graph api [[#2171](https://github.com/opencloud-eu/web/pull/2171)]
- Implement sending a draft  [[#2193](https://github.com/opencloud-eu/web/pull/2193)]
- Feat/1959 [[#2125](https://github.com/opencloud-eu/web/pull/2125)]
- feat: contacts support full name and name components [[#2187](https://github.com/opencloud-eu/web/pull/2187)]
- feat: add contacts app skeleton [[#2155](https://github.com/opencloud-eu/web/pull/2155)]
- feat: small UI improvements/fixes [[#2177](https://github.com/opencloud-eu/web/pull/2177)]
- feat: add no content images for mail app [[#2165](https://github.com/opencloud-eu/web/pull/2165)]
- feat: webfinger oidc discovery [[#2152](https://github.com/opencloud-eu/web/pull/2152)]
- Added draft state handling [[#1956](https://github.com/opencloud-eu/web/pull/1956)]
- feat: use oc colors in collabora [[#2144](https://github.com/opencloud-eu/web/pull/2144)]
- feat: polish input fields [[#2127](https://github.com/opencloud-eu/web/pull/2127)]
- feat(runtime): add dynamic extension points for sidebar-nav [[#2134](https://github.com/opencloud-eu/web/pull/2134)]
- feat: polish drop menus [[#2133](https://github.com/opencloud-eu/web/pull/2133)]
- feat: polish filters [[#2124](https://github.com/opencloud-eu/web/pull/2124)]
- feat: polish shares page [[#2116](https://github.com/opencloud-eu/web/pull/2116)]
- feat: polish left sidebar [[#2118](https://github.com/opencloud-eu/web/pull/2118)]
- feat: polish space enabled/disabled status indicators [[#2113](https://github.com/opencloud-eu/web/pull/2113)]
- feat: show icon of the current view mode in view mode switch [[#2105](https://github.com/opencloud-eu/web/pull/2105)]

### ✅ Tests

- [full-ci] test(e2e): fix share type label check [[#2191](https://github.com/opencloud-eu/web/pull/2191)]
- [with-tracing] fix: e2e-test public deletes folders [[#2130](https://github.com/opencloud-eu/web/pull/2130)]

### 📦️ Dependencies

- chore(deps): update tiptap monorepo to v3.20.6 [[#2214](https://github.com/opencloud-eu/web/pull/2214)]
- chore(deps): update dependency happy-dom to v20.8.9 [[#2242](https://github.com/opencloud-eu/web/pull/2242)]
- chore(deps): update pnpm to v10.33.0 [[#2215](https://github.com/opencloud-eu/web/pull/2215)]
- chore(deps): update node.js to v24.14.1 [[#2216](https://github.com/opencloud-eu/web/pull/2216)]
- chore(deps): update devdependencies (non-major) [[#2217](https://github.com/opencloud-eu/web/pull/2217)]
- fix(deps): update dependency @sentry/vue to v10.46.0 [[#2225](https://github.com/opencloud-eu/web/pull/2225)]
- chore(deps): update traefik docker tag to v3.6.12 [[#2240](https://github.com/opencloud-eu/web/pull/2240)]
- chore(deps): update dependency happy-dom to v20.8.8 [security] [[#2241](https://github.com/opencloud-eu/web/pull/2241)]
- Dependency bumps across packages [[#2233](https://github.com/opencloud-eu/web/pull/2233)]
- chore(deps): update typescript-eslint monorepo to v8.57.2 [[#2206](https://github.com/opencloud-eu/web/pull/2206)]
- chore(deps): update dependency fast-xml-parser to v5.5.9 [[#2203](https://github.com/opencloud-eu/web/pull/2203)]
- chore(deps): update devdependencies (non-major) [[#2196](https://github.com/opencloud-eu/web/pull/2196)]
- chore(deps): update apache/tika docker tag to v3.3.0.0 [[#2207](https://github.com/opencloud-eu/web/pull/2207)]
- chore(deps): update pnpm to v10.32.1 [[#1875](https://github.com/opencloud-eu/web/pull/1875)]
- chore(deps): update dependency vite-plugin-static-copy to v4 [[#2198](https://github.com/opencloud-eu/web/pull/2198)]
- chore(deps): update dependency fast-xml-parser to v5.5.8 [[#2182](https://github.com/opencloud-eu/web/pull/2182)]
- chore(deps): update dependency md-editor-v3 to v6.4.1 [[#2197](https://github.com/opencloud-eu/web/pull/2197)]
- fix(deps): update dependency vue-router to v5.0.4 [[#2186](https://github.com/opencloud-eu/web/pull/2186)]
- fix(deps): update dependency @sentry/vue to v10.45.0 [[#2181](https://github.com/opencloud-eu/web/pull/2181)]
- chore(deps): update dependency fast-xml-parser to v5.5.7 [security] [[#2190](https://github.com/opencloud-eu/web/pull/2190)]
- chore(deps): update traefik docker tag to v3.6.11 [[#2189](https://github.com/opencloud-eu/web/pull/2189)]
- chore(deps): update tiptap monorepo to v3.20.4 [[#2151](https://github.com/opencloud-eu/web/pull/2151)]
- chore(deps): update devdependencies (non-major) [[#2150](https://github.com/opencloud-eu/web/pull/2150)]
- fix(deps): update dependency @sentry/vue to v10.44.0 [[#2168](https://github.com/opencloud-eu/web/pull/2168)]
- chore(deps): update typescript-eslint monorepo to v8.57.1 [[#2154](https://github.com/opencloud-eu/web/pull/2154)]
- chore(deps): update dependency fast-xml-parser to v5.5.6 [[#2145](https://github.com/opencloud-eu/web/pull/2145)]
- chore(deps): update dependency vite-plugin-static-copy to v3.3.0 [[#2142](https://github.com/opencloud-eu/web/pull/2142)]
- chore(deps): update dependency @codemirror/view to v6.40.0 [[#2131](https://github.com/opencloud-eu/web/pull/2131)]
- chore(deps): update dependency fast-xml-parser to v5.5.4 [[#2140](https://github.com/opencloud-eu/web/pull/2140)]
- chore(deps): update devdependencies (non-major) [[#2138](https://github.com/opencloud-eu/web/pull/2138)]
- chore(deps): update dependency fast-xml-parser to v5.5.3 [[#2121](https://github.com/opencloud-eu/web/pull/2121)]
- chore(deps): update dependency dompurify to v3.3.3 [[#2092](https://github.com/opencloud-eu/web/pull/2092)]
- chore(deps): update typescript-eslint monorepo to v8.57.0 [[#2112](https://github.com/opencloud-eu/web/pull/2112)]
- fix(deps): update dependency @sentry/vue to v10.43.0 [[#2119](https://github.com/opencloud-eu/web/pull/2119)]
- chore(deps): update dependency @codemirror/view to v6.39.17 [[#2115](https://github.com/opencloud-eu/web/pull/2115)]
- chore(deps): update devdependencies (non-major) [[#2103](https://github.com/opencloud-eu/web/pull/2103)]
- chore(deps): update traefik docker tag to v3.6.10 [[#2102](https://github.com/opencloud-eu/web/pull/2102)]
- chore(deps): update tiptap monorepo to v3.20.1 [[#2101](https://github.com/opencloud-eu/web/pull/2101)]

## [6.0.0](https://github.com/opencloud-eu/web/releases/tag/v6.0.0) - 2026-03-09

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @MahdiBaghbani, @ScharfViktor, @dschmidt, @flimmy, @kulmann, @saw-jan

### 💥 Breaking changes

- feat!: remove deprecations for v6.0.0 [[#2093](https://github.com/opencloud-eu/web/pull/2093)]
- refactor!: floating UI [[#1998](https://github.com/opencloud-eu/web/pull/1998)]
- refactor!: port vue-portal to teleport or extension system [[#2015](https://github.com/opencloud-eu/web/pull/2015)]
- refactor!: mobile nav to web-pkg [[#2007](https://github.com/opencloud-eu/web/pull/2007)]

### 🔒 Security

- chore(deps): fix current security alerts [[#2040](https://github.com/opencloud-eu/web/pull/2040)]

### 📈 Enhancement

- feat: use proper size-5 class for medium sized icons  [[#2066](https://github.com/opencloud-eu/web/pull/2066)]
- feat: increase topbar height [[#2070](https://github.com/opencloud-eu/web/pull/2070)]
- Improve empty state icons [[#2094](https://github.com/opencloud-eu/web/pull/2094)]
- feat: ease use of floating action button extension [[#2090](https://github.com/opencloud-eu/web/pull/2090)]
- feat: add polished icons for no content message [[#2033](https://github.com/opencloud-eu/web/pull/2033)]
- feat: add fab to admin settings and spaces overview [[#2025](https://github.com/opencloud-eu/web/pull/2025)]
- feat(ocm): implement WAYF page and enhance invitation workflow [[#1486](https://github.com/opencloud-eu/web/pull/1486)]
- feat: modernize surface colors [[#2023](https://github.com/opencloud-eu/web/pull/2023)]
- feat: create or upload floating action button [[#1997](https://github.com/opencloud-eu/web/pull/1997)]
- feat: eleminate collapsed state of left side bar [[#1993](https://github.com/opencloud-eu/web/pull/1993)]
- feat: unifiy create and upload button [[#1989](https://github.com/opencloud-eu/web/pull/1989)]

### 🐛 Bug Fixes

- fix: don't show 'new' button in secret file drop [[#2086](https://github.com/opencloud-eu/web/pull/2086)]
- Fix broken link to web docs [[#2080](https://github.com/opencloud-eu/web/pull/2080)]
- fix: admin settings layout [[#2062](https://github.com/opencloud-eu/web/pull/2062)]
- fix: backchannel logout react to sid [[#1969](https://github.com/opencloud-eu/web/pull/1969)]
- fix: broken AvatarImage usages [[#2042](https://github.com/opencloud-eu/web/pull/2042)]
- fix(files): prevent selection reset during keyboard navigation [[#2044](https://github.com/opencloud-eu/web/pull/2044)]
- fix: visual active state in preview app (photo roll) [[#2029](https://github.com/opencloud-eu/web/pull/2029)]
- fix: prevent 'New'-button flicker when navigating [[#2026](https://github.com/opencloud-eu/web/pull/2026)]
- fix(web-runtime): cache embed query params across config reloads [[#1977](https://github.com/opencloud-eu/web/pull/1977)]
- fix(web-pkg): guard against missing routes in getEditorRoute [[#1975](https://github.com/opencloud-eu/web/pull/1975)]

### ✅ Tests

- keycloak tests [[#2064](https://github.com/opencloud-eu/web/pull/2064)]
- test(e2e): increase timeout for large file upload step [[#2067](https://github.com/opencloud-eu/web/pull/2067)]
- update keycloak version [[#2051](https://github.com/opencloud-eu/web/pull/2051)]
- [full-ci] test: fix ocm invite token parsing [[#2049](https://github.com/opencloud-eu/web/pull/2049)]

### 📦️ Dependencies

- chore(deps): update dependency eslint to v10 [[#1945](https://github.com/opencloud-eu/web/pull/1945)]
- chore(deps): update dependency md-editor-v3 to v6.4.0 [[#2072](https://github.com/opencloud-eu/web/pull/2072)]
- chore(deps): update devdependencies (non-major) [[#2057](https://github.com/opencloud-eu/web/pull/2057)]
- fix(deps): update dependency @sentry/vue to v10.42.0 - autoclosed [[#2052](https://github.com/opencloud-eu/web/pull/2052)]
- chore(deps): update dependency fast-xml-parser to v5.4.2 [[#2059](https://github.com/opencloud-eu/web/pull/2059)]
- chore(deps): update dependency @floating-ui/dom to v1.7.6 [[#2065](https://github.com/opencloud-eu/web/pull/2065)]
- chore(deps): update dependency dompurify to v3.3.2 [security] [[#2095](https://github.com/opencloud-eu/web/pull/2095)]
- chore(deps): update dependency ejs to v5 [[#2096](https://github.com/opencloud-eu/web/pull/2096)]
- chore(deps): update dependency @codemirror/view to v6.39.16 [[#2050](https://github.com/opencloud-eu/web/pull/2050)]
- chore(deps): update dependency globals to v17.4.0 [[#2048](https://github.com/opencloud-eu/web/pull/2048)]
- chore(deps): update dependency @cucumber/messages to v32.2.0 [[#2047](https://github.com/opencloud-eu/web/pull/2047)]
- fix(deps): update dependency axios to v1.13.6 [[#2046](https://github.com/opencloud-eu/web/pull/2046)]
- chore(deps): update dependency @cucumber/messages to v32.1.0 [[#2043](https://github.com/opencloud-eu/web/pull/2043)]
- chore(deps): update tiptap monorepo to v3.20.0 [[#1999](https://github.com/opencloud-eu/web/pull/1999)]
- chore(deps): update dependency simple-git to v3.32.3 [[#2039](https://github.com/opencloud-eu/web/pull/2039)]
- chore(deps): update devdependencies (non-major) [[#2030](https://github.com/opencloud-eu/web/pull/2030)]
- fix(deps): update dependency @sentry/vue to v10.40.0 [[#2036](https://github.com/opencloud-eu/web/pull/2036)]
- chore(deps): update dependency fast-xml-parser to v5.4.1 [[#2037](https://github.com/opencloud-eu/web/pull/2037)]
- chore(deps): update vue monorepo to v3.5.29 [[#2034](https://github.com/opencloud-eu/web/pull/2034)]
- chore(deps): update node.js to v24.14.0 [[#2035](https://github.com/opencloud-eu/web/pull/2035)]
- chore(deps): update typescript-eslint monorepo to v8.56.1 [[#2031](https://github.com/opencloud-eu/web/pull/2031)]
- chore(deps): update traefik docker tag to v3.6.9 [[#2032](https://github.com/opencloud-eu/web/pull/2032)]
- chore(deps): update dependency @codemirror/view to v6.39.15 [[#2016](https://github.com/opencloud-eu/web/pull/2016)]
- fix(deps): update dependency vue-router to v5.0.3 [[#2013](https://github.com/opencloud-eu/web/pull/2013)]
- chore(deps): update dependency fast-xml-parser to v5.3.7 [[#2014](https://github.com/opencloud-eu/web/pull/2014)]
- chore(deps): update devdependencies (non-major) [[#1996](https://github.com/opencloud-eu/web/pull/1996)]
- chore(deps): update dependency rollup-plugin-visualizer to v7 [[#2024](https://github.com/opencloud-eu/web/pull/2024)]
- chore: adjust dev docker app-registry [[#1995](https://github.com/opencloud-eu/web/pull/1995)]
- chore: adjust dev docker app-registry [[#1994](https://github.com/opencloud-eu/web/pull/1994)]
- chore(deps): update typescript-eslint monorepo to v8.56.0 [[#1955](https://github.com/opencloud-eu/web/pull/1955)]
- chore(deps): update devdependencies (non-major) [[#1962](https://github.com/opencloud-eu/web/pull/1962)]
- fix(deps): update dependency qs to v6.15.0 [[#1968](https://github.com/opencloud-eu/web/pull/1968)]
- chore(deps): update dependency eslint-plugin-vuejs-accessibility to v2.5.0 [[#1976](https://github.com/opencloud-eu/web/pull/1976)]
- fix(deps): update dependency @sentry/vue to v10.39.0 [[#1988](https://github.com/opencloud-eu/web/pull/1988)]
- chore(deps): update dependency fast-xml-parser to v5.3.6 [[#1979](https://github.com/opencloud-eu/web/pull/1979)]
- chore(deps): update dependency @codemirror/view to v6.39.14 [[#1970](https://github.com/opencloud-eu/web/pull/1970)]
- chore(deps): update traefik docker tag to v3.6.8 [[#1967](https://github.com/opencloud-eu/web/pull/1967)]
- chore(deps): update node.js to v24.13.1 [[#1961](https://github.com/opencloud-eu/web/pull/1961)]
- chore(deps): update dependency eslint-plugin-vue to v10.8.0 [[#1980](https://github.com/opencloud-eu/web/pull/1980)]
- chore(deps): update dependency eslint-plugin-n to v17.24.0 [[#1982](https://github.com/opencloud-eu/web/pull/1982)]

## [5.1.0](https://github.com/opencloud-eu/web/releases/tag/v5.1.0) - 2026-02-16

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @kulmann, @saw-jan, @tammi-23

### 🔒 Security

- chore(deps): bump markdown-it to v4.1.1 [security] [[#1983](https://github.com/opencloud-eu/web/pull/1983)]

### ✅ Tests

- [full-ci] test: enable lock assertion test steps [[#1966](https://github.com/opencloud-eu/web/pull/1966)]
- [full-ci]test: harden flaky web e2e tests [[#1937](https://github.com/opencloud-eu/web/pull/1937)]
- [full-ci] test(e2e): fix flaky e2e tests [[#1886](https://github.com/opencloud-eu/web/pull/1886)]
- test(e2e): fix flaky upload and sharing tests [[#1879](https://github.com/opencloud-eu/web/pull/1879)]
- delete transitionend check [[#1872](https://github.com/opencloud-eu/web/pull/1872)]

### 🐛 Bug Fixes

- fix: don't show non applicable items in the app drawer if the user is not logged in [[#1952](https://github.com/opencloud-eu/web/pull/1952)]
- fix: align preview app media controls for mobile screens [[#1949](https://github.com/opencloud-eu/web/pull/1949)]
- fix: preview thumbnail in the right sidebar doesn't refresh after fil… [[#1941](https://github.com/opencloud-eu/web/pull/1941)]
- fix: error message on 425 error when creating space from resource [[#1940](https://github.com/opencloud-eu/web/pull/1940)]
- fix: disabled space selection and space keyboard navigation [[#1939](https://github.com/opencloud-eu/web/pull/1939)]
- fix: download via batch actions when single file is selected in searc… [[#1934](https://github.com/opencloud-eu/web/pull/1934)]
- fix: don't show parent folder doesn't exist error, on 412 server error [[#1915](https://github.com/opencloud-eu/web/pull/1915)]
- fix: admin settings edition visual representation [[#1903](https://github.com/opencloud-eu/web/pull/1903)]
- fix: fallback icon for folders with extension [[#1889](https://github.com/opencloud-eu/web/pull/1889)]
- fix: update server request might be cached [[#1880](https://github.com/opencloud-eu/web/pull/1880)]

### 📈 Enhancement

- feat: only download file when there is no app is available, when user… [[#1938](https://github.com/opencloud-eu/web/pull/1938)]
- feat: only request photo roll thumbnails, when item is in viewport [[#1927](https://github.com/opencloud-eu/web/pull/1927)]
- feat: adjust preview app loading [[#1921](https://github.com/opencloud-eu/web/pull/1921)]
- feat: make account page width responsive to screen size [[#1908](https://github.com/opencloud-eu/web/pull/1908)]
- feat: apply preview app image sorting from query params [[#1900](https://github.com/opencloud-eu/web/pull/1900)]
- feat: move right sidebar to bottom drawer on mobile [[#1874](https://github.com/opencloud-eu/web/pull/1874)]
- Feat/1479 Add attachments when writing emails [[#1873](https://github.com/opencloud-eu/web/pull/1873)]
- Issues/1478 integrate tiptap for writing emails [[#1831](https://github.com/opencloud-eu/web/pull/1831)]

### 📦️ Dependencies

- fix(deps): update dependency qs to v6.14.2 [security] [[#1981](https://github.com/opencloud-eu/web/pull/1981)]
- chore(deps): update dependency eslint-plugin-unused-imports to v4.4.1 - autoclosed [[#1953](https://github.com/opencloud-eu/web/pull/1953)]
- chore(deps): update dependency @vueuse/core to v14.2.1 [[#1958](https://github.com/opencloud-eu/web/pull/1958)]
- chore(deps): update devdependencies (non-major) [[#1957](https://github.com/opencloud-eu/web/pull/1957)]
- chore(deps): update dependency @vue/compiler-dom to v3.5.28 [[#1950](https://github.com/opencloud-eu/web/pull/1950)]
- chore(deps): update dependency @codemirror/view to v6.39.13 [[#1907](https://github.com/opencloud-eu/web/pull/1907)]
- fix(deps): update dependency axios to v1.13.5 [[#1948](https://github.com/opencloud-eu/web/pull/1948)]
- chore(deps): update dependency fast-xml-parser to v5.3.5 [[#1947](https://github.com/opencloud-eu/web/pull/1947)]
- chore(deps): update devdependencies (non-major) [[#1943](https://github.com/opencloud-eu/web/pull/1943)]
- chore(deps): update dependency webdav to v5.9.0 [[#1933](https://github.com/opencloud-eu/web/pull/1933)]
- chore(deps): update tiptap monorepo to v3.19.0 [[#1926](https://github.com/opencloud-eu/web/pull/1926)]
- chore(deps): update devdependencies (non-major) [[#1925](https://github.com/opencloud-eu/web/pull/1925)]
- fix(deps): update dependency @uppy/tus to v5.1.1 [[#1924](https://github.com/opencloud-eu/web/pull/1924)]
- chore(deps): update dependency happy-dom to v20.5.0 [[#1923](https://github.com/opencloud-eu/web/pull/1923)]
- chore(deps): update dependency @cucumber/pretty-formatter to v3 [[#1911](https://github.com/opencloud-eu/web/pull/1911)]
- chore(deps): update dependency jsdom to v28 [[#1914](https://github.com/opencloud-eu/web/pull/1914)]
- fix(deps): update dependency vue-router to v5.0.2 [[#1919](https://github.com/opencloud-eu/web/pull/1919)]
- chore(deps): update devdependencies (non-major) [[#1909](https://github.com/opencloud-eu/web/pull/1909)]
- fix(deps): update dependency fast-xml-parser to v5 [security] [[#1910](https://github.com/opencloud-eu/web/pull/1910)]
- chore(deps): update dependency @vueuse/core to v14.2.0 [[#1912](https://github.com/opencloud-eu/web/pull/1912)]
- chore(deps): update tiptap monorepo to v3.18.0 [[#1892](https://github.com/opencloud-eu/web/pull/1892)]
- fix(deps): update dependency vue-router to v5.0.1 [[#1902](https://github.com/opencloud-eu/web/pull/1902)]
- chore(deps): update dependency @cucumber/messages to v32 [[#1856](https://github.com/opencloud-eu/web/pull/1856)]
- chore(deps): update collabora/code docker tag to v25.04.8.2.1 [[#1894](https://github.com/opencloud-eu/web/pull/1894)]
- fix(deps): update dependency focus-trap to v8 [[#1895](https://github.com/opencloud-eu/web/pull/1895)]
- fix(deps): update dependency @sentry/vue to v10.38.0 - autoclosed [[#1898](https://github.com/opencloud-eu/web/pull/1898)]
- fix(deps): update dependency vue-router to v5 [[#1899](https://github.com/opencloud-eu/web/pull/1899)]
- chore(deps): update dependency globals to v17.2.0 [[#1883](https://github.com/opencloud-eu/web/pull/1883)]
- fix(deps): update dependency axios to v1.13.4 [[#1885](https://github.com/opencloud-eu/web/pull/1885)]
- chore(deps): update devdependencies (non-major) [[#1865](https://github.com/opencloud-eu/web/pull/1865)]
- chore(deps): update tiptap monorepo to v3.17.1 [[#1871](https://github.com/opencloud-eu/web/pull/1871)]
- fix(deps): update dependency @sentry/vue to v10.37.0 [[#1881](https://github.com/opencloud-eu/web/pull/1881)]
- fix(deps): update dependency @sentry/vue to v10.36.0 [[#1854](https://github.com/opencloud-eu/web/pull/1854)]
- fix(deps): update dependency zod to v4.3.6 [[#1863](https://github.com/opencloud-eu/web/pull/1863)]
- chore(deps): update dependency globals to v17.1.0 [[#1864](https://github.com/opencloud-eu/web/pull/1864)]
- fix(deps): update dependency axios to v1.13.3 [[#1867](https://github.com/opencloud-eu/web/pull/1867)]
- chore(deps): update typescript-eslint monorepo to v8.54.0 [[#1877](https://github.com/opencloud-eu/web/pull/1877)]

## [5.0.0](https://github.com/opencloud-eu/web/releases/tag/v5.0.0) - 2026-01-26

### ❤️ Thanks to all contributors! ❤️

@JammingBen, @ScharfViktor, @kulmann, @michaelstingl, @saw-jan, @tammi-23

### 💥 Breaking changes

- feat!: remove deprecations [[#1829](https://github.com/opencloud-eu/web/pull/1829)]
- feat: folder editor apps [[#1817](https://github.com/opencloud-eu/web/pull/1817)]

### 🔒 Security

- fix(deps): update dependency lodash-es to v4.17.23 [security] #2 [[#1859](https://github.com/opencloud-eu/web/pull/1859)]
- chore(deps): bump preact to v10.28.2 [security] [[#1814](https://github.com/opencloud-eu/web/pull/1814)]

### 📈 Enhancement

- feat: clarify error text on 412 error in editor [[#1850](https://github.com/opencloud-eu/web/pull/1850)]
- Mail: Mail compose as Widget #1609 [[#1687](https://github.com/opencloud-eu/web/pull/1687)]
- feat: allow .readme.md filename for top level readme [[#1769](https://github.com/opencloud-eu/web/pull/1769)]

### 🐛 Bug Fixes

- fix: add missing low opacity for cut resources in tiles view [[#1852](https://github.com/opencloud-eu/web/pull/1852)]
- fix: delete action showing without any selected file in trash bin [[#1853](https://github.com/opencloud-eu/web/pull/1853)]
- fix: embed actions filename input and confirm button name [[#1849](https://github.com/opencloud-eu/web/pull/1849)]
- fix: prevent sort options in trash overview from disappearing [[#1851](https://github.com/opencloud-eu/web/pull/1851)]
- fix: break long resource names in right sidebar [[#1836](https://github.com/opencloud-eu/web/pull/1836)]
- fix: context menu for shares on search result page [[#1835](https://github.com/opencloud-eu/web/pull/1835)]
- fix: text editor app entry for light users [[#1837](https://github.com/opencloud-eu/web/pull/1837)]
- fix: resource delete action visibility [[#1832](https://github.com/opencloud-eu/web/pull/1832)]
- fix(calendar): use type="a" for external documentation link [[#1801](https://github.com/opencloud-eu/web/pull/1801)]
- fix(design-system): checkbox label vertical alignment [[#1773](https://github.com/opencloud-eu/web/pull/1773)]

### ✅ Tests

- enforce password for writable public links [[#1779](https://github.com/opencloud-eu/web/pull/1779)]

### 📦️ Dependencies

- chore(deps): update devdependencies (non-major) [[#1861](https://github.com/opencloud-eu/web/pull/1861)]
- fix(deps): update dependency lodash-es to v4.17.23 [security] [[#1857](https://github.com/opencloud-eu/web/pull/1857)]
- chore(deps): update typescript-eslint monorepo to v8.53.1 [[#1846](https://github.com/opencloud-eu/web/pull/1846)]
- chore(deps): update dependency happy-dom to v20.3.4 [[#1847](https://github.com/opencloud-eu/web/pull/1847)]
- chore(deps): update pnpm to v10.28.1 [[#1844](https://github.com/opencloud-eu/web/pull/1844)]
- chore(deps): update devdependencies (non-major) [[#1842](https://github.com/opencloud-eu/web/pull/1842)]
- fix(deps): update dependency @sentry/vue to v10.35.0 [[#1845](https://github.com/opencloud-eu/web/pull/1845)]
- fix(deps): update vue monorepo to v3.5.27 [[#1843](https://github.com/opencloud-eu/web/pull/1843)]
- fix(deps): update dependency @casl/ability to v6.8.0 [[#1840](https://github.com/opencloud-eu/web/pull/1840)]
- chore(deps): update dependency @casl/vue to v2.2.6 [[#1839](https://github.com/opencloud-eu/web/pull/1839)]
- chore(deps): update dependency happy-dom to v20.3.3 [[#1841](https://github.com/opencloud-eu/web/pull/1841)]
- chore(deps): update dependency eslint-plugin-vue to v10.7.0 [[#1838](https://github.com/opencloud-eu/web/pull/1838)]
- chore(deps): update dependency happy-dom to v20.3.1 [[#1834](https://github.com/opencloud-eu/web/pull/1834)]
- chore(deps): update dependency ejs to v4 [[#1828](https://github.com/opencloud-eu/web/pull/1828)]
- chore(deps): update traefik docker tag to v3.6.7 [[#1825](https://github.com/opencloud-eu/web/pull/1825)]
- fix(deps): update dependency @sentry/vue to v10.34.0 - autoclosed [[#1827](https://github.com/opencloud-eu/web/pull/1827)]
- chore(deps): update devdependencies (non-major) [[#1826](https://github.com/opencloud-eu/web/pull/1826)]
- chore(deps): update dependency @babel/eslint-parser to v7.28.6 [[#1815](https://github.com/opencloud-eu/web/pull/1815)]
- fix(deps): update dependency @sentry/vue to v10.33.0 [[#1812](https://github.com/opencloud-eu/web/pull/1812)]
- chore(deps): update typescript-eslint monorepo to v8.53.0 [[#1816](https://github.com/opencloud-eu/web/pull/1816)]
- chore(deps): update dependency @codemirror/view to v6.39.11 [[#1820](https://github.com/opencloud-eu/web/pull/1820)]
- chore(deps): update node.js to v24.13.0 [[#1821](https://github.com/opencloud-eu/web/pull/1821)]
- chore(deps): update dependency eslint-plugin-n to v17.23.2 [[#1822](https://github.com/opencloud-eu/web/pull/1822)]
- chore(deps): update devdependencies (non-major) to v7.28.6 [[#1823](https://github.com/opencloud-eu/web/pull/1823)]
- chore(deps): update devdependencies (non-major) [[#1783](https://github.com/opencloud-eu/web/pull/1783)]
- chore(deps): update collabora/code docker tag to v25.04.8.1.1 [[#1761](https://github.com/opencloud-eu/web/pull/1761)]
- fix(deps): update dependency globals to v17 [[#1811](https://github.com/opencloud-eu/web/pull/1811)]
- chore(deps): update dependency md-editor-v3 to v6.3.1 [[#1794](https://github.com/opencloud-eu/web/pull/1794)]
- chore(deps): update typescript-eslint monorepo to v8.52.0 [[#1786](https://github.com/opencloud-eu/web/pull/1786)]
- fix(deps): update dependency @casl/ability to v6.7.5 [[#1782](https://github.com/opencloud-eu/web/pull/1782)]
- chore(deps): update traefik docker tag to v3.6.6 [[#1798](https://github.com/opencloud-eu/web/pull/1798)]
- fix(deps): update dependency p-queue to v9.1.0 [[#1809](https://github.com/opencloud-eu/web/pull/1809)]
- fix(deps): update dependency zod to v4.3.5 [[#1810](https://github.com/opencloud-eu/web/pull/1810)]
- chore(deps): update dependency @codemirror/view to v6.39.9 [[#1785](https://github.com/opencloud-eu/web/pull/1785)]
- Update dependency @casl/vue to v2.2.5 [[#1807](https://github.com/opencloud-eu/web/pull/1807)]
- Update dependency focus-trap to v7.8.0 [[#1784](https://github.com/opencloud-eu/web/pull/1784)]
- Update pnpm to v10.28.0 [[#1790](https://github.com/opencloud-eu/web/pull/1790)]
- Update dependency qs to v6.14.1 [SECURITY] [[#1803](https://github.com/opencloud-eu/web/pull/1803)]
- fix(deps): update dependency @sentry/vue to v10.32.1 [[#1777](https://github.com/opencloud-eu/web/pull/1777)]
- chore(deps): update devdependencies (non-major) [[#1775](https://github.com/opencloud-eu/web/pull/1775)]
- chore(deps): update pnpm to v10.26.1 [[#1778](https://github.com/opencloud-eu/web/pull/1778)]
- fix(deps): update dependency lodash-es to v4.17.22 [[#1764](https://github.com/opencloud-eu/web/pull/1764)]
- fix(deps): update dependency @sentry/vue to v10.31.0 [[#1766](https://github.com/opencloud-eu/web/pull/1766)]
- chore(deps): update devdependencies (non-major) to v4.0.16 - autoclosed [[#1762](https://github.com/opencloud-eu/web/pull/1762)]
- chore(deps): update traefik docker tag to v3.6.5 [[#1763](https://github.com/opencloud-eu/web/pull/1763)]
- chore(deps): update pnpm to v10.26.0 [[#1753](https://github.com/opencloud-eu/web/pull/1753)]
- chore(deps): update typescript-eslint monorepo to v8.50.0 [[#1755](https://github.com/opencloud-eu/web/pull/1755)]
- fix(deps): update dependency zod to v4.2.1 [[#1750](https://github.com/opencloud-eu/web/pull/1750)]
- [full-ci] bump-opencloud-4.1.0. run all tests [[#1754](https://github.com/opencloud-eu/web/pull/1754)]

## [4.3.0](https://github.com/opencloud-eu/web/releases/tag/v4.3.0) - 2025-12-15

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @dschmidt, @kulmann, @pascalwengerter, @prashant-gurung899, @tammi-23

### 🔒 Security

- chore(deps): bump mdast-util-to-hast to 13.2.1 (security) [[#1692](https://github.com/opencloud-eu/web/pull/1692)]
- chore: bump sub-dependencies that cause vulnerability alerts [[#1653](https://github.com/opencloud-eu/web/pull/1653)]

### 🐛 Bug Fixes

- fix(design-system): filter chip margins [[#1739](https://github.com/opencloud-eu/web/pull/1739)]
- fix(design-system): remove tailwind reference in bundled css [[#1728](https://github.com/opencloud-eu/web/pull/1728)]
- fix: add missing drag styling in tiles view [[#1645](https://github.com/opencloud-eu/web/pull/1645)]
- fix: embed mode click behavior [[#1641](https://github.com/opencloud-eu/web/pull/1641)]
- fix: hide calendar when env var FRONTEND_DISABLE_RADICALE is set to true [[#1660](https://github.com/opencloud-eu/web/pull/1660)]
- fix: move folder replace [[#1627](https://github.com/opencloud-eu/web/pull/1627)]
- fix: editing and loading tags for received shares [[#1650](https://github.com/opencloud-eu/web/pull/1650)]
- fix: catching errors in sse events [[#1654](https://github.com/opencloud-eu/web/pull/1654)]
- fix: missing versions when closing and re-opening sidebar [[#1602](https://github.com/opencloud-eu/web/pull/1602)]
- fix: embed actions z-index [[#1610](https://github.com/opencloud-eu/web/pull/1610)]
- fix: version downloads and remove downloadUrl dav property default [[#1559](https://github.com/opencloud-eu/web/pull/1559)]
- fix: copying created links in Safari [[#1594](https://github.com/opencloud-eu/web/pull/1594)]
- fix: prevent undo delete multiple times for same file [[#1587](https://github.com/opencloud-eu/web/pull/1587)]
- fix: initial default favicon [[#1584](https://github.com/opencloud-eu/web/pull/1584)]
- fix: add missing file list update after undo delete in space [[#1561](https://github.com/opencloud-eu/web/pull/1561)]
- bug: hide addtional calendar data, if radicale is not set up [[#1573](https://github.com/opencloud-eu/web/pull/1573)]
- fix: lazy loading indicator in condensed resource table [[#1572](https://github.com/opencloud-eu/web/pull/1572)]
- fix: endless propfind requests when opening public links authenticated [[#1534](https://github.com/opencloud-eu/web/pull/1534)]
- fix: archive download on password protected links [[#1523](https://github.com/opencloud-eu/web/pull/1523)]
- bug: allow clipboard access to collabora [[#1569](https://github.com/opencloud-eu/web/pull/1569)]
- fix: translation string typos [[#1564](https://github.com/opencloud-eu/web/pull/1564)]
- fix: remove horizontal scrollbar when opening upload menu [[#1562](https://github.com/opencloud-eu/web/pull/1562)]
- fix: account preferences page, left sidebar won't be translated on language change [[#1554](https://github.com/opencloud-eu/web/pull/1554)]
- fix: avoid flicker on CalDAV check [[#1538](https://github.com/opencloud-eu/web/pull/1538)]
- fix: private link doesn't reliably open default app [[#1527](https://github.com/opencloud-eu/web/pull/1527)]
- fix: only render drop content when opened [[#1498](https://github.com/opencloud-eu/web/pull/1498)]
- fix: space batch actions not loading in spaces table [[#1517](https://github.com/opencloud-eu/web/pull/1517)]
- fix: bottom drawer 'New'-menus appearance [[#1494](https://github.com/opencloud-eu/web/pull/1494)]
- revert: "Update Font Metadata2 (#1488)" [[#1507](https://github.com/opencloud-eu/web/pull/1507)]
- fix: adjust headline sizes across the webui [[#1504](https://github.com/opencloud-eu/web/pull/1504)]

### ✅ Tests

- [tests-only] correct release PR condition to use build.sender [[#1736](https://github.com/opencloud-eu/web/pull/1736)]
- [tests-only] skip unit and e2e test pipelines on ready-release-go prs [[#1714](https://github.com/opencloud-eu/web/pull/1714)]
- e2e-tests. undo deleted resources [[#1580](https://github.com/opencloud-eu/web/pull/1580)]
- e2e-test. download folder on public link [[#1531](https://github.com/opencloud-eu/web/pull/1531)]
- check user avatar in the admin settings->users [[#1510](https://github.com/opencloud-eu/web/pull/1510)]

### 📈 Enhancement

- feat: add photo roll to preview app  [[#1699](https://github.com/opencloud-eu/web/pull/1699)]
- feat: render readme.md file at the top of folder [[#1708](https://github.com/opencloud-eu/web/pull/1708)]
- feat: add inlineLabel and hasBorder props to OcTextInput and OCSelect [[#1707](https://github.com/opencloud-eu/web/pull/1707)]
- feat(preview): add support for mov video files [[#1705](https://github.com/opencloud-eu/web/pull/1705)]
- feat: add floating action button [[#1688](https://github.com/opencloud-eu/web/pull/1688)]
- feat: replace extension and gdpr icon in preference menu [[#1683](https://github.com/opencloud-eu/web/pull/1683)]
- feat: implement mail account switcher [[#1677](https://github.com/opencloud-eu/web/pull/1677)]
- feat: show empty trash bin icon at quick action if trash is empty [[#1647](https://github.com/opencloud-eu/web/pull/1647)]
- feat: share links and passwords in embed mode [[#1613](https://github.com/opencloud-eu/web/pull/1613)]
- Introduce mail app [[#1382](https://github.com/opencloud-eu/web/pull/1382)]

### 📦️ Dependencies

- chore(deps): update dependency @codemirror/view to v6.39.4 [[#1732](https://github.com/opencloud-eu/web/pull/1732)]
- fix(deps): update dependency vue-router to v4.6.4 [[#1743](https://github.com/opencloud-eu/web/pull/1743)]
- fix(deps): update dependency @sentry/vue to v10.30.0 [[#1737](https://github.com/opencloud-eu/web/pull/1737)]
- chore(deps): update node.js to v24.12.0 [[#1734](https://github.com/opencloud-eu/web/pull/1734)]
- chore(deps): update devdependencies (non-major) [[#1742](https://github.com/opencloud-eu/web/pull/1742)]
- chore(deps): update dependency @codemirror/view to v6.39.1 [[#1730](https://github.com/opencloud-eu/web/pull/1730)]
- chore(deps): update dependency dompurify to v3.3.1 [[#1721](https://github.com/opencloud-eu/web/pull/1721)]
- chore(deps): update typescript-eslint monorepo to v8.49.0 [[#1724](https://github.com/opencloud-eu/web/pull/1724)]
- chore(deps): update dependency md-editor-v3 to v6.2.1 [[#1726](https://github.com/opencloud-eu/web/pull/1726)]
- chore(deps): update dependency @codemirror/view to v6.39.1 [[#1725](https://github.com/opencloud-eu/web/pull/1725)]
- chore(deps): update devdependencies (non-major) [[#1722](https://github.com/opencloud-eu/web/pull/1722)]
- fix(deps): update uppy monorepo [[#1729](https://github.com/opencloud-eu/web/pull/1729)]
- chore(deps): update pnpm to v10.25.0 [[#1723](https://github.com/opencloud-eu/web/pull/1723)]
- chore(deps): update traefik docker tag to v3.6.4 [[#1716](https://github.com/opencloud-eu/web/pull/1716)]
- chore(deps): update devdependencies (non-major) [[#1717](https://github.com/opencloud-eu/web/pull/1717)]
- fix(deps): update dependency @sentry/vue to v10.29.0 [[#1712](https://github.com/opencloud-eu/web/pull/1712)]
- fix(deps): update dependency @sentry/vue to v10.28.0 [[#1697](https://github.com/opencloud-eu/web/pull/1697)]
- chore(deps): update dependency @panzoom/panzoom to v4.6.1 [[#1698](https://github.com/opencloud-eu/web/pull/1698)]
- chore(deps): update typescript-eslint monorepo to v8.48.1 [[#1693](https://github.com/opencloud-eu/web/pull/1693)]
- fix(deps): update uppy monorepo [[#1695](https://github.com/opencloud-eu/web/pull/1695)]
- chore(deps): update devdependencies (non-major) [[#1690](https://github.com/opencloud-eu/web/pull/1690)]
- update-playwright-1.57 [[#1709](https://github.com/opencloud-eu/web/pull/1709)]
- fix(deps): update dependency password-sheriff to v2 [[#1701](https://github.com/opencloud-eu/web/pull/1701)]
- chore(deps): update collabora/code docker tag to v25.04.7.3.1 [[#1684](https://github.com/opencloud-eu/web/pull/1684)]
- chore(deps): update dependency vite to v7.2.6 [[#1689](https://github.com/opencloud-eu/web/pull/1689)]
- chore(deps): update devdependencies (non-major) [[#1686](https://github.com/opencloud-eu/web/pull/1686)]
- chore(deps): update devdependencies (non-major) [[#1652](https://github.com/opencloud-eu/web/pull/1652)]
- chore(deps): update typescript-eslint monorepo to v8.48.0 [[#1673](https://github.com/opencloud-eu/web/pull/1673)]
- chore(deps): update dependency password-sheriff to v1.3.1 [[#1672](https://github.com/opencloud-eu/web/pull/1672)]
- chore(deps): update ghcr.io/stalwartlabs/stalwart docker tag to v0.14.1 [[#1541](https://github.com/opencloud-eu/web/pull/1541)]
- chore(deps): update dependency eslint-plugin-vue to v10.6.2 [[#1664](https://github.com/opencloud-eu/web/pull/1664)]
- fix(deps): update dependency @sentry/vue to v10.27.0 [[#1674](https://github.com/opencloud-eu/web/pull/1674)]
- chore(deps): update dependency @vueuse/core to v14.1.0 [[#1676](https://github.com/opencloud-eu/web/pull/1676)]
- fix(deps): update vue monorepo to v3.5.25 [[#1669](https://github.com/opencloud-eu/web/pull/1669)]
- fix(deps): update dependency zod to v4.1.13 [[#1667](https://github.com/opencloud-eu/web/pull/1667)]
- chore(deps): update pnpm to v10.24.0 [[#1656](https://github.com/opencloud-eu/web/pull/1656)]
- chore(deps): update dependency md-editor-v3 to v6.2.0 [[#1648](https://github.com/opencloud-eu/web/pull/1648)]
- fix(deps): update dependency @sentry/vue to v10.26.0 [[#1649](https://github.com/opencloud-eu/web/pull/1649)]
- chore(deps): update dependency glob to v13 [[#1651](https://github.com/opencloud-eu/web/pull/1651)]
- chore(deps): update dependency @cucumber/messages to v31 [[#1644](https://github.com/opencloud-eu/web/pull/1644)]
- chore(deps): update dependency @vitejs/plugin-vue to v6.0.2 [[#1632](https://github.com/opencloud-eu/web/pull/1632)]
- chore(deps): update traefik docker tag to v3.6.2 [[#1643](https://github.com/opencloud-eu/web/pull/1643)]
- chore(deps): update dependency oidc-client-ts to v3.4.1 [[#1570](https://github.com/opencloud-eu/web/pull/1570)]
- fix(deps): update dependency p-queue to v9.0.1 [[#1640](https://github.com/opencloud-eu/web/pull/1640)]
- chore(deps): update typescript-eslint monorepo to v8.47.0 [[#1633](https://github.com/opencloud-eu/web/pull/1633)]
- chore(deps): update dependency glob to v12 [[#1634](https://github.com/opencloud-eu/web/pull/1634)]
- chore(deps): update collabora/code docker tag to v25.04.7.2.1 [[#1631](https://github.com/opencloud-eu/web/pull/1631)]
- chore(deps): update devdependencies (non-major) to v4.0.10 [[#1625](https://github.com/opencloud-eu/web/pull/1625)]
- chore(deps): update dependency @codemirror/view to v6.38.8 [[#1622](https://github.com/opencloud-eu/web/pull/1622)]
- chore(deps): update dependency vue-tsc to v3.1.4 [[#1621](https://github.com/opencloud-eu/web/pull/1621)]
- chore(deps): update dependency @codemirror/view to v6.38.7 [[#1619](https://github.com/opencloud-eu/web/pull/1619)]
- chore(deps): update devdependencies (non-major) to v4.0.9 [[#1618](https://github.com/opencloud-eu/web/pull/1618)]
- chore(deps): update traefik docker tag to v3.6.1 [[#1614](https://github.com/opencloud-eu/web/pull/1614)]
- chore(deps): update pnpm to v10.22.0 [[#1607](https://github.com/opencloud-eu/web/pull/1607)]
- chore(deps): update dependency jsdom to v27.2.0 [[#1601](https://github.com/opencloud-eu/web/pull/1601)]
- chore(deps): update node.js to v24.11.1 [[#1600](https://github.com/opencloud-eu/web/pull/1600)]
- fix(deps): update dependency @sentry/vue to v10.25.0 [[#1599](https://github.com/opencloud-eu/web/pull/1599)]
- fix(deps): update dependency @sentry/vue to v10.24.0 [[#1574](https://github.com/opencloud-eu/web/pull/1574)]
- chore(deps): update typescript-eslint monorepo to v8.46.4 [[#1581](https://github.com/opencloud-eu/web/pull/1581)]
- chore(deps): update collabora/code docker tag to v25.04.7.1.1 [[#1516](https://github.com/opencloud-eu/web/pull/1516)]
- chore(deps): update devdependencies (non-major) to v4.0.8 [[#1557](https://github.com/opencloud-eu/web/pull/1557)]
- chore(deps): update traefik docker tag to v3.6.0 [[#1566](https://github.com/opencloud-eu/web/pull/1566)]
- chore(deps): update pnpm to v10.21.0 [[#1568](https://github.com/opencloud-eu/web/pull/1568)]
- chore(deps): update dependency password-sheriff to v1.3.0 [[#1560](https://github.com/opencloud-eu/web/pull/1560)]
- fix(deps): update vue monorepo to v3.5.24 [[#1558](https://github.com/opencloud-eu/web/pull/1558)]
- chore(deps): update dependency vite to v7.2.2 [[#1555](https://github.com/opencloud-eu/web/pull/1555)]
- chore(deps): update devdependencies (non-major) to v4.1.17 [[#1533](https://github.com/opencloud-eu/web/pull/1533)]
- chore(deps): update dependency axios to v1.13.2 [[#1537](https://github.com/opencloud-eu/web/pull/1537)]
- fix(deps): update vue monorepo to v3.5.23 [[#1544](https://github.com/opencloud-eu/web/pull/1544)]
- fix(deps): update dependency @sentry/vue to v10.23.0 [[#1542](https://github.com/opencloud-eu/web/pull/1542)]
- fix(deps): update dependency pinia to v3.0.4 [[#1532](https://github.com/opencloud-eu/web/pull/1532)]
- chore(deps): update dependency @pinia/testing to v1.0.3 [[#1524](https://github.com/opencloud-eu/web/pull/1524)]
- chore(deps): update dependency pinia to v3.0.4 [[#1525](https://github.com/opencloud-eu/web/pull/1525)]
- fix(deps): update dependency axios to v1.13.2 - autoclosed [[#1515](https://github.com/opencloud-eu/web/pull/1515)]
- chore(deps): update devdependencies (non-major) to v4.0.7 [[#1514](https://github.com/opencloud-eu/web/pull/1514)]
- chore(deps): update dependency eslint to v9.39.1 [[#1503](https://github.com/opencloud-eu/web/pull/1503)]
- chore(deps): update typescript-eslint monorepo to v8.46.3 [[#1502](https://github.com/opencloud-eu/web/pull/1502)]
- [full-ci] bump-opencloud-3.7.0. run all tests [[#1500](https://github.com/opencloud-eu/web/pull/1500)]
- chore(deps): update dependency md-editor-v3 to v6.1.1 [[#1493](https://github.com/opencloud-eu/web/pull/1493)]
- fix(deps): update dependency @uppy/utils to v7.1.3 [[#1496](https://github.com/opencloud-eu/web/pull/1496)]

## [4.2.0](https://github.com/opencloud-eu/web/releases/tag/v4.2.0) - 2025-11-03

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @dschmidt, @kulmann, @tbsbdr

### 🐛 Bug Fixes

- fix: add missing first breadcrumb on table size screens [[#1437](https://github.com/opencloud-eu/web/pull/1437)]
- fix: bottom drawer nesting issues [[#1460](https://github.com/opencloud-eu/web/pull/1460)]
- bug: set as space image action appears on non-supported files [[#1491](https://github.com/opencloud-eu/web/pull/1491)]
- fix: list styling [[#1461](https://github.com/opencloud-eu/web/pull/1461)]
- fix: set space image action showing outside of project spaces [[#1439](https://github.com/opencloud-eu/web/pull/1439)]
- fix: prevent thumbnail squashing in file list [[#1440](https://github.com/opencloud-eu/web/pull/1440)]
- fix: hide save buttons in topbar for read-only files [[#1452](https://github.com/opencloud-eu/web/pull/1452)]
- fix: only shorten links in markdown editor if character count is long… [[#1427](https://github.com/opencloud-eu/web/pull/1427)]
- fix: reloading settings on public link page [[#1424](https://github.com/opencloud-eu/web/pull/1424)]
- fix: view options and breadcrumbs on mobile with right sidebar  [[#1419](https://github.com/opencloud-eu/web/pull/1419)]
- fix: password link enforcement [[#1405](https://github.com/opencloud-eu/web/pull/1405)]
- fix: plain views on mobile [[#1415](https://github.com/opencloud-eu/web/pull/1415)]
- fix(extension-sdk): handle 'require' (wrapped in single quotes) in pa… [[#1414](https://github.com/opencloud-eu/web/pull/1414)]
- fix(extension-sdk): ensure asset imports work [[#1412](https://github.com/opencloud-eu/web/pull/1412)]
- fix: sidebar messing with tile size [[#1398](https://github.com/opencloud-eu/web/pull/1398)]
- fix: plain view logo UI [[#1396](https://github.com/opencloud-eu/web/pull/1396)]
- fix(external): pixelated rounded corners with Collabora [[#1372](https://github.com/opencloud-eu/web/pull/1372)]

### 📈 Enhancement

- Update Font Metadata2 [[#1488](https://github.com/opencloud-eu/web/pull/1488)]
- feat: add single resources to store after uploading [[#1361](https://github.com/opencloud-eu/web/pull/1361)]
- feat: markdown editor add line numbers toggle button [[#1468](https://github.com/opencloud-eu/web/pull/1468)]
- feat: collabora insert images from opencloud [[#924](https://github.com/opencloud-eu/web/pull/924)]
- feat: hide update check if server is not available, show update check in admin settings [[#1455](https://github.com/opencloud-eu/web/pull/1455)]
- Update Font Metadata [[#1459](https://github.com/opencloud-eu/web/pull/1459)]
- feat: show line numbers in text/markdown editor, fix lists not rendered correctly [[#1449](https://github.com/opencloud-eu/web/pull/1449)]
- perf: increase performance for folder and multiple file downloads [[#1403](https://github.com/opencloud-eu/web/pull/1403)]
- feat: undo delete action [[#1381](https://github.com/opencloud-eu/web/pull/1381)]
- feat: add tiles view to search result page [[#1389](https://github.com/opencloud-eu/web/pull/1389)]
- feat(external): respect light/dark theme in Collabora [[#1376](https://github.com/opencloud-eu/web/pull/1376)]
- feat: show disabled delete button for locked files [[#1366](https://github.com/opencloud-eu/web/pull/1366)]

### ✅ Tests

- e2e tests. fix open shortcut [[#1429](https://github.com/opencloud-eu/web/pull/1429)]
- fix: add wait for upload input before setInputFiles [[#1428](https://github.com/opencloud-eu/web/pull/1428)]

### 📦️ Dependencies

- chore(deps): update dependency password-sheriff to v1.2.0 [[#1489](https://github.com/opencloud-eu/web/pull/1489)]
- chore(deps): update dependency globals to v16.5.0 [[#1490](https://github.com/opencloud-eu/web/pull/1490)]
- chore(deps): update devdependencies (non-major) [[#1482](https://github.com/opencloud-eu/web/pull/1482)]
- chore(deps): update dependency happy-dom to v20.0.10 - autoclosed [[#1469](https://github.com/opencloud-eu/web/pull/1469)]
- fix(deps): update dependency axios to v1.13.1 [[#1470](https://github.com/opencloud-eu/web/pull/1470)]
- chore(deps): update pnpm to v10.20.0 [[#1471](https://github.com/opencloud-eu/web/pull/1471)]
- chore(deps): update node.js to v24 [[#1472](https://github.com/opencloud-eu/web/pull/1472)]
- chore(deps): update traefik docker tag to v3.5.4 [[#1467](https://github.com/opencloud-eu/web/pull/1467)]
- fix(deps): update dependency @uppy/utils to v7.1.2 [[#1458](https://github.com/opencloud-eu/web/pull/1458)]
- chore(deps): update dependency @cucumber/pretty-formatter to v2.4.0 [[#1447](https://github.com/opencloud-eu/web/pull/1447)]
- fix(deps): update dependency axios to v1.13.0 [[#1450](https://github.com/opencloud-eu/web/pull/1450)]
- [full-ci] bump-opencloud-3.6.0. run all tests [[#1442](https://github.com/opencloud-eu/web/pull/1442)]
- chore(deps): update devdependencies (non-major) to v4.0.4 [[#1441](https://github.com/opencloud-eu/web/pull/1441)]
- chore(deps): update devdependencies (non-major) [[#1430](https://github.com/opencloud-eu/web/pull/1430)]
- chore(deps): update dependency @vavt/cm-extension to v1.11.2 [[#1433](https://github.com/opencloud-eu/web/pull/1433)]
- fix(deps): update dependency focus-trap to v7.6.6 [[#1432](https://github.com/opencloud-eu/web/pull/1432)]
- fix(deps): update dependency @sentry/vue to v10.22.0 [[#1425](https://github.com/opencloud-eu/web/pull/1425)]
- chore(deps): update devdependencies (non-major) [[#1422](https://github.com/opencloud-eu/web/pull/1422)]
- chore(deps): update dependency @babel/eslint-parser to v7.28.5 [[#1421](https://github.com/opencloud-eu/web/pull/1421)]
- chore(deps): update dependency clean-publish to v6 [[#1416](https://github.com/opencloud-eu/web/pull/1416)]
- fix(deps): update uppy monorepo [[#1393](https://github.com/opencloud-eu/web/pull/1393)]
- chore(deps): update devdependencies (non-major) [[#1418](https://github.com/opencloud-eu/web/pull/1418)]
- chore(deps): update vitest monorepo to v4 (major) [[#1417](https://github.com/opencloud-eu/web/pull/1417)]
- fix(deps): update dependency @vueuse/core to v14 [[#1411](https://github.com/opencloud-eu/web/pull/1411)]
- chore(deps): update dependency md-editor-v3 to v6.1.0 [[#1355](https://github.com/opencloud-eu/web/pull/1355)]
- chore(deps): update pnpm to v10.19.0 [[#1407](https://github.com/opencloud-eu/web/pull/1407)]
- chore(deps): update typescript-eslint monorepo to v8.46.2 [[#1400](https://github.com/opencloud-eu/web/pull/1400)]
- chore(deps): update node.js to v22.21.0 [[#1402](https://github.com/opencloud-eu/web/pull/1402)]
- fix(deps): update dependency @sentry/vue to v10.21.0 [[#1408](https://github.com/opencloud-eu/web/pull/1408)]
- chore(deps): update devdependencies (non-major) [[#1404](https://github.com/opencloud-eu/web/pull/1404)]
- chore(deps): update collabora/code docker tag to v25.04.6.2.1 [[#1388](https://github.com/opencloud-eu/web/pull/1388)]
- chore(deps): update devdependencies (non-major) [[#1322](https://github.com/opencloud-eu/web/pull/1322)]
- chore(deps): update dependency eslint-plugin-unused-imports to v4.3.0 [[#1395](https://github.com/opencloud-eu/web/pull/1395)]
- chore(deps): update dependency happy-dom to v20.0.2 [security] [[#1385](https://github.com/opencloud-eu/web/pull/1385)]
- chore(deps): update dependency eslint-plugin-vue to v10.5.1 [[#1383](https://github.com/opencloud-eu/web/pull/1383)]
- fix(deps): update dependency @sentry/vue to v10.20.0 - autoclosed [[#1384](https://github.com/opencloud-eu/web/pull/1384)]
- fix(deps): update dependency vue-router to v4.6.3 [[#1375](https://github.com/opencloud-eu/web/pull/1375)]
- chore(deps): update pnpm to v10.18.3 [[#1374](https://github.com/opencloud-eu/web/pull/1374)]
- chore(deps): update typescript-eslint monorepo to v8.46.1 [[#1368](https://github.com/opencloud-eu/web/pull/1368)]
- chore(deps): update dependency dompurify to v3.3.0 [[#1367](https://github.com/opencloud-eu/web/pull/1367)]

## [4.1.0](https://github.com/opencloud-eu/web/releases/tag/v4.1.0) - 2025-10-13

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @kulmann, @prashant-gurung899, @saw-jan, @tammi-23

### 🐛 Bug Fixes

- fix: rounded bottom corner on tile preview hover [[#1363](https://github.com/opencloud-eu/web/pull/1363)]
- fix: show previews in trash overview [[#1362](https://github.com/opencloud-eu/web/pull/1362)]
- fix: remove share avatar click handler in files table [[#1349](https://github.com/opencloud-eu/web/pull/1349)]
- fix(design-system): translate default modal action button labels [[#1347](https://github.com/opencloud-eu/web/pull/1347)]
- fix: mobile tiles view right click menu [[#1345](https://github.com/opencloud-eu/web/pull/1345)]
- fix(admin-settings): redirect when accessing /admin-settings [[#1337](https://github.com/opencloud-eu/web/pull/1337)]
- fix: disable echart loading in text editor [[#1332](https://github.com/opencloud-eu/web/pull/1332)]
- fix: sidebar versions loading (performance) [[#1285](https://github.com/opencloud-eu/web/pull/1285)]
- fix: normalize file and folder names to NFC when uploading [[#1327](https://github.com/opencloud-eu/web/pull/1327)]
- fix: prevent uploading the same file again during upload [[#1277](https://github.com/opencloud-eu/web/pull/1277)]
- fix: resolve axe violations (button-name, empty-table-header, spinner) [[#1296](https://github.com/opencloud-eu/web/pull/1296)]
- fix: clean failed uploads when closing upload overlay [[#1300](https://github.com/opencloud-eu/web/pull/1300)]
- fix: user group assignment options, details panel alignment [[#1298](https://github.com/opencloud-eu/web/pull/1298)]
- fix: topbar save icon hover color and thumbnail compression [[#1294](https://github.com/opencloud-eu/web/pull/1294)]
- fix(admin-settings): space list and sidebar issues [[#1286](https://github.com/opencloud-eu/web/pull/1286)]
- fix: sync color role defaults with opencloud theme.json [[#1274](https://github.com/opencloud-eu/web/pull/1274)]
- fix: add missing web-pkg types and fix type errors [[#1266](https://github.com/opencloud-eu/web/pull/1266)]

### 📈 Enhancement

- feat: add tiles view for shared with me view [[#1352](https://github.com/opencloud-eu/web/pull/1352)]
- feat: add tiles view for shared with others view [[#1346](https://github.com/opencloud-eu/web/pull/1346)]
- feat: add tiles view for shared via link view [[#1343](https://github.com/opencloud-eu/web/pull/1343)]
- feat: tiles view for trash [[#1310](https://github.com/opencloud-eu/web/pull/1310)]
- feat: send server url sha256 encoded to update server [[#1311](https://github.com/opencloud-eu/web/pull/1311)]
- feat: add update check for mobile view [[#1323](https://github.com/opencloud-eu/web/pull/1323)]
- feat: set view mode e.G tiles or table view  globally, add condensed view to Spaces view   [[#1306](https://github.com/opencloud-eu/web/pull/1306)]
- feat: add top bar logo for mobile view [[#1281](https://github.com/opencloud-eu/web/pull/1281)]
- feat(extension-sdk): provide default tailwind config  [[#1275](https://github.com/opencloud-eu/web/pull/1275)]
- feat: account page enhancements: remove last table row border, adjust… [[#1272](https://github.com/opencloud-eu/web/pull/1272)]
- feat: load config authenticated [[#1249](https://github.com/opencloud-eu/web/pull/1249)]
- feat(extension-sdk): add tailwind vite plugin to vite config [[#1256](https://github.com/opencloud-eu/web/pull/1256)]
- feat: add shift + mouse scroll for zoom out and zoom in in preview app [[#1248](https://github.com/opencloud-eu/web/pull/1248)]
- feat: add more screen real estate for images in preview app [[#1241](https://github.com/opencloud-eu/web/pull/1241)]
- feat: add dark mode for OcDatePicker [[#1235](https://github.com/opencloud-eu/web/pull/1235)]

### ✅ Tests

- fix (test-e2e): proper use of keycloak admin user [[#1348](https://github.com/opencloud-eu/web/pull/1348)]
- [localization-de] e2e. ensure German localization is correct [[#1193](https://github.com/opencloud-eu/web/pull/1193)]
- fail accessibility tests on any violation [[#1319](https://github.com/opencloud-eu/web/pull/1319)]
- [full-ci][tests-only] Increase playwright timeout [[#1267](https://github.com/opencloud-eu/web/pull/1267)]

### 📦️ Dependencies

- fix(deps): update uppy monorepo [[#1344](https://github.com/opencloud-eu/web/pull/1344)]
- chore(deps): update pnpm to v10.18.2 [[#1353](https://github.com/opencloud-eu/web/pull/1353)]
- chore(deps): update dependency happy-dom to v20 [[#1354](https://github.com/opencloud-eu/web/pull/1354)]
- fix(deps): update dependency @sentry/vue to v10.19.0 [[#1350](https://github.com/opencloud-eu/web/pull/1350)]
- chore(deps): update collabora/code docker tag to v25.04.6.1.1 [[#1109](https://github.com/opencloud-eu/web/pull/1109)]
- fix(deps): update dependency @sentry/vue to v10.18.0 [[#1328](https://github.com/opencloud-eu/web/pull/1328)]
- chore(deps): update dependency @cucumber/messages to v30 [[#1315](https://github.com/opencloud-eu/web/pull/1315)]
- chore(deps): update dependency pino to v10 [[#1314](https://github.com/opencloud-eu/web/pull/1314)]
- fix(deps): update dependency zod to v4.1.12 [[#1321](https://github.com/opencloud-eu/web/pull/1321)]
- chore(deps): update pnpm to v10.18.1 [[#1320](https://github.com/opencloud-eu/web/pull/1320)]
- chore(deps): update typescript-eslint monorepo to v8.46.0 [[#1324](https://github.com/opencloud-eu/web/pull/1324)]
- chore(deps): update dependency @vavt/cm-extension to v1.11.1 [[#1325](https://github.com/opencloud-eu/web/pull/1325)]
- chore(deps): update pnpm to v10.18.0 [[#1312](https://github.com/opencloud-eu/web/pull/1312)]
- chore(deps): update devdependencies (non-major) [[#1313](https://github.com/opencloud-eu/web/pull/1313)]
- chore(deps): update dependency pino to v9.13.0 [[#1305](https://github.com/opencloud-eu/web/pull/1305)]
- chore(deps): update devdependencies (non-major) [[#1303](https://github.com/opencloud-eu/web/pull/1303)]
- chore(deps): update dependency vite to v7.1.8 [[#1302](https://github.com/opencloud-eu/web/pull/1302)]
- chore(deps): update dependency @tailwindcss/vite to v4.1.14 [[#1301](https://github.com/opencloud-eu/web/pull/1301)]
- fix(deps): update dependency p-queue to v9 [[#1295](https://github.com/opencloud-eu/web/pull/1295)]
- chore(deps): update devdependencies (non-major) [[#1290](https://github.com/opencloud-eu/web/pull/1290)]
- fix(deps): update dependency @sentry/vue to v10.17.0 [[#1288](https://github.com/opencloud-eu/web/pull/1288)]
- chore(deps): update dependency happy-dom to v19.0.2 [[#1284](https://github.com/opencloud-eu/web/pull/1284)]
- fix(deps): update dependency @sentry/vue to v10.16.0 [[#1283](https://github.com/opencloud-eu/web/pull/1283)]
- chore(deps): update typescript-eslint monorepo to v8.45.0 [[#1282](https://github.com/opencloud-eu/web/pull/1282)]
- chore(deps): update traefik docker tag to v3.5.3 [[#1271](https://github.com/opencloud-eu/web/pull/1271)]
- chore(deps): update devdependencies (non-major) [[#1254](https://github.com/opencloud-eu/web/pull/1254)]
- chore(deps): update dependency happy-dom to v19 [[#1273](https://github.com/opencloud-eu/web/pull/1273)]
- fix(deps): update dependency @sentry/vue to v10.15.0 [[#1260](https://github.com/opencloud-eu/web/pull/1260)]
- fix(deps): update vue monorepo to v3.5.22 [[#1262](https://github.com/opencloud-eu/web/pull/1262)]
- chore(deps): update node.js to v22.20.0 [[#1258](https://github.com/opencloud-eu/web/pull/1258)]
- chore(design-system): remove sass dependencies [[#1255](https://github.com/opencloud-eu/web/pull/1255)]
- fix(deps): update dependency @sentry/vue to v10.14.0 [[#1253](https://github.com/opencloud-eu/web/pull/1253)]
- chore(deps): update dependency @playwright/test to v1.55.1 [[#1252](https://github.com/opencloud-eu/web/pull/1252)]
- fix(deps): update dependency @sentry/vue to v10.13.0 [[#1243](https://github.com/opencloud-eu/web/pull/1243)]
- chore(deps): update devdependencies (non-major) [[#1246](https://github.com/opencloud-eu/web/pull/1246)]
- fix(deps): update typescript-eslint monorepo to v8.44.1 [[#1247](https://github.com/opencloud-eu/web/pull/1247)]
- chore(deps): update pnpm to v10.17.1 [[#1245](https://github.com/opencloud-eu/web/pull/1245)]
- [full-ci] bump-opencloud-3.5.0. run all tests [[#1240](https://github.com/opencloud-eu/web/pull/1240)]

## [4.0.0](https://github.com/opencloud-eu/web/releases/tag/v4.0.0) - 2025-09-22

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @dschmidt, @individual-it, @kulmann, @tammi-23

### 💥 Breaking changes

- chore!: remove token generation and unnecessary theming options [[#1161](https://github.com/opencloud-eu/web/pull/1161)]
- refactor!: remove scss files [[#1153](https://github.com/opencloud-eu/web/pull/1153)]

### ✨ Features

- feat: add view mode switch to mobile view [[#1157](https://github.com/opencloud-eu/web/pull/1157)]
- feat: hide Login allowed for users [[#1121](https://github.com/opencloud-eu/web/pull/1121)]

### 📚 Documentation

- docs(design-system): add tailwind migration docs [[#1221](https://github.com/opencloud-eu/web/pull/1221)]

### 🐛 Bug Fixes

- fix: authenticated requests in password protected public links [[#1233](https://github.com/opencloud-eu/web/pull/1233)]
- fix: visual glitch when checking checkboxes [[#1230](https://github.com/opencloud-eu/web/pull/1230)]
- fix: adjust space description [[#1206](https://github.com/opencloud-eu/web/pull/1206)]
- App store style fixes [[#1218](https://github.com/opencloud-eu/web/pull/1218)]
- fix: tailwind regressions #3 [[#1216](https://github.com/opencloud-eu/web/pull/1216)]
- fix: line-height of resource name [[#1209](https://github.com/opencloud-eu/web/pull/1209)]
- fix: avatar alignment and z-index [[#1203](https://github.com/opencloud-eu/web/pull/1203)]
- fix: check byte length on name validation instead of character count [[#1187](https://github.com/opencloud-eu/web/pull/1187)]
- fix: tailwind regressions [[#1183](https://github.com/opencloud-eu/web/pull/1183)]
- fix: space edit readme button visible for space members without permissions [[#1180](https://github.com/opencloud-eu/web/pull/1180)]
- fix: file delete batch action appears in the project spaces overview leading to errors [[#1176](https://github.com/opencloud-eu/web/pull/1176)]
- fix: space description doesn't collapse [[#1174](https://github.com/opencloud-eu/web/pull/1174)]
- fix: shortcut links not opening in tiles view [[#1166](https://github.com/opencloud-eu/web/pull/1166)]
- fix: opening image with right sidebar being opened [[#1163](https://github.com/opencloud-eu/web/pull/1163)]
- fix(design-system): docs after tailwind migration [[#1132](https://github.com/opencloud-eu/web/pull/1132)]
- fix: tailwind regressions [[#1126](https://github.com/opencloud-eu/web/pull/1126)]
- fix: font-weight in contextual helpers [[#1101](https://github.com/opencloud-eu/web/pull/1101)]
- fix: tailwind reference [[#1086](https://github.com/opencloud-eu/web/pull/1086)]
- fix: Added advanced Shift-Click-Handling for Files [[#824](https://github.com/opencloud-eu/web/pull/824)]

### 📈 Enhancement

- feat: remove edit space description inline button [[#1219](https://github.com/opencloud-eu/web/pull/1219)]
- fix: adjusted notification area with tailwind [[#1168](https://github.com/opencloud-eu/web/pull/1168)]
- feat: Oc card component [[#1172](https://github.com/opencloud-eu/web/pull/1172)]
- feat: set tiles view as default view option [[#1159](https://github.com/opencloud-eu/web/pull/1159)]
- refactor: migrate z-index to tailwind [[#1156](https://github.com/opencloud-eu/web/pull/1156)]
- refactor: remaining css props to tailwind #2 [[#1152](https://github.com/opencloud-eu/web/pull/1152)]
- refactor: remaining css to tailwind #1 [[#1151](https://github.com/opencloud-eu/web/pull/1151)]
- refactor: migrate grid to tailwind [[#1148](https://github.com/opencloud-eu/web/pull/1148)]
- refactor: remaining flex props, display and fill to tailwind [[#1146](https://github.com/opencloud-eu/web/pull/1146)]
- refactor: box-shadow, opacity, filter and pointer-event to tailwind [[#1142](https://github.com/opencloud-eu/web/pull/1142)]
- refactor: transitions and animations to tailwind [[#1141](https://github.com/opencloud-eu/web/pull/1141)]
- feat: enable feedback link and fix button color [[#1145](https://github.com/opencloud-eu/web/pull/1145)]
- refactor: gaps to tailwind [[#1136](https://github.com/opencloud-eu/web/pull/1136)]
- chore: adjust position css props to tailwind [[#1130](https://github.com/opencloud-eu/web/pull/1130)]
- refactor: overflow to tailwind [[#1131](https://github.com/opencloud-eu/web/pull/1131)]
- refactor: height to tailwind [[#1129](https://github.com/opencloud-eu/web/pull/1129)]
- refactor: width to tailwind [[#1120](https://github.com/opencloud-eu/web/pull/1120)]
- refactor: migrate outlines to tailwind [[#1116](https://github.com/opencloud-eu/web/pull/1116)]
- refactor: borders to tailwind [[#1111](https://github.com/opencloud-eu/web/pull/1111)]
- refactor: colors to tailwind [[#1099](https://github.com/opencloud-eu/web/pull/1099)]
- refactor: word breaks and truncation to tailwind [[#1097](https://github.com/opencloud-eu/web/pull/1097)]
- refactor: text-align and vertical-align to tailwind [[#1094](https://github.com/opencloud-eu/web/pull/1094)]
- refactor: font-weight and text-decoration to tailwind [[#1093](https://github.com/opencloud-eu/web/pull/1093)]
- refactor: migrate font-size and line-height to tailwind [[#1091](https://github.com/opencloud-eu/web/pull/1091)]
- refactor: tailwind spacings [[#1082](https://github.com/opencloud-eu/web/pull/1082)]
- feat: add tailwindcss and replace oc-m/p classes [[#1073](https://github.com/opencloud-eu/web/pull/1073)]

### ✅ Tests

- fix flaky. sharing test [[#1212](https://github.com/opencloud-eu/web/pull/1212)]
- e2e. view mode switch [[#1177](https://github.com/opencloud-eu/web/pull/1177)]
- e2e-tests. remove create odt file from mobile suite [[#1186](https://github.com/opencloud-eu/web/pull/1186)]
- Expand accessibility testing coverage [[#1164](https://github.com/opencloud-eu/web/pull/1164)]
- fix mobile flaky test [[#1173](https://github.com/opencloud-eu/web/pull/1173)]
- fix: remove flaky resourceExists [[#1144](https://github.com/opencloud-eu/web/pull/1144)]
- e2e: flaky after closing text file [[#1139](https://github.com/opencloud-eu/web/pull/1139)]

### 📦️ Dependencies

- fix(deps): update dependency eslint-plugin-vue to v10.5.0 [[#1231](https://github.com/opencloud-eu/web/pull/1231)]
- chore: update md-editor-v3 to v6.0.1 [[#1234](https://github.com/opencloud-eu/web/pull/1234)]
- chore(deps): update dependency vite to v7.1.7 [[#1229](https://github.com/opencloud-eu/web/pull/1229)]
- chore(deps): update devdependencies (non-major) [[#1226](https://github.com/opencloud-eu/web/pull/1226)]
- fix(deps): update dependency zod to v4.1.11 - autoclosed [[#1227](https://github.com/opencloud-eu/web/pull/1227)]
- fix(deps): update dependency filesize to v11.0.13 [[#1225](https://github.com/opencloud-eu/web/pull/1225)]
- chore(deps): update dependency @cucumber/pretty-formatter to v2.3.0 [[#1222](https://github.com/opencloud-eu/web/pull/1222)]
- fix(deps): update dependency eslint-plugin-n to v17.23.1 [[#1220](https://github.com/opencloud-eu/web/pull/1220)]
- chore(deps): update dependency vite to v7 [[#853](https://github.com/opencloud-eu/web/pull/853)]
- fix(deps): update dependency luxon to v3.7.2 [[#1192](https://github.com/opencloud-eu/web/pull/1192)]
- chore(deps): update dependency @noble/hashes to v2 [[#1118](https://github.com/opencloud-eu/web/pull/1118)]
- chore(deps): update dependency jsdom to v27 [[#1205](https://github.com/opencloud-eu/web/pull/1205)]
- fix(deps): update dependency uuid to v13 [[#1208](https://github.com/opencloud-eu/web/pull/1208)]
- fix(deps): update dependency globals to v16.4.0 [[#1201](https://github.com/opencloud-eu/web/pull/1201)]
- chore(deps): update apache/tika docker tag to v3.2.3.0 [[#1198](https://github.com/opencloud-eu/web/pull/1198)]
- chore(deps): update pnpm to v10.17.0 [[#1214](https://github.com/opencloud-eu/web/pull/1214)]
- chore(deps): update dependency pino to v9.10.0 [[#1215](https://github.com/opencloud-eu/web/pull/1215)]
- fix(deps): update dependency dompurify to v3.2.7 [[#1213](https://github.com/opencloud-eu/web/pull/1213)]
- chore(deps): update pnpm to v10.16.1 [[#1197](https://github.com/opencloud-eu/web/pull/1197)]
- chore(deps): update node.js to v22.19.0 [[#1196](https://github.com/opencloud-eu/web/pull/1196)]
- fix(deps): update dependency zod to v4.1.9 [[#1211](https://github.com/opencloud-eu/web/pull/1211)]
- fix(deps): update dependency @sentry/vue to v10.12.0 [[#1210](https://github.com/opencloud-eu/web/pull/1210)]
- fix(deps): update uppy monorepo [[#1100](https://github.com/opencloud-eu/web/pull/1100)]
- chore(deps): update dependency @cucumber/messages to v29 [[#1204](https://github.com/opencloud-eu/web/pull/1204)]
- fix(deps): update dependency eslint-plugin-n to v17.23.0 [[#1199](https://github.com/opencloud-eu/web/pull/1199)]
- fix(deps): update typescript-eslint monorepo to v8.44.0 [[#1202](https://github.com/opencloud-eu/web/pull/1202)]
- chore(deps): update traefik docker tag to v3.5.2 [[#1127](https://github.com/opencloud-eu/web/pull/1127)]
- chore(deps): update devdependencies (non-major) [[#1078](https://github.com/opencloud-eu/web/pull/1078)]
- fix(deps): update dependency p-queue to v8.1.1 [[#1195](https://github.com/opencloud-eu/web/pull/1195)]
- fix(deps): update dependency md-editor-v3 to v5.8.5 [[#1194](https://github.com/opencloud-eu/web/pull/1194)]
- fix(deps): update dependency @babel/eslint-parser to v7.28.4 [[#1189](https://github.com/opencloud-eu/web/pull/1189)]
- fix(deps): update dependency focus-trap-vue to v4.1.0 [[#1076](https://github.com/opencloud-eu/web/pull/1076)]
- fix(deps): update dependency axios to v1.12.2 [[#1190](https://github.com/opencloud-eu/web/pull/1190)]
- fix(deps): update uppy monorepo (major) [[#1110](https://github.com/opencloud-eu/web/pull/1110)]
- fix(deps): update vue monorepo to v3.5.21 [[#1102](https://github.com/opencloud-eu/web/pull/1102)]
- fix(deps): update dependency eslint-plugin-unused-imports to v4.2.0 [[#1088](https://github.com/opencloud-eu/web/pull/1088)]
- fix(deps): update dependency @sentry/vue to v10.11.0 [[#1122](https://github.com/opencloud-eu/web/pull/1122)]
- fix(deps): update dependency @vueuse/core to v13.9.0 [[#1123](https://github.com/opencloud-eu/web/pull/1123)]
- fix(deps): update dependency zod to v4.1.8 [[#1128](https://github.com/opencloud-eu/web/pull/1128)]
- fix(deps): update dependency axios to v1.12.0 [security] [[#1185](https://github.com/opencloud-eu/web/pull/1185)]
- chore(deps): update dependency vite to v6.3.6 [security] [[#1167](https://github.com/opencloud-eu/web/pull/1167)]
- [full-ci] bump-opencloud-3.4.0. run all tests [[#1137](https://github.com/opencloud-eu/web/pull/1137)]
- use bitnamilegacy [[#1133](https://github.com/opencloud-eu/web/pull/1133)]
- chore: adjust display css props to tailwind [[#1114](https://github.com/opencloud-eu/web/pull/1114)]
- fix(deps): update typescript-eslint monorepo to v8.41.0 [[#1117](https://github.com/opencloud-eu/web/pull/1117)]
- chore(deps): update pnpm to v10.15.0 [[#1095](https://github.com/opencloud-eu/web/pull/1095)]
- fix(deps): update dependency @vavt/cm-extension to v1.11.0 [[#1113](https://github.com/opencloud-eu/web/pull/1113)]
- fix(deps): update dependency @vueuse/core to v13.7.0 [[#1087](https://github.com/opencloud-eu/web/pull/1087)]
- fix(deps): update dependency zod to v4.1.3 [[#1070](https://github.com/opencloud-eu/web/pull/1070)]
- fix(deps): update dependency @sentry/vue to v10.5.0 [[#1068](https://github.com/opencloud-eu/web/pull/1068)]
- fix(deps): update typescript-eslint monorepo to v8.40.0 [[#1075](https://github.com/opencloud-eu/web/pull/1075)]
- chore(deps): update apache/tika docker tag to v3.2.2.0 [[#1066](https://github.com/opencloud-eu/web/pull/1066)]
- chore(deps): update dependency vite-plugin-static-copy to v3.1.2 [security] [[#1106](https://github.com/opencloud-eu/web/pull/1106)]
- [full-ci] bump-opencloud-3.3.0. run all tests [[#1074](https://github.com/opencloud-eu/web/pull/1074)]

## [3.3.0](https://github.com/opencloud-eu/web/releases/tag/v3.3.0) - 2025-08-11

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @individual-it, @kulmann, @prashant-gurung899

### ✨ Features

- Add bottom drawer for mobile devices [[#985](https://github.com/opencloud-eu/web/pull/985)]

### 🐛 Bug Fixes

- fix: incoming group share name in sidebar [[#1060](https://github.com/opencloud-eu/web/pull/1060)]
- fix: dynamic viewport height on mobile devices [[#1058](https://github.com/opencloud-eu/web/pull/1058)]
- fix: crippled search after leaving public link [[#1053](https://github.com/opencloud-eu/web/pull/1053)]
- fix extension registry stable order [[#1046](https://github.com/opencloud-eu/web/pull/1046)]
- fix: resource deselect when clicking esc in a modal [[#1051](https://github.com/opencloud-eu/web/pull/1051)]
- fix: pasting files from local clipboard [[#1047](https://github.com/opencloud-eu/web/pull/1047)]
- fix: search preview design [[#1008](https://github.com/opencloud-eu/web/pull/1008)]
- fix: sidebar actions panel design [[#1005](https://github.com/opencloud-eu/web/pull/1005)]
- fix: show explicit error message, when trying to upload space image but quota is exceeded [[#1003](https://github.com/opencloud-eu/web/pull/1003)]

### 📈 Enhancement

- feat: change bottom drawer to less technical context menu label [[#1063](https://github.com/opencloud-eu/web/pull/1063)]
- feat: add drilldown menu for sub menus on mobile devices [[#1017](https://github.com/opencloud-eu/web/pull/1017)]
- feat(preview): add webp as supported mimetype [[#1062](https://github.com/opencloud-eu/web/pull/1062)]
- feat: preserve empty folders on upload [[#1018](https://github.com/opencloud-eu/web/pull/1018)]
- feat: dispatch pathchange event for external integrations [[#1033](https://github.com/opencloud-eu/web/pull/1033)]
- feat: only request thumnail if server support is guaranteed [[#874](https://github.com/opencloud-eu/web/pull/874)]
- feat: improve tile sort menu drop and drawer design [[#1004](https://github.com/opencloud-eu/web/pull/1004)]
- feat: improve and align drop and drawer design [[#997](https://github.com/opencloud-eu/web/pull/997)]
- feat: make web installable as PWA [[#980](https://github.com/opencloud-eu/web/pull/980)]

### ✅ Tests

- test: fix unit test warnings [[#1067](https://github.com/opencloud-eu/web/pull/1067)]
- enable upload tests for webkit [[#1057](https://github.com/opencloud-eu/web/pull/1057)]
- upload image from clipboard test [[#1049](https://github.com/opencloud-eu/web/pull/1049)]
- Mobile view tests [[#1006](https://github.com/opencloud-eu/web/pull/1006)]
- fix keycloak flaky test [[#1021](https://github.com/opencloud-eu/web/pull/1021)]
- fix flaky close viewer after download [[#1010](https://github.com/opencloud-eu/web/pull/1010)]
- e2e-test. fix share with multiple user test [[#1013](https://github.com/opencloud-eu/web/pull/1013)]
- change browser in the script [[#998](https://github.com/opencloud-eu/web/pull/998)]
- cross browser testing [[#954](https://github.com/opencloud-eu/web/pull/954)]
- [full-ci] add pipeline to send CI notifications to matrix-channel [[#960](https://github.com/opencloud-eu/web/pull/960)]
- clear input for md and odt files [[#987](https://github.com/opencloud-eu/web/pull/987)]
- e2e-tests. clear input before fill name [[#982](https://github.com/opencloud-eu/web/pull/982)]

### 📦️ Dependencies

- chore(deps): update dependency eslint to v9.33.0 [[#1069](https://github.com/opencloud-eu/web/pull/1069)]
- chore(deps): update dependency pino to v9.8.0 [[#1065](https://github.com/opencloud-eu/web/pull/1065)]
- fix(deps): update dependency @sentry/vue to v10.2.0 [[#1059](https://github.com/opencloud-eu/web/pull/1059)]
- fix(deps): update uppy monorepo [[#1028](https://github.com/opencloud-eu/web/pull/1028)]
- chore(deps): update devdependencies (non-major) [[#1054](https://github.com/opencloud-eu/web/pull/1054)]
- fix(deps): update dependency zod to v4.0.15 [[#1055](https://github.com/opencloud-eu/web/pull/1055)]
- fix(deps): update dependency @sentry/vue to v10.1.0 [[#1041](https://github.com/opencloud-eu/web/pull/1041)]
- fix(deps): update typescript-eslint monorepo to v8.39.0 [[#1048](https://github.com/opencloud-eu/web/pull/1048)]
- chore(deps): update dependency vue-tsc to v3.0.5 [[#1045](https://github.com/opencloud-eu/web/pull/1045)]
- chore(deps): update collabora/code docker tag to v25.04.4.2.1 [[#1035](https://github.com/opencloud-eu/web/pull/1035)]
- fix(deps): update dependency md-editor-v3 to v5.8.4 [[#1044](https://github.com/opencloud-eu/web/pull/1044)]
- fix(deps): update dependency @sentry/vue to v10 [[#1043](https://github.com/opencloud-eu/web/pull/1043)]
- chore(deps): update node.js to v22.18.0 [[#1040](https://github.com/opencloud-eu/web/pull/1040)]
- chore(deps): update pnpm to v10.14.0 [[#1039](https://github.com/opencloud-eu/web/pull/1039)]
- chore(deps): update devdependencies (non-major) [[#1038](https://github.com/opencloud-eu/web/pull/1038)]
- chore(deps): update dependency pino-pretty to v13.1.1 [[#1032](https://github.com/opencloud-eu/web/pull/1032)]
- fix(deps): update dependency eslint-plugin-vue to v10.4.0 [[#1036](https://github.com/opencloud-eu/web/pull/1036)]
- chore(deps): bump pbkdf2 to 3.1.3 to fix CVE [[#993](https://github.com/opencloud-eu/web/pull/993)]
- fix(deps): update dependency zod to v4.0.14 [[#1031](https://github.com/opencloud-eu/web/pull/1031)]
- fix(deps): update dependency zod to v4.0.13 [[#1026](https://github.com/opencloud-eu/web/pull/1026)]
- fix(deps): update dependency @sentry/vue to v9.43.0 [[#1027](https://github.com/opencloud-eu/web/pull/1027)]
- fix(deps): update dependency md-editor-v3 to v5.8.3 [[#1025](https://github.com/opencloud-eu/web/pull/1025)]
- chore(deps): update dependency @types/luxon to v3.7.1 [[#1029](https://github.com/opencloud-eu/web/pull/1029)]
- chore(deps): update dependency @types/luxon to v3.7.0 [[#1023](https://github.com/opencloud-eu/web/pull/1023)]
- fix(deps): update dependency eslint-plugin-n to v17.21.3 [[#1015](https://github.com/opencloud-eu/web/pull/1015)]
- fix(deps): update dependency @vueuse/core to v13.6.0 [[#1019](https://github.com/opencloud-eu/web/pull/1019)]
- fix(deps): update dependency @sentry/vue to v9.42.1 [[#1020](https://github.com/opencloud-eu/web/pull/1020)]
- fix(deps): update dependency zod to v4.0.11 [[#1024](https://github.com/opencloud-eu/web/pull/1024)]
- chore(deps): update devdependencies (non-major) [[#1014](https://github.com/opencloud-eu/web/pull/1014)]
- fix(deps): update dependency @sentry/vue to v9.42.0 [[#1012](https://github.com/opencloud-eu/web/pull/1012)]
- chore(deps): update dependency vue-tsc to v3.0.4 [[#989](https://github.com/opencloud-eu/web/pull/989)]
- chore(deps): update traefik docker tag to v3.5.0 - autoclosed [[#1002](https://github.com/opencloud-eu/web/pull/1002)]
- fix(deps): update dependency zod to v4.0.10 [[#1007](https://github.com/opencloud-eu/web/pull/1007)]
- fix(deps): update dependency @sentry/vue to v9.41.0 [[#1009](https://github.com/opencloud-eu/web/pull/1009)]
- fix(deps): update dependency zod to v4.0.8 [[#1000](https://github.com/opencloud-eu/web/pull/1000)]
- fix(deps): update vue monorepo to v3.5.18 [[#990](https://github.com/opencloud-eu/web/pull/990)]
- fix(deps): update dependency axios to v1.11.0 [[#991](https://github.com/opencloud-eu/web/pull/991)]
- chore(deps): update dependency @cucumber/messages to v28.1.0 [[#984](https://github.com/opencloud-eu/web/pull/984)]
- fix(deps): update typescript-eslint monorepo to v8.38.0 [[#986](https://github.com/opencloud-eu/web/pull/986)]
- [full-ci] bump-opencloud-3.2.0. run all tests [[#983](https://github.com/opencloud-eu/web/pull/983)]
- fix(deps): update dependency md-editor-v3 to v5.8.2 [[#972](https://github.com/opencloud-eu/web/pull/972)]
- chore(deps): update dependency @cucumber/pretty-formatter to v2 [[#973](https://github.com/opencloud-eu/web/pull/973)]
- chore(deps): update devdependencies (non-major) [[#974](https://github.com/opencloud-eu/web/pull/974)]
- fix(deps): update dependency eslint-config-prettier to v10.1.8 [[#975](https://github.com/opencloud-eu/web/pull/975)]

## [3.2.0](https://github.com/opencloud-eu/web/releases/tag/v3.2.0) - 2025-07-21

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @fschade, @individual-it, @kulmann, @openclouders, @prashant-gurung899

### 🐛 Bug Fixes

- fix: markdown editor, adjust word break [[#976](https://github.com/opencloud-eu/web/pull/976)]
- fix: add missing quotes to modal titles [[#967](https://github.com/opencloud-eu/web/pull/967)]
- fix: show more details in trash overview filter when filtering is active [[#949](https://github.com/opencloud-eu/web/pull/949)]
- test: get rid of unit test warnings [Vue warn]: Component is missing … [[#950](https://github.com/opencloud-eu/web/pull/950)]
- fix: release branch fails due to prettier incompatible with auto gene… [[#946](https://github.com/opencloud-eu/web/pull/946)]
- chore(ci): use corepack for translation sync [[#945](https://github.com/opencloud-eu/web/pull/945)]
- fix(design-system): default colors for some of the icons [[#908](https://github.com/opencloud-eu/web/pull/908)]

### ✅ Tests

- e2e test. Empty trashbin using quick action [[#953](https://github.com/opencloud-eu/web/pull/953)]
- [full-ci] e2e tests. fix app-provider flaky test. Disable welcome popup [[#917](https://github.com/opencloud-eu/web/pull/917)]
- e2e tests. set space image using context menu [[#916](https://github.com/opencloud-eu/web/pull/916)]
- update keycloak tests [[#906](https://github.com/opencloud-eu/web/pull/906)]
- enable a11y tests in CI [[#886](https://github.com/opencloud-eu/web/pull/886)]
- [full-ci] flush all the build cache [[#838](https://github.com/opencloud-eu/web/pull/838)]

### 📈 Enhancement

- feat: consistent entity names in continuous text [[#919](https://github.com/opencloud-eu/web/pull/919)]
- Improve Trashbin  [[#905](https://github.com/opencloud-eu/web/pull/905)]
- feat: revert material design color hacks [[#912](https://github.com/opencloud-eu/web/pull/912)]
- feat: add context actions to trash [[#887](https://github.com/opencloud-eu/web/pull/887)]
- feat: improve visual representation on file name input errors [[#876](https://github.com/opencloud-eu/web/pull/876)]

### 📦️ Dependencies

- chore(deps): update collabora/code docker tag to v25.04.4.1.1 [[#965](https://github.com/opencloud-eu/web/pull/965)]
- chore(deps): update dependency vue-tsc to v3.0.2 [[#963](https://github.com/opencloud-eu/web/pull/963)]
- fix(deps): update dependency @sentry/vue to v9.40.0 [[#964](https://github.com/opencloud-eu/web/pull/964)]
- fix(deps): update dependency filesize to v11.0.2 [[#961](https://github.com/opencloud-eu/web/pull/961)]
- fix(deps): update dependency md-editor-v3 to v5.8.1 [[#957](https://github.com/opencloud-eu/web/pull/957)]
- chore(deps): update node.js to v22.17.1 [[#959](https://github.com/opencloud-eu/web/pull/959)]
- fix(deps): update dependency @sentry/vue to v9.39.0 [[#958](https://github.com/opencloud-eu/web/pull/958)]
- fix(deps): update typescript-eslint monorepo to v8.37.0 [[#955](https://github.com/opencloud-eu/web/pull/955)]
- fix(deps): update dependency filesize to v11 [[#939](https://github.com/opencloud-eu/web/pull/939)]
- chore(deps): update apache/tika docker tag to v3.2.1.0 [[#927](https://github.com/opencloud-eu/web/pull/927)]
- chore(deps): update traefik docker tag to v3.4.4 [[#947](https://github.com/opencloud-eu/web/pull/947)]
- fix(deps): update dependency md-editor-v3 to v5.8.0 [[#952](https://github.com/opencloud-eu/web/pull/952)]
- chore(deps): update devdependencies (non-major) [[#941](https://github.com/opencloud-eu/web/pull/941)]
- chore(deps): update dependency @cucumber/cucumber to v12 [[#951](https://github.com/opencloud-eu/web/pull/951)]
- fix(deps): update dependency @sentry/vue to v9.38.0 [[#938](https://github.com/opencloud-eu/web/pull/938)]
- chore(deps): update pnpm to v10.13.1 [[#921](https://github.com/opencloud-eu/web/pull/921)]
- fix(deps): update dependency @sentry/vue to v9.37.0 [[#922](https://github.com/opencloud-eu/web/pull/922)]
- chore(deps): update dependency @playwright/test to v1.54.0 [[#932](https://github.com/opencloud-eu/web/pull/932)]
- fix(deps): update dependency zod to v4 [[#926](https://github.com/opencloud-eu/web/pull/926)]
- fix(deps): update dependency luxon to v3.7.1 [[#925](https://github.com/opencloud-eu/web/pull/925)]
- fix(deps): update typescript-eslint monorepo to v8.36.0 [[#914](https://github.com/opencloud-eu/web/pull/914)]
- chore(deps): update dependency @cucumber/messages to v28 - autoclosed [[#913](https://github.com/opencloud-eu/web/pull/913)]
- chore(deps): update collabora/code docker tag to v25.04.3.2.1 [[#909](https://github.com/opencloud-eu/web/pull/909)]
- fix(deps): update dependency oidc-client-ts to v3.3.0 [[#901](https://github.com/opencloud-eu/web/pull/901)]
- chore(deps): update devdependencies (non-major) [[#888](https://github.com/opencloud-eu/web/pull/888)]
- fix(deps): update dependency @babel/eslint-parser to v7.28.0 [[#894](https://github.com/opencloud-eu/web/pull/894)]
- fix(deps): update dependency md-editor-v3 to v5.7.1 [[#900](https://github.com/opencloud-eu/web/pull/900)]
- fix(deps): update dependency @vavt/cm-extension to v1.10.1 [[#896](https://github.com/opencloud-eu/web/pull/896)]
- fix(deps): update dependency eslint-plugin-n to v17.21.0 [[#897](https://github.com/opencloud-eu/web/pull/897)]
- fix(deps): update dependency eslint-plugin-vue to v10.3.0 [[#898](https://github.com/opencloud-eu/web/pull/898)]
- fix(deps): update dependency zod to v3.25.75 [[#895](https://github.com/opencloud-eu/web/pull/895)]
- fix(deps): update dependency @sentry/vue to v9.35.0 [[#910](https://github.com/opencloud-eu/web/pull/910)]
- fix(deps): update dependency globals to v16.3.0 [[#899](https://github.com/opencloud-eu/web/pull/899)]
- fix(deps): update typescript-eslint monorepo to v8.35.1 [[#902](https://github.com/opencloud-eu/web/pull/902)]
- fix(deps): update dependency @pinia/testing to v1.0.2 [[#893](https://github.com/opencloud-eu/web/pull/893)]
- chore(deps): update dependency vue-tsc to v3 [[#883](https://github.com/opencloud-eu/web/pull/883)]
- chore(deps): update devdependencies (non-major) [[#884](https://github.com/opencloud-eu/web/pull/884)]
- fix(deps): update dependency @vueuse/core to v13.5.0 [[#885](https://github.com/opencloud-eu/web/pull/885)]
- fix(deps): update dependency @sentry/vue to v9.34.0 [[#882](https://github.com/opencloud-eu/web/pull/882)]
- chore(deps): update dependency style-dictionary to v5 [[#701](https://github.com/opencloud-eu/web/pull/701)]
- chore(deps): update collabora/code docker tag to v25.04.3.1.1 [[#775](https://github.com/opencloud-eu/web/pull/775)]
- fix(deps): update dependency @uppy/core to v4.4.7 [[#880](https://github.com/opencloud-eu/web/pull/880)]
- fix(deps): update dependency @sentry/vue to v9.33.0 [[#872](https://github.com/opencloud-eu/web/pull/872)]
- chore(deps): update pnpm to v10.12.4 [[#868](https://github.com/opencloud-eu/web/pull/868)]
- chore(deps): update traefik docker tag to v3.4.3 [[#869](https://github.com/opencloud-eu/web/pull/869)]
- chore(deps): update devdependencies (non-major) [[#867](https://github.com/opencloud-eu/web/pull/867)]
- [full-ci] bump-opencloud-3.1.0. run all tests [[#877](https://github.com/opencloud-eu/web/pull/877)]

## [3.1.0](https://github.com/opencloud-eu/web/releases/tag/v3.1.0) - 2025-06-27

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @individual-it, @kulmann

### ✨ Features

- feat: Collabora Save As and Export [[#859](https://github.com/opencloud-eu/web/pull/859)]
- feat: add open with context menu item [[#820](https://github.com/opencloud-eu/web/pull/820)]

### ✅ Tests

- setup opencloud-keycloak-ldap setup. fix test after changing space template image [[#851](https://github.com/opencloud-eu/web/pull/851)]
- [full-ci] detect and delete unused steps [[#840](https://github.com/opencloud-eu/web/pull/840)]
- [full-ci] fix app-provider tests [[#843](https://github.com/opencloud-eu/web/pull/843)]
- delete logo steps [[#834](https://github.com/opencloud-eu/web/pull/834)]
- open file using context menu [[#835](https://github.com/opencloud-eu/web/pull/835)]
- A11y tests [[#819](https://github.com/opencloud-eu/web/pull/819)]
- test: add unit tests for context menu drop [[#826](https://github.com/opencloud-eu/web/pull/826)]

### 🐛 Bug Fixes

- fix: upload space image broken [[#866](https://github.com/opencloud-eu/web/pull/866)]
- fix: context actions types [[#856](https://github.com/opencloud-eu/web/pull/856)]
- fix: open with context menu initial state [[#844](https://github.com/opencloud-eu/web/pull/844)]
- fix: tiles view accidentatly show space status indicators [[#828](https://github.com/opencloud-eu/web/pull/828)]
- fix: exclude public links from space member count [[#815](https://github.com/opencloud-eu/web/pull/815)]
- fix: space member count in space header component [[#812](https://github.com/opencloud-eu/web/pull/812)]

### 📈 Enhancement

- feat: add accessibility config link to user menu footer section [[#861](https://github.com/opencloud-eu/web/pull/861)]
- feat: add context menu action to remove space image [[#829](https://github.com/opencloud-eu/web/pull/829)]
- feat: brand color default space image [[#849](https://github.com/opencloud-eu/web/pull/849)]
- feat: add more supported formats to text editor [[#848](https://github.com/opencloud-eu/web/pull/848)]
- feat: add required mark to input fields that require a value to be set [[#798](https://github.com/opencloud-eu/web/pull/798)]

### 📦️ Dependencies

- fix(deps): update dependency @sentry/vue to v9.32.0 [[#860](https://github.com/opencloud-eu/web/pull/860)]
- fix(deps): update dependency @vitejs/plugin-vue to v6 [[#854](https://github.com/opencloud-eu/web/pull/854)]
- chore(deps): update dependency vite-plugin-static-copy to v3.1.0 [[#862](https://github.com/opencloud-eu/web/pull/862)]
- chore(deps): update node.js to v22.17.0 [[#857](https://github.com/opencloud-eu/web/pull/857)]
- chore(deps): update pnpm to v10.12.3 [[#855](https://github.com/opencloud-eu/web/pull/855)]
- fix(deps): update dependency @sentry/vue to v9.31.0 [[#850](https://github.com/opencloud-eu/web/pull/850)]
- fix(deps): update uppy monorepo [[#720](https://github.com/opencloud-eu/web/pull/720)]
- chore(deps): update devdependencies (non-major) [[#768](https://github.com/opencloud-eu/web/pull/768)]
- fix(deps): update vue monorepo to v3.5.17 [[#836](https://github.com/opencloud-eu/web/pull/836)]
- fix(deps): update dependency @sentry/vue to v9.30.0 [[#818](https://github.com/opencloud-eu/web/pull/818)]
- fix(deps): update dependency zod to v3.25.67 [[#823](https://github.com/opencloud-eu/web/pull/823)]
- fix(deps): update dependency @vueuse/core to v13.4.0 [[#837](https://github.com/opencloud-eu/web/pull/837)]
- chore(deps): update pnpm to v10.12.2 - autoclosed [[#842](https://github.com/opencloud-eu/web/pull/842)]
- fix(deps): update dependency axios to v1.10.0 [[#831](https://github.com/opencloud-eu/web/pull/831)]
- fix(deps): update dependency zod to v3.25.61 [[#817](https://github.com/opencloud-eu/web/pull/817)]
- fix(deps): update dependency @sentry/vue to v9.28.0 [[#766](https://github.com/opencloud-eu/web/pull/766)]
- chore(deps): update pnpm to v10.12.1 [[#809](https://github.com/opencloud-eu/web/pull/809)]
- fix(deps): update dependency pinia to v3.0.3 [[#797](https://github.com/opencloud-eu/web/pull/797)]
- fix(deps): update dependency zod to v3.25.59 [[#769](https://github.com/opencloud-eu/web/pull/769)]
- chore(deps): update dependency happy-dom to v18 [[#816](https://github.com/opencloud-eu/web/pull/816)]
- fix(deps): update vue monorepo to v3.5.16 [[#770](https://github.com/opencloud-eu/web/pull/770)]
- [full-ci]bump-opencloud-3.0.0 [[#814](https://github.com/opencloud-eu/web/pull/814)]

## [3.0.0](https://github.com/opencloud-eu/web/releases/tag/v3.0.0) - 2025-06-10

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @fschade, @kulmann, @tammi-23

### 💥 Breaking changes

- perf!: space permission loading [[#752](https://github.com/opencloud-eu/web/pull/752)]

### ✨ Features

- feat: show avatars across the webui [[#757](https://github.com/opencloud-eu/web/pull/757)]
- feat: extract first frame from gif, so space image cropping works fla… [[#747](https://github.com/opencloud-eu/web/pull/747)]
- feat: add profile pictures [[#626](https://github.com/opencloud-eu/web/pull/626)]
- feat: Added CalDAV URL to the Accountpage [[#693](https://github.com/opencloud-eu/web/pull/693)]
- feat: add cropping to space images [[#722](https://github.com/opencloud-eu/web/pull/722)]
- feat: polish account page design [[#707](https://github.com/opencloud-eu/web/pull/707)]

### 🐛 Bug Fixes

- fix: status column appears multiple times [[#806](https://github.com/opencloud-eu/web/pull/806)]
- fix: modal window doesn't close on browser navigation [[#783](https://github.com/opencloud-eu/web/pull/783)]
- fix: space quota not initial set [[#779](https://github.com/opencloud-eu/web/pull/779)]
- fix: avatar initials not shown in shares table [[#784](https://github.com/opencloud-eu/web/pull/784)]
- fix(admin-settings): broken update user space quota for users with sp… [[#774](https://github.com/opencloud-eu/web/pull/774)]
- fix: add resource name length check [[#776](https://github.com/opencloud-eu/web/pull/776)]
- fix: SpaceImageModal import [[#734](https://github.com/opencloud-eu/web/pull/734)]

### 📈 Enhancement

- feat: add keyboard support for space image and user avatar cropping [[#805](https://github.com/opencloud-eu/web/pull/805)]
- feat: adjust appreance of the group avatars in the admin settings [[#799](https://github.com/opencloud-eu/web/pull/799)]
- feat: change visual representation of stacked avatars [[#793](https://github.com/opencloud-eu/web/pull/793)]
- feat: show avatars in shares view [[#767](https://github.com/opencloud-eu/web/pull/767)]
- feat: polish account page followup [[#738](https://github.com/opencloud-eu/web/pull/738)]
- feat: remove space membership info in file list [[#721](https://github.com/opencloud-eu/web/pull/721)]

### ✅ Tests

- [full-ci] delete unused files for upload [[#795](https://github.com/opencloud-eu/web/pull/795)]
- e2e-tests. Check avatar tests in shares view [[#792](https://github.com/opencloud-eu/web/pull/792)]
- e2e tests. user profile photo [[#742](https://github.com/opencloud-eu/web/pull/742)]
- chore: add avatar upload tests [[#743](https://github.com/opencloud-eu/web/pull/743)]
- check ratio after cropping space image [[#731](https://github.com/opencloud-eu/web/pull/731)]
- disable write buffer for activity tests [[#727](https://github.com/opencloud-eu/web/pull/727)]

### 📦️ Dependencies

- Revert "fix(deps): update dependency eslint-plugin-n to v17.19.0" [[#810](https://github.com/opencloud-eu/web/pull/810)]
- chore(deps): update apache/tika docker tag to v3.2.0.0 [[#780](https://github.com/opencloud-eu/web/pull/780)]
- fix(deps): update dependency eslint-plugin-n to v17.19.0 [[#781](https://github.com/opencloud-eu/web/pull/781)]
- chore(deps): update pnpm to v10.11.1 [[#786](https://github.com/opencloud-eu/web/pull/786)]
- chore(deps): update dependency rollup-plugin-visualizer to v6 [[#746](https://github.com/opencloud-eu/web/pull/746)]
- fix(deps): update dependency focus-trap to v7.6.5 [[#763](https://github.com/opencloud-eu/web/pull/763)]
- chore(deps): update traefik docker tag to v3.4.1 [[#760](https://github.com/opencloud-eu/web/pull/760)]
- chore(deps): update dependency happy-dom to v17.5.6 [[#759](https://github.com/opencloud-eu/web/pull/759)]
- fix(deps): update dependency zod to v3.25.32 [[#764](https://github.com/opencloud-eu/web/pull/764)]
- fix(deps): update typescript-eslint monorepo to v8.33.0 [[#765](https://github.com/opencloud-eu/web/pull/765)]
- fix(deps): update dependency zod to v3.25.30 [[#739](https://github.com/opencloud-eu/web/pull/739)]
- fix(deps): update dependency @vueuse/core to v13.3.0 [[#758](https://github.com/opencloud-eu/web/pull/758)]
- chore(deps): update dependency @babel/core to v7.27.3 [[#754](https://github.com/opencloud-eu/web/pull/754)]
- fix(deps): update vue monorepo to v3.5.15 [[#755](https://github.com/opencloud-eu/web/pull/755)]
- chore(deps): update collabora/code docker tag to v25.04.2.1.1 [[#619](https://github.com/opencloud-eu/web/pull/619)]
- fix(deps): update dependency semver to v7.7.2 [[#680](https://github.com/opencloud-eu/web/pull/680)]
- chore(deps): update node.js to v22.16.0 [[#732](https://github.com/opencloud-eu/web/pull/732)]
- fix(deps): update dependency zod to v3.25.20 [[#733](https://github.com/opencloud-eu/web/pull/733)]
- fix(deps): update dependency md-editor-v3 to v5.6.0 [[#730](https://github.com/opencloud-eu/web/pull/730)]
- fix(deps): update dependency zod to v3.25.17 [[#729](https://github.com/opencloud-eu/web/pull/729)]
- fix(deps): update dependency zod to v3.25.13 [[#725](https://github.com/opencloud-eu/web/pull/725)]
- fix(deps): update dependency @sentry/vue to v9.22.0 [[#723](https://github.com/opencloud-eu/web/pull/723)]
- fix(deps): update dependency @sentry/vue to v9.20.0 [[#719](https://github.com/opencloud-eu/web/pull/719)]
- fix(deps): update uppy monorepo [[#703](https://github.com/opencloud-eu/web/pull/703)]
- chore(deps): update dependency commander to v14 [[#702](https://github.com/opencloud-eu/web/pull/702)]
- [full-ci] opencloud bump v 2.3.0. run all tests [[#714](https://github.com/opencloud-eu/web/pull/714)]
- fix(deps): update dependency @sentry/vue to v9.20.0 [[#710](https://github.com/opencloud-eu/web/pull/710)]
- fix(deps): update dependency dompurify to v3.2.6 - autoclosed [[#716](https://github.com/opencloud-eu/web/pull/716)]
- fix(deps): update dependency zod to v3.25.7 [[#712](https://github.com/opencloud-eu/web/pull/712)]
- chore(deps): update devdependencies (non-major) to v3.1.4 [[#715](https://github.com/opencloud-eu/web/pull/715)]

## [2.4.0](https://github.com/opencloud-eu/web/releases/tag/v2.4.0) - 2025-05-19

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @kulmann, @tammi-23

### ✨ Features

- feat(design-system): add required mark to text input component [[#675](https://github.com/opencloud-eu/web/pull/675)]
- feat: delete file from within preview app [[#616](https://github.com/opencloud-eu/web/pull/616)]
- feat: allow delete file within app [[#610](https://github.com/opencloud-eu/web/pull/610)]

### 🐛 Bug Fixes

- fix(design-system): text input error message icon position [[#691](https://github.com/opencloud-eu/web/pull/691)]
- Added better shift-click handling for files and folders [[#618](https://github.com/opencloud-eu/web/pull/618)]
- fix: minor design system issues and styling [[#686](https://github.com/opencloud-eu/web/pull/686)]
- fix(design-system): filled a button hover [[#682](https://github.com/opencloud-eu/web/pull/682)]
- fix(design-system): adjust primary and onPrimary color roles [[#669](https://github.com/opencloud-eu/web/pull/669)]
- fix: add missing icon for otp [[#667](https://github.com/opencloud-eu/web/pull/667)]
- fix: bring back the left top rounded corner in the app bar [[#647](https://github.com/opencloud-eu/web/pull/647)]
- fix: add fallback font [[#645](https://github.com/opencloud-eu/web/pull/645)]
- fix: preview user cannot delete file in the shared with me page (followup) [[#640](https://github.com/opencloud-eu/web/pull/640)]
- fix: opening previews in share spaces [[#639](https://github.com/opencloud-eu/web/pull/639)]
- fix: delete button in preview app media controls visible, even if permissions missions aren't granted [[#630](https://github.com/opencloud-eu/web/pull/630)]
- fix: preview user cannot delete file in the shared with me page [[#633](https://github.com/opencloud-eu/web/pull/633)]
- fix: embed mode allows to choose locations that are not accessible [[#621](https://github.com/opencloud-eu/web/pull/621)]
- fix: space description has a grey background [[#623](https://github.com/opencloud-eu/web/pull/623)]
- fix:open in app action is available inside an app [[#622](https://github.com/opencloud-eu/web/pull/622)]
- fix: chrome oh snap errors [[#578](https://github.com/opencloud-eu/web/pull/578)]
- fix: show remaining quota as unrestricted if quota is unrestricted [[#607](https://github.com/opencloud-eu/web/pull/607)]

### 📈 Enhancement

- feat(design-system): add OcColorInput component [[#684](https://github.com/opencloud-eu/web/pull/684)]
- feat(design-system): add file input component [[#678](https://github.com/opencloud-eu/web/pull/678)]
- feat(design-system): add option for icon url prefix [[#664](https://github.com/opencloud-eu/web/pull/664)]
- feat(design-system): make component types available for lib usage [[#654](https://github.com/opencloud-eu/web/pull/654)]

### 📚 Documentation

- docs(design-system): type install options [[#665](https://github.com/opencloud-eu/web/pull/665)]

### ✅ Tests

- upload folder via dragAndDrop [[#649](https://github.com/opencloud-eu/web/pull/649)]

### 📦️ Dependencies

- chore(deps): update devdependencies (non-major) [[#697](https://github.com/opencloud-eu/web/pull/697)]
- fix(deps): update dependency @vueuse/core to v13.2.0 [[#689](https://github.com/opencloud-eu/web/pull/689)]
- chore(deps): update pnpm to v10.11.0 [[#688](https://github.com/opencloud-eu/web/pull/688)]
- fix(deps): update dependency @sentry/vue to v9.19.0 [[#692](https://github.com/opencloud-eu/web/pull/692)]
- chore(deps): update node.js to v22.15.1 [[#695](https://github.com/opencloud-eu/web/pull/695)]
- chore(deps): update devdependencies (non-major) [[#694](https://github.com/opencloud-eu/web/pull/694)]
- fix(deps): update vue monorepo to v3.5.14 [[#696](https://github.com/opencloud-eu/web/pull/696)]
- fix(deps): update dependency @sentry/vue to v9.18.0 [[#683](https://github.com/opencloud-eu/web/pull/683)]
- fix(deps): update typescript-eslint monorepo to v8.32.1 [[#681](https://github.com/opencloud-eu/web/pull/681)]
- chore(deps): update dependency vite-plugin-static-copy to v3 [[#666](https://github.com/opencloud-eu/web/pull/666)]
- fix(deps): update dependency @sentry/vue to v9.17.0 [[#657](https://github.com/opencloud-eu/web/pull/657)]
- fix(deps): update dependency eslint-config-prettier to v10.1.5 - autoclosed [[#659](https://github.com/opencloud-eu/web/pull/659)]
- chore(deps): update devdependencies (non-major) [[#662](https://github.com/opencloud-eu/web/pull/662)]
- fix(deps): update dependency @sentry/vue to v9.16.1 [[#650](https://github.com/opencloud-eu/web/pull/650)]
- fix(deps): update dependency globals to v16.1.0 [[#644](https://github.com/opencloud-eu/web/pull/644)]
- fix(deps): update dependency eslint-config-prettier to v10.1.3 [[#643](https://github.com/opencloud-eu/web/pull/643)]
- chore(deps): update dependency @babel/preset-env to v7.27.2 [[#641](https://github.com/opencloud-eu/web/pull/641)]
- fix(deps): update typescript-eslint monorepo to v8.32.0 [[#604](https://github.com/opencloud-eu/web/pull/604)]
- chore(deps): update devdependencies (non-major) [[#632](https://github.com/opencloud-eu/web/pull/632)]
- chore(deps): update traefik docker tag to v3.4.0 [[#637](https://github.com/opencloud-eu/web/pull/637)]
- fix(deps): update dependency zod to v3.24.4 [[#627](https://github.com/opencloud-eu/web/pull/627)]
- chore(deps): update devdependencies (non-major) [[#620](https://github.com/opencloud-eu/web/pull/620)]
- fix(deps): update dependency @sentry/vue to v9.15.0 [[#585](https://github.com/opencloud-eu/web/pull/585)]
- chore(deps): update devdependencies (non-major) [[#584](https://github.com/opencloud-eu/web/pull/584)]

## [2.3.0](https://github.com/opencloud-eu/web/releases/tag/v2.3.0) - 2025-04-28

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @amrita-shrestha, @individual-it, @tammi-23

### ✨ Features

- feat: adjust sidebar preview in the spaces view, so they look equal as the tiles [[#512](https://github.com/opencloud-eu/web/pull/512)]

### 🐛 Bug Fixes

- fix: remove outline on markdown editor and make input and preview are… [[#586](https://github.com/opencloud-eu/web/pull/586)]
- fix: added oc-text-truncate to avoid line overflows in search preview [[#553](https://github.com/opencloud-eu/web/pull/553)]
- fix: removed unnecessary oc-text-truncate to avoid a cut off [[#551](https://github.com/opencloud-eu/web/pull/551)]
- fix: added avatar styling and truncated user name to avoid compressed… [[#550](https://github.com/opencloud-eu/web/pull/550)]
- fix: added padding to readonly-text-editor [[#549](https://github.com/opencloud-eu/web/pull/549)]
- fix: introduce web applications link [[#543](https://github.com/opencloud-eu/web/pull/543)]
- fix: reintroduce ct helper read more links [[#536](https://github.com/opencloud-eu/web/pull/536)]
- fix: use native fetch for downloading archives [[#520](https://github.com/opencloud-eu/web/pull/520)]
- fix: copy permanent link available in trash [[#509](https://github.com/opencloud-eu/web/pull/509)]

### 📈 Enhancement

- feat: disabled preview for txt files [[#555](https://github.com/opencloud-eu/web/pull/555)]

### 📚 Documentation

- docs: fix 404 links in readme [[#538](https://github.com/opencloud-eu/web/pull/538)]
- chore: remove dev docs, since added to opencloud-eu/opencloud repo [[#523](https://github.com/opencloud-eu/web/pull/523)]

### ✅ Tests

- download big archive [[#532](https://github.com/opencloud-eu/web/pull/532)]
- test for #453 [[#505](https://github.com/opencloud-eu/web/pull/505)]

### 📦️ Dependencies

- chore(deps): update pnpm to v10.10.0 [[#597](https://github.com/opencloud-eu/web/pull/597)]
- fix(deps): update dependency vue-router to v4.5.1 [[#595](https://github.com/opencloud-eu/web/pull/595)]
- fix(deps): update dependency axios to v1.9.0 [[#589](https://github.com/opencloud-eu/web/pull/589)]
- chore(deps): update node.js to v22.15.0 [[#583](https://github.com/opencloud-eu/web/pull/583)]
- chore(deps): update dependency vue-tsc to v2.2.10 [[#581](https://github.com/opencloud-eu/web/pull/581)]
- chore(deps): update dependency yaml to v2.7.1 [[#579](https://github.com/opencloud-eu/web/pull/579)]
- fix(deps): update dependency @vavt/cm-extension to v1.9.1 [[#571](https://github.com/opencloud-eu/web/pull/571)]
- fix(deps): update dependency dompurify to v3.2.5 [[#572](https://github.com/opencloud-eu/web/pull/572)]
- chore(deps): update pnpm to v10.9.0 [[#577](https://github.com/opencloud-eu/web/pull/577)]
- fix(deps): update dependency @pinia/testing to v1.0.1 [[#570](https://github.com/opencloud-eu/web/pull/570)]
- chore(deps): update devdependencies (non-major) [[#567](https://github.com/opencloud-eu/web/pull/567)]
- chore(deps): update traefik docker tag to v3.3.6 [[#569](https://github.com/opencloud-eu/web/pull/569)]
- fix(deps): update dependency eslint-config-prettier to v10.1.2 [[#573](https://github.com/opencloud-eu/web/pull/573)]
- fix(deps): update typescript-eslint monorepo to v8.31.0 [[#575](https://github.com/opencloud-eu/web/pull/575)]
- chore(deps): update devdependencies (non-major) [[#563](https://github.com/opencloud-eu/web/pull/563)]
- fix(deps): update dependency @sentry/vue to v9.13.0 [[#560](https://github.com/opencloud-eu/web/pull/560)]
- fix(deps): update dependency zod to v3.24.3 [[#562](https://github.com/opencloud-eu/web/pull/562)]
- chore(deps): update devdependencies (non-major) [[#557](https://github.com/opencloud-eu/web/pull/557)]
- fix(deps): update uppy monorepo [[#521](https://github.com/opencloud-eu/web/pull/521)]
- chore(deps): update devdependencies (non-major) [[#552](https://github.com/opencloud-eu/web/pull/552)]
- chore(deps): update collabora/code docker tag to v24.04.13.3.1 [[#542](https://github.com/opencloud-eu/web/pull/542)]
- chore(deps): update pnpm to v10.8.1 [[#547](https://github.com/opencloud-eu/web/pull/547)]
- chore(deps): update devdependencies (non-major) [[#544](https://github.com/opencloud-eu/web/pull/544)]
- chore(deps): update devdependencies (non-major) [[#529](https://github.com/opencloud-eu/web/pull/529)]
- fix(deps): update dependency @sentry/vue to v9.12.0 [[#522](https://github.com/opencloud-eu/web/pull/522)]
- fix(deps): update dependency pinia to v3.0.2 [[#531](https://github.com/opencloud-eu/web/pull/531)]
- fix(deps): update dependency @vueuse/core to v13.1.0 [[#519](https://github.com/opencloud-eu/web/pull/519)]
- chore(deps): update pnpm to v10.8.0 [[#517](https://github.com/opencloud-eu/web/pull/517)]
- chore(deps): update devdependencies (non-major) [[#506](https://github.com/opencloud-eu/web/pull/506)]

## [2.2.0](https://github.com/opencloud-eu/web/releases/tag/v2.2.0) - 2025-04-04

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @amrita-shrestha, @individual-it, @kulmann

### 🐛 Bug Fixes

- fix(design-system): design system live doc blocks [[#493](https://github.com/opencloud-eu/web/pull/493)]
- fix(files): truncation on long link names [[#481](https://github.com/opencloud-eu/web/pull/481)]
- fix: remove zoom indicator to avoid confusion [[#482](https://github.com/opencloud-eu/web/pull/482)]
- fix: spaces overview item count [[#480](https://github.com/opencloud-eu/web/pull/480)]
- fix: hide request-id when it's undefined [[#469](https://github.com/opencloud-eu/web/pull/469)]
- fix: web doesn't return to correct page (pagination) after closing app [[#466](https://github.com/opencloud-eu/web/pull/466)]
- fix: archive download with archives >2GB [[#465](https://github.com/opencloud-eu/web/pull/465)]
- fix: post-processing indicator not updating [[#444](https://github.com/opencloud-eu/web/pull/444)]
- fix: Don't show backend edition when not set [[#442](https://github.com/opencloud-eu/web/pull/442)]

### ✅ Tests

- [full-ci]use Playwright api instead of node fetch [[#486](https://github.com/opencloud-eu/web/pull/486)]

### 📈 Enhancement

- feat: add hint for tag searching [[#475](https://github.com/opencloud-eu/web/pull/475)]
- feat: make meta data panels more appealing [[#472](https://github.com/opencloud-eu/web/pull/472)]
- feat: replace reset icon in preview app [[#468](https://github.com/opencloud-eu/web/pull/468)]
- feat: change plain view button color [[#455](https://github.com/opencloud-eu/web/pull/455)]

### 📦️ Dependencies

- fix(deps): update dependency @sentry/vue to v9.11.0 [[#496](https://github.com/opencloud-eu/web/pull/496)]
- chore(deps): update devdependencies (non-major) [[#498](https://github.com/opencloud-eu/web/pull/498)]
- chore(deps): update devdependencies (non-major) [[#495](https://github.com/opencloud-eu/web/pull/495)]
- chore(deps): update devdependencies (non-major) [[#491](https://github.com/opencloud-eu/web/pull/491)]
- chore(deps): bump @babel/runtime to v7.27.0 [[#477](https://github.com/opencloud-eu/web/pull/477)]
- chore(deps): update pnpm to v10.7.1 [[#476](https://github.com/opencloud-eu/web/pull/476)]
- chore(deps): update devdependencies (non-major) [[#474](https://github.com/opencloud-eu/web/pull/474)]
- chore(deps): update devdependencies (non-major) [[#451](https://github.com/opencloud-eu/web/pull/451)]
- fix(deps): update dependency @sentry/vue to v9.10.1 [[#450](https://github.com/opencloud-eu/web/pull/450)]
- fix(deps): update dependency @vavt/cm-extension to v1.9.0 [[#447](https://github.com/opencloud-eu/web/pull/447)]
- fix(deps): update dependency luxon to v3.6.1 [[#463](https://github.com/opencloud-eu/web/pull/463)]
- chore(deps): update dependency vite to v6.2.4 [security] [[#461](https://github.com/opencloud-eu/web/pull/461)]
- chore(deps): update traefik docker tag to v3.3.5 [[#462](https://github.com/opencloud-eu/web/pull/462)]
- fix(deps): update typescript-eslint monorepo to v8.29.0 [[#464](https://github.com/opencloud-eu/web/pull/464)]
- fix(deps): update dependency @sentry/vue to v9.10.0 [[#446](https://github.com/opencloud-eu/web/pull/446)]
- chore(deps): update dependency @types/semver to v7.7.0 [[#439](https://github.com/opencloud-eu/web/pull/439)]

## [2.1.0](https://github.com/opencloud-eu/web/releases/tag/v2.1.0) - 2025-03-26

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @PrajwolAmatya, @ScharfViktor, @aduffeck, @individual-it, @kulmann, @micbar, @prashant-gurung899

### 📈 Enhancement

- feat(admin-settings): remove appearance section from General page [[#432](https://github.com/opencloud-eu/web/pull/432)]
- feat: space readme loading indicator [[#408](https://github.com/opencloud-eu/web/pull/408)]
- feat: space image loading indicator [[#398](https://github.com/opencloud-eu/web/pull/398)]
- feat: Make app token "label" field available to users [[#393](https://github.com/opencloud-eu/web/pull/393)]
- feat(runtime): enhance app token modal copy view styling [[#386](https://github.com/opencloud-eu/web/pull/386)]
- feat: Use oc-timeline for activities and versions panel [[#366](https://github.com/opencloud-eu/web/pull/366)]
- feat: show 'Personal' instead of username in right side bar [[#346](https://github.com/opencloud-eu/web/pull/346)]

### 📚 Documentation

- fix: remove invalid doc links [[#430](https://github.com/opencloud-eu/web/pull/430)]

### 🐛 Bug Fixes

- fix(design-system): align disabled select appearance with other inputs [[#425](https://github.com/opencloud-eu/web/pull/425)]
- fix(files): hide 'Paste here' label with limited screen space [[#421](https://github.com/opencloud-eu/web/pull/421)]
- fix(external): shared files opening with secure view [[#418](https://github.com/opencloud-eu/web/pull/418)]
- fix: various hovers and small visual glitches [[#395](https://github.com/opencloud-eu/web/pull/395)]
- fix(pkg): space quota background color [[#390](https://github.com/opencloud-eu/web/pull/390)]
- fix(pkg): add missing delete queue to tiles view [[#389](https://github.com/opencloud-eu/web/pull/389)]
- fix(files): copy pasting items into current folder [[#381](https://github.com/opencloud-eu/web/pull/381)]
- fix: select all checkbox in spaces tiles view [[#363](https://github.com/opencloud-eu/web/pull/363)]
- fix: table header overflows content [[#384](https://github.com/opencloud-eu/web/pull/384)]
- fix(admin-settings): outline on space member filter input [[#383](https://github.com/opencloud-eu/web/pull/383)]
- fix(pkg): pixelated previews after searching [[#379](https://github.com/opencloud-eu/web/pull/379)]
- fix(design-system): jumpyness when focusing password input [[#377](https://github.com/opencloud-eu/web/pull/377)]
- fix(files): outline on space member filter input [[#368](https://github.com/opencloud-eu/web/pull/368)]
- fix: Show disabled spaces switch in wrong order [[#367](https://github.com/opencloud-eu/web/pull/367)]
- fix: prevent app tokens from showing in public link settings [[#365](https://github.com/opencloud-eu/web/pull/365)]
- fix: file, folder and space count in right sidebar [[#360](https://github.com/opencloud-eu/web/pull/360)]
- fix(files): deletion date in file details [[#358](https://github.com/opencloud-eu/web/pull/358)]

### ✅ Tests

- test: delete unused uuids [[#378](https://github.com/opencloud-eu/web/pull/378)]
- test: Be less strict when waiting for the "change quota" responses [[#364](https://github.com/opencloud-eu/web/pull/364)]

### 📦️ Dependencies

- chore(deps): update pnpm to v10.7.0 [[#436](https://github.com/opencloud-eu/web/pull/436)]
- fix(deps): update dependency luxon to v3.6.0 [[#427](https://github.com/opencloud-eu/web/pull/427)]
- fix(deps): update dependency eslint-plugin-n to v17.17.0 [[#428](https://github.com/opencloud-eu/web/pull/428)]
- chore(deps): update collabora/code docker tag to v24.04.13.2.1 [[#267](https://github.com/opencloud-eu/web/pull/267)]
- fix(deps): update dependency @sentry/vue to v9.9.0 [[#410](https://github.com/opencloud-eu/web/pull/410)]
- fix(deps): update dependency md-editor-v3 to v5.4.5 [[#417](https://github.com/opencloud-eu/web/pull/417)]
- fix(deps): update dependency @babel/eslint-parser to v7.27.0 [[#409](https://github.com/opencloud-eu/web/pull/409)]
- fix(deps): update typescript-eslint monorepo to v8.28.0 [[#411](https://github.com/opencloud-eu/web/pull/411)]
- fix(deps): update dependency md-editor-v3 to v5.4.4 [[#394](https://github.com/opencloud-eu/web/pull/394)]
- chore(deps): update dependency vite to v6.2.3 [[#405](https://github.com/opencloud-eu/web/pull/405)]
- fix(deps): update dependency @sentry/vue to v9.8.0 [[#391](https://github.com/opencloud-eu/web/pull/391)]
- chore(deps): update dependency eslint to v9.23.0 [[#401](https://github.com/opencloud-eu/web/pull/401)]
- fix(deps): update dependency oidc-client-ts to v3.2.0 [[#316](https://github.com/opencloud-eu/web/pull/316)]
- fix(deps): update dependency @sentry/vue to v9.6.1 [[#362](https://github.com/opencloud-eu/web/pull/362)]
- fix(deps): update dependency axios to v1.8.4 [[#373](https://github.com/opencloud-eu/web/pull/373)]
- fix(deps): update typescript-eslint monorepo to v8.27.0 [[#375](https://github.com/opencloud-eu/web/pull/375)]
- chore(deps): update pnpm to v10.6.5 [[#369](https://github.com/opencloud-eu/web/pull/369)]
- fix(deps): update dependency @uppy/core to v4.4.3 [[#320](https://github.com/opencloud-eu/web/pull/320)]
- fix(deps): update dependency md-editor-v3 to v5.4.2 [[#325](https://github.com/opencloud-eu/web/pull/325)]
- chore(deps): update devdependencies (non-major) [[#342](https://github.com/opencloud-eu/web/pull/342)]
- fix(deps): update dependency @sentry/vue to v9.6.0 - autoclosed [[#338](https://github.com/opencloud-eu/web/pull/338)]
- chore(deps): update pnpm to v10.6.4 [[#323](https://github.com/opencloud-eu/web/pull/323)]

## [2.0.0](https://github.com/opencloud-eu/web/releases/tag/v2.0.0) - 2025-03-18

### ❤️ Thanks to all contributors! ❤️

@AlexAndBear, @JammingBen, @ScharfViktor, @individual-it, @kulmann, @micbar

### 💥 Breaking changes

- Material design [[#291](https://github.com/opencloud-eu/web/pull/291)]

### 📚 Documentation

- feat: add ready release go [[#333](https://github.com/opencloud-eu/web/pull/333)]
- [design-system]: Add docs for component api [[#205](https://github.com/opencloud-eu/web/pull/205)]

### ✅ Tests

- [e2e] Fix flaky collaboration sharing e2e test [[#329](https://github.com/opencloud-eu/web/pull/329)]
- [e2e] Fix e2e tests for CI [[#322](https://github.com/opencloud-eu/web/pull/322)]
- [e2e] Fix e2e tests for CI [[#321](https://github.com/opencloud-eu/web/pull/321)]
- [e2e] Allow space activities to be checked by regex [[#319](https://github.com/opencloud-eu/web/pull/319)]
- [e2e] Fix username in e2e test [[#318](https://github.com/opencloud-eu/web/pull/318)]
- [e2e] Fix typo in env variable [[#317](https://github.com/opencloud-eu/web/pull/317)]
- Fix unit tests for upload info [[#314](https://github.com/opencloud-eu/web/pull/314)]
- Fix test when admin creates spaces in parallel [[#281](https://github.com/opencloud-eu/web/pull/281)]
- Fix useLoadPreview unit tests [[#279](https://github.com/opencloud-eu/web/pull/279)]
- Add unit test: allow email address as user name in user creation form [[#272](https://github.com/opencloud-eu/web/pull/272)]

### 🐛 Bug Fixes

- Minor style fixes [[#326](https://github.com/opencloud-eu/web/pull/326)]
- Fix jumpyness between login and plain view [[#313](https://github.com/opencloud-eu/web/pull/313)]
- Fix mark highlight does not work while searching users [[#309](https://github.com/opencloud-eu/web/pull/309)]
- Fix: auto focus on text editor not present [[#305](https://github.com/opencloud-eu/web/pull/305)]
- Fix: edit space icon not centered [[#304](https://github.com/opencloud-eu/web/pull/304)]
- Fix typo [[#283](https://github.com/opencloud-eu/web/pull/283)]
- Add publicLinkType to public space resource [[#277](https://github.com/opencloud-eu/web/pull/277)]
- Fix empty public link or OCM share page title [[#270](https://github.com/opencloud-eu/web/pull/270)]
- Fix: regex does not allow email addresses as username [[#268](https://github.com/opencloud-eu/web/pull/268)]
- Fix space icon sizing with fallback image [[#252](https://github.com/opencloud-eu/web/pull/252)]
- Fix sorting in spaces view may crash the application [[#255](https://github.com/opencloud-eu/web/pull/255)]
- Fix empty file list [[#254](https://github.com/opencloud-eu/web/pull/254)]
- Fix pwa icon [[#241](https://github.com/opencloud-eu/web/pull/241)]

### 📈 Enhancement

- Increase copied to clipboard timeout [[#312](https://github.com/opencloud-eu/web/pull/312)]
- Fix right sidebar snapping in app wrapper [[#311](https://github.com/opencloud-eu/web/pull/311)]
- Enhance string when upload completed [[#310](https://github.com/opencloud-eu/web/pull/310)]
- Add toolbar with undo and next to text editor [[#306](https://github.com/opencloud-eu/web/pull/306)]
- Don't show password while using generate password method [[#300](https://github.com/opencloud-eu/web/pull/300)]
- Redesign tooltips [[#296](https://github.com/opencloud-eu/web/pull/296)]
- Optimize sidebar behaviour on mobile devices [[#251](https://github.com/opencloud-eu/web/pull/251)]
- Tiles view, replace sort select with less visual obstrutive filter-chip [[#245](https://github.com/opencloud-eu/web/pull/245)]
- Replace oc-select chevron icon and align vertical [[#236](https://github.com/opencloud-eu/web/pull/236)]
- Move include disabled spaces to table settings [[#235](https://github.com/opencloud-eu/web/pull/235)]
- Cut off long urls (including b64 images) [[#229](https://github.com/opencloud-eu/web/pull/229)]
- Enable b64 image upload support [[#225](https://github.com/opencloud-eu/web/pull/225)]

### 📦️ Dependencies

- fix(deps): update babel monorepo to v7.26.10 [[#307](https://github.com/opencloud-eu/web/pull/307)]
- fix(deps): update dependency axios to v1.8.3 [[#293](https://github.com/opencloud-eu/web/pull/293)]
- chore(deps): update dependency happy-dom to v17.4.4 [[#308](https://github.com/opencloud-eu/web/pull/308)]
- fix(deps): update dependency prismjs to v1.30.0 [security] - autoclosed [[#303](https://github.com/opencloud-eu/web/pull/303)]
- fix(deps): update typescript-eslint monorepo to v8.26.1 [[#301](https://github.com/opencloud-eu/web/pull/301)]
- fix(deps): update dependency @sentry/vue to v9.5.0 [[#288](https://github.com/opencloud-eu/web/pull/288)]
- chore(deps): update dependency @playwright/test to v1.51.0 [[#286](https://github.com/opencloud-eu/web/pull/286)]
- fix(deps): update dependency @vueuse/core to v13 [[#298](https://github.com/opencloud-eu/web/pull/298)]
- chore(deps): update dependency vite to v6.2.1 [[#289](https://github.com/opencloud-eu/web/pull/289)]
- chore(deps): update dependency eslint to v9.22.0 [[#297](https://github.com/opencloud-eu/web/pull/297)]
- chore(deps): update vitest monorepo to v3.0.8 [[#285](https://github.com/opencloud-eu/web/pull/285)]
- fix(deps): update dependency axios to v1.8.2 [security] [[#299](https://github.com/opencloud-eu/web/pull/299)]
- chore(deps): update pnpm to v10.6.2 [[#287](https://github.com/opencloud-eu/web/pull/287)]
- fix(deps): update dependency eslint-config-prettier to v10.1.1 [[#290](https://github.com/opencloud-eu/web/pull/290)]
- chore(deps): update dependency happy-dom to v17.4.3 [[#220](https://github.com/opencloud-eu/web/pull/220)]
- chore(deps): update dependency stylelint to v16.15.0 [[#258](https://github.com/opencloud-eu/web/pull/258)]
- fix(deps): update dependency @vueuse/core to v12.8.2 [[#280](https://github.com/opencloud-eu/web/pull/280)]
- fix(deps): update dependency @sentry/vue to v9.4.0 [[#282](https://github.com/opencloud-eu/web/pull/282)]
- fix(deps): update dependency @sentry/vue to v9.3.0 [[#257](https://github.com/opencloud-eu/web/pull/257)]
- chore(deps): update dependency vite-plugin-static-copy to v2.3.0 [[#256](https://github.com/opencloud-eu/web/pull/256)]
- fix(deps): update dependency eslint-plugin-n to v17.16.2 [[#274](https://github.com/opencloud-eu/web/pull/274)]
- chore(deps): update dependency vue-tsc to v2.2.8 [[#261](https://github.com/opencloud-eu/web/pull/261)]
- fix(deps): update dependency eslint-plugin-vue to v10 [[#276](https://github.com/opencloud-eu/web/pull/276)]
- chore(deps): update dependency vite-plugin-dts to v4.5.3 [[#264](https://github.com/opencloud-eu/web/pull/264)]
- chore(deps): update dependency typescript to v5.8.2 [[#259](https://github.com/opencloud-eu/web/pull/259)]
- fix(deps): update dependency eslint-plugin-n to v17.16.1 [[#263](https://github.com/opencloud-eu/web/pull/263)]
- fix(deps): update dependency prettier to v3.5.3 [[#265](https://github.com/opencloud-eu/web/pull/265)]
- fix(deps): update typescript-eslint monorepo to v8.26.0 [[#271](https://github.com/opencloud-eu/web/pull/271)]
- chore(deps): update dependency vite-plugin-dts to v4.5.1 [[#253](https://github.com/opencloud-eu/web/pull/253)]
- chore(deps): update pnpm to v10 [[#130](https://github.com/opencloud-eu/web/pull/130)]
- fix(deps): update dependency vue-router to v4.5.0 [[#119](https://github.com/opencloud-eu/web/pull/119)]
- chore(deps): update dependency vite-plugin-dts to v4.5.0 [[#96](https://github.com/opencloud-eu/web/pull/96)]
- fix(deps): update dependency axios to v1.8.1 [[#246](https://github.com/opencloud-eu/web/pull/246)]
- fix(deps): update dependency eslint-config-prettier to v10.0.2 [[#247](https://github.com/opencloud-eu/web/pull/247)]
- chore(deps): update dependency sass to v1.85.1 [[#233](https://github.com/opencloud-eu/web/pull/233)]
- fix(deps): update dependency @uppy/xhr-upload to v4.3.3 [[#237](https://github.com/opencloud-eu/web/pull/237)]
- chore(deps): update vitest monorepo to v3.0.7 [[#230](https://github.com/opencloud-eu/web/pull/230)]
- fix(deps): update dependency axios to v1.8.0 [[#243](https://github.com/opencloud-eu/web/pull/243)]
- fix(deps): update dependency @sentry/vue to v9.2.0 [[#231](https://github.com/opencloud-eu/web/pull/231)]
- fix(deps): update typescript-eslint monorepo to v8.25.0 [[#232](https://github.com/opencloud-eu/web/pull/232)]
- chore(deps): update dependency vite to v6.2.0 [[#234](https://github.com/opencloud-eu/web/pull/234)]
- chore(deps): update collabora/code docker tag to v24.04.12.4.1 [[#240](https://github.com/opencloud-eu/web/pull/240)]
- chore(deps): update traefik docker tag to v3.3.4 [[#242](https://github.com/opencloud-eu/web/pull/242)]
- chore(deps): update pnpm to v9.15.6 [[#227](https://github.com/opencloud-eu/web/pull/227)]
- fix(deps): update dependency prettier to v3.5.2 [[#222](https://github.com/opencloud-eu/web/pull/222)]
