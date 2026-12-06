# Apple component foundation

Cieo owns the reusable Swift source. `CieoUI` depends only on the Cieo motion engine; the complete 550-recipe native catalog lives in `CieoAtoms` (which depends on `Cieo` and `CieoUI` so recipes can adopt shared theme, typography, metrics, `RenderPolicy` and `FlowStack` foundations). `CieoGallery` exposes both that catalog and the reusable controls—covered by `CieoGalleryTests`—without changing authentication.

The [catalog migration receipt](catalog-inventory.md) records current recipe identities and source hashes; it does not establish production component readiness.

## Contents

- [Implementation contract](#implementation-contract)
- [Rendering and acceptance](#rendering-and-acceptance)
- [Interactive gallery](#interactive-gallery)
- [Soft surfaces](#soft-surfaces)
- [Host configuration and semantic copy](#host-configuration-and-semantic-copy)
- [Display type, color blocks and cuts](#display-type-color-blocks-and-cuts)
- [Slots, not hard-coded styling](#slots-not-hard-coded-styling)
- [Social, audio and engagement](#social-audio-and-engagement)
- [Press and hold, and status chips](#press-and-hold-and-status-chips)
- [Haptics and drag to reorder](#haptics-and-drag-to-reorder)
- [Consumer rollout boundary](#consumer-rollout-boundary)
- [Documentation ownership](#documentation-ownership)
- [Editorial frames](#editorial-frames)
- [Wave 2 physics, state, agents, styles and adaptive gallery](#wave-2-physics-state-agents-styles-and-adaptive-gallery)

## Implementation contract

1. Foundations own semantic palette, spacing and the rendering policy.
2. Atoms style native controls and provide a decorative, optional Metal surface.
3. Molecules combine labels, controls and truthful status messages.
4. Organisms compose state panels and content sections, leaving data and actions with the host.
5. A portable runtime snapshot mirrors the exact core/UI sources into the Apple starter, with revision and content hashes checked before builds.

Keep iOS 17/macOS 14 support, system text scaling, native keyboard/focus behavior and stable identities. Building CieoUI requires Xcode 16 or later for the back-deployed `@Entry` macro; verification uses Xcode 27. Reduce Motion disables movement: every component and recipe animates through `.motion(preset)`, `withMotion(_:reduceMotion:)` or `.motionAnimation(_:value:)`, never a SwiftUI default spring (those overshoot), and single delays read `Motion.lag` and `Motion.exit`. `scripts/check-swift-motion.sh` enforces this in the `swift` CI job; staggered per-item delays are not yet tokenized. Background, Low Power Mode, increased contrast and reduced transparency constrain optional graphics. Production controls own no display links, perpetual animation, full-screen blur, forced rasterization or authentication. Selected reference recipes can demonstrate ongoing motion; metadata rows never create those views and inactive detail views unmount their content.

## Rendering and acceptance

Use SwiftUI transforms and narrow Cieo springs for interaction. An opt-in, bounded Metal color effect highlights decorative geometry only; it never processes text, controls or identity content. Its static fallback carries the same meaning. Apple documents [shader effects](https://developer.apple.com/documentation/swiftui/shader), [bundle lookup](https://developer.apple.com/documentation/swiftui/shaderlibrary/bundle(_:)) and [offscreen drawing costs](https://developer.apple.com/documentation/swiftui/view/drawinggroup(opaque:colormode:)). Native rendering is not a frame-rate guarantee.

Acceptance requires the Cieo full package and web gates, policy regression tests, exact mirror verification, the starter's existing auth gate, and an unsigned simulator build including Metal resources. Rendered compact/large-text/dark-mode and Reduce Motion observations are separate from compilation. Physical-device GPU, energy and hitch measurements remain separate evidence; do not invent them from simulator or source checks.

## Interactive gallery

The optional `CieoGallery` product contains local fixtures and no authentication dependency. Its opening screen searches all 550 recipes, filters by searchable category (with `MotionAtomInfo` supporting optional `layer`, `pack`, `families` and `formula` metadata) and provides Saved and Recent collections. Each detail instantiates one recipe on a stationary, vertically scrolling canvas. Pause/Resume and Replay remain outside scrolling content, and recipe notes open separately. Inactive or paused details unmount their preview. Native Liquid Glass styles preview controls on iOS/macOS 26+, with an opaque fallback for Reduce Transparency and older systems. Foundations & controls opens motion replay, atoms, molecules, editorial & display pieces (`EditorialExamples.swift`) and composed patterns, and its Theme & Rendering sheet includes a live 7-brand and 3-ground preset switcher. The production `CieoUI` product includes ActionButton, ProgressRing, SelectionChip, SearchField, PreferenceRow, ExpandablePanel and TaskPanel alongside the editorial, social, audio and messaging components. Hosts own bindings, asynchronous work and cancellation.

Spring tracks use the shared Snap/Base/Soft/Lazy presets (`SpringPreset(w:zeta:)` supports exact analytical underdamped motion for `zeta` in `0.7...1.0` while keeping `zeta == 1.0` critically damped, `Animation.motion(_:initialVelocity:)` and `withMotion(_:initialVelocity:reduceMotion:_:)` forward release velocity, `EdgesIndicator.Axis` tracks `.horizontal`, `.vertical` or `.both` with trailing-edge lag, and `MotionSchedule` steps at 120 Hz until `restTime` so idle CPU is zero). The Metal highlight accepts finite progress and remains opt-in in production. The gallery opts in explicitly; system accessibility, scene inactivity and Low Power Mode still disable effects. There are no continuous animation loops. The demo provides a reduced-motion preview in Rendering settings.

## Soft surfaces

Gallery specimens and production atoms have no decorative exterior outlines. Neutral recipe outlines use filled surfaces. Control selection and error outlines use translucent state fills. Focus indicators, progress arcs, charts and illustration geometry retain meaningful drawing strokes. The source inventory and generated index are tested as an exact union, including ten formerly unindexed Chrome recipes. Shared hardware-keyboard adapters use the iOS 17/macOS 14 key-press API.

The complete portable export includes CieoAtoms and its registry tests. Native source inclusion and compilation do not establish visual or performance acceptance for every recipe.

## Host configuration and semantic copy

[ComponentConfiguration](../Sources/CieoUI/Foundations/ComponentConfiguration.swift)
adds `ComponentTypography` (action, selection, field, fieldLabel), immutable
`ComponentMetrics` (with tiered radii `cornerSmall`, `corner`, `cornerSurface`, `cornerPill`, density heights `controlXS`, `controlSmall`, `controlHeight`, `controlLarge`, `controlXL`, and `ComponentMetrics.preset(density:corners:)`), and per-control
`ControlAppearance`. Install `componentTypography`, `componentMetrics` and
`componentTheme` through [Theme](../Sources/CieoUI/Foundations/Theme.swift), or construct one of the 21 generated brand-by-ground palettes via `Theme.preset(brand:ground:elevation:)` backed by [ThemePresets](../Sources/CieoUI/Foundations/ThemePresets.swift) (`ThemeBrand`: `.instrument`, `.ledger`, `.folio`, `.signal`, `.atelier`, `.verdict`, `.almanac`; `ThemeGround`: `.paper`, `.chalk`, `.night`; `ElevationStyle`: `.ring`, `.soft`).
Defaults preserve existing callers. Geometry rejects nonfinite overrides,
normalizes negative dimensions and retains a 44-point minimum target.

[ActionButtonStyle](../Sources/CieoUI/Atoms/ActionButtonStyle.swift) accepts
an optional `appearance`, falls back to `@Environment(\.controlAppearance)` when omitted, and honors `configuration.role == .destructive` with `theme.danger`; [fieldChrome](../Sources/CieoUI/Molecules/FieldChrome.swift) styles
a host-owned native field without taking focus, submit, validation or text state.
Appearance overrides font, padding, minimum dimensions, radius and semantic
colors, including an optional host border. `borderPlacement` selects centered
or inset drawing; inset remains the default. `pressedOpacity`, `disabledOpacity`
and `pressedScale` accept finite 0...1 values, defaulting to .75/.5/.98. Hosts
can preserve steady existing interactions without disabling native semantics.
Hosts keep field input purpose and
platform keyboard/content configuration.

[ActionButton](../Sources/CieoUI/Atoms/ActionButton.swift) accepts emphasis,
`ActionButton.Sizing` (`.flexible` default or `.fitted` for intrinsic-width toolbar/inline actions), appearance, readyAccessibilityValue and busyAccessibilityValue.
[SegmentedTabs](../Sources/CieoUI/Molecules/SegmentedTabs.swift) switches between views of one screen: an accent `EdgesIndicator` underline glides between chosen tabs over a single hairline (respecting `RenderPolicy`), the row scrolls sideways instead of cutting a title, and a bound value that is not one of the tabs shows the first. Each tab can carry a spoken value such as a count.
[FeedbackPopover](../Sources/CieoUI/Molecules/FeedbackPopover.swift) accepts an optional controlled `text: Binding<String>?` and `preserveDraftOnSubmit: Bool` so asynchronous hosts can retain drafts until submission succeeds.

[SelectionChip](../Sources/CieoUI/Atoms/SelectionChip.swift) accepts selected and
unselected accessibility values; [SearchField](../Sources/CieoUI/Molecules/SearchField.swift)
accepts clearAccessibilityLabel. These `LocalizedStringKey` defaults remain
compatible; hosts supply interface copy and resolved strings through the native
localization API. Host actions and asynchronous lifetimes remain outside Cieo.

These additive contracts shipped in PR #9. They are unreleased and are not part of consumer 0.3.0. Unit/build and consumer UI
receipts must identify their actual candidate; source inspection alone does not
establish localization, focus or VoiceOver acceptance.

## Display type, color blocks and cuts

These foundations carry an editorial look built from flat color blocks, heavy type and geometric cuts in place of boxes and rules. They hold no brand values: the host installs its palette and fonts once at the root.

- [Theme](../Sources/CieoUI/Foundations/Theme.swift) adds `onAccent`, `tint` (defaults to the accent at 18%), `track` (the unfilled part of bars and connectors), and `block`, `onBlock`, `onBlockSecondary` for a dark panel that holds live state.
- [DisplayTypography](../Sources/CieoUI/Foundations/DisplayTypography.swift) has six roles: `display`, `title`, `headline` and three numeral sizes. Defaults are sized for a phone (30, 22 and 20 points; numerals 64, 44 and 28) with black or heavy weights and tracking written as a fraction of the size, like CSS `em`. Every role scales with Dynamic Type relative to its text style, stops at `maximumSize`, and never shrinks below half its size. Numerals use monospaced digits. Install `displayTypography` with larger values on wide layouts, then use `.displayText(.title)`.
- [CutShape](../Sources/CieoUI/Foundations/CutShape.swift) has nine cuts: `arch`, `invertedArch`, `circle`, `leadingPill`, `square` and `quarter(corner)`. Curves meet the frame's edges, so a cut fills any frame. Corners are named by reading direction, and the shape mirrors in right-to-left layouts.

Atoms built on them:

- [CutSurface](../Sources/CieoUI/Atoms/CutSurface.swift) cuts a photo or color block into a `CutShape`. With no content it is a decorative block hidden from VoiceOver.
- [BigNumber](../Sources/CieoUI/Atoms/BigNumber.swift) sets a numeral in a numeral role with its label inline or stacked, read as one phrase.
- [ShareBar](../Sources/CieoUI/Atoms/ShareBar.swift) draws shares of a whole as one bar and draws nothing unless every share is a positive number, so a missing figure never shows as a fake split.
- [SegmentedProgress](../Sources/CieoUI/Atoms/SegmentedProgress.swift) draws one segment per step, from 1 to 60, and reads "4 of 10".
- [BlockPanel](../Sources/CieoUI/Atoms/BlockPanel.swift) is a flat block, surface or accent panel for the one thing a section's reader is working in, with an optional circle bleeding 30% past a corner. Its text keeps out of the circle's visible width, so words never sit on the accent.

[AtomTests](../Tests/CieoUITests/AtomTests.swift) pin those rules and draw every atom at 390 points in light and dark. Set `CIEO_RENDER_DIR` to save the drawings for review. macOS does not apply Dynamic Type, so text scaling is checked on the iOS simulator by the consumer.

Molecules built on the atoms:

- [SectionHeader](../Sources/CieoUI/Molecules/SectionHeader.swift): a display title with an optional trailing action, "See all" by default. `SectionHeader(title) { accessory }` puts any trailing view there instead, such as a `Link` or a menu, in the action's `strongBody` type and accent unless it sets its own; `SectionHeader(title, value: Text)` shows a quiet count or total in the `value` role and the secondary color. Text accessories keep the default `.firstTextBaseline`; `SectionHeader(title, accessoryAlignment: .center) { iconOnlyControl }` vertically centers an accessory without a text baseline beside the heading. It adds no reference text or compensating offset. When the width is too narrow it stacks the trailing piece under the title instead of truncating, and it keeps the touch target.
- [IndexRow](../Sources/CieoUI/Molecules/IndexRow.swift): a ranked row with a two-digit rank ("01"), a title, a muted note, an optional bar that carries the row's figure, and a chevron. The host wraps it in a Button or NavigationLink.
- [NumberedSteps](../Sources/CieoUI/Molecules/NumberedSteps.swift): a short ordered process led by large numerals, read as "Step 1 of 4".
- [SegmentedControl](../Sources/CieoUI/Molecules/SegmentedControl.swift): a single-select row of pills for filters and in-screen tabs, generic over any `Hashable` selection the host owns. Each `SegmentedControlOption` has a label, the value it selects and an optional count; an optional `accessory` closure draws after each pill's label, such as a status dot. Pills sit in one row while they fit and scroll sideways when they don't, keeping the selected pill in view, so text never truncates or stacks. The selected pill fills with `accent` and reads `onAccent`; the rest sit on `surface`. Type is `selection` (counts `caption`), padding is `standard` by `snug`, the height is at least `touchTarget`, and press and disabled feedback come from `controlAppearance`. VoiceOver reads the control's name once, then each pill as one button with its count, marked selected when chosen. Repeated values keep the first option. It is the twin of the web `SegmentedControl` (same name, single-select contract and required name); the Swift twin adds counts, an accessory and sideways scrolling for longer filter rows, and the web twin keeps its two-to-five-segment guidance.
- [InfoButton](../Sources/CieoUI/Molecules/InfoButton.swift): questions about a screen behind an ⓘ that opens a sheet, as an icon for a toolbar or a row for a list. It hides itself when there are no questions.

[MoleculeTests](../Tests/CieoUITests/MoleculeTests.swift) pin rank numbering, the bar bounds, the empty-sheet rule and the narrow-width header, and they draw every molecule in both schemes.

Organisms built on them:

- [Pathway](../Sources/CieoUI/Organisms/Pathway.swift): steps as round nodes joined by a curved line, dotted for learning paths and dashed for processes. Vertically, nodes step sideways in a repeating pattern (0, 36, 64, 36 points on compact widths; eight wider steps on regular widths and the Mac) joined by S-curves. Horizontally, they sit in a row joined by arches. Lines leaving finished steps take the accent; the current node inverts and carries a still halo, with no pulsing. At accessibility text sizes the vertical path straightens. VoiceOver reads each step as "Step 2 of 6, Committee, current". A host showing a window of a longer path passes `firstNumber` (the number on the first row, default 1) and `total` (the whole path's length, default the row count), so lessons 11 to 20 of 40 read "11" on the first circle and "Step 11 of 40" to VoiceOver. Impossible input is clamped: numbering never starts below 1, and the total is never smaller than the last number shown. The `label` closure still receives the row's position from 0.
- [ContentRail](../Sources/CieoUI/Organisms/ContentRail.swift): a sideways rail that snaps to each item. On the Mac, where there is no swipe, previous and next buttons page it and stop at the ends. It draws nothing when empty.

[OrganismTests](../Tests/CieoUITests/OrganismTests.swift) pin the offset pattern, the walked-line rule, the spoken states and the paging bounds, and they draw both pathway axes. `ImageRenderer` doesn't draw scroll view content, so the rail's cards are checked on the simulator by the consumer.

- [ComponentIcons](../Sources/CieoUI/Foundations/ComponentIcons.swift): the glyphs these pieces draw themselves (disclosure, info, check, previous, next). They default to SF Symbols; an app with its own icon set installs `componentIcons` once at the root. Components center each glyph on the first line of the text beside it and offer it a square sized from that text, so a host's drawn glyph should fill what it is offered rather than carry its own frame. [InlineGlyphTests](../Tests/CieoUITests/InlineGlyphTests.swift) pin both, for SF Symbols, bare shapes and fixed-frame shapes, at default and accessibility text sizes.

[FoundationTests](../Tests/CieoUITests/FoundationTests.swift) pin the cuts' geometry, the phone sizes, the scaling bounds and the theme defaults. Rendered checks at large text sizes belong to the consumer.

## Slots, not hard-coded styling

Components choose a role and never a value. A host changes one value at the root and every component that uses that role follows.

| Slot | Where | Roles |
| --- | --- | --- |
| Color | `componentTheme` | accent, onAccent, accentHover, accentSoft, onAccentSoft, tint, surface, surfaceLow, surfaceHigh, raised, sunken, foreground, secondary, subtle, border, borderStrong, focus, selection, track, block, onBlock, onBlockSecondary, danger, dangerSoft, success, successSoft, warning, warningSoft, info, infoSoft; background (the page) and quietBackground (a grouped ground), both defaulting to the platform's system colors |
| Elevation | `componentTheme.floatingShadow` / `elevationRingWidth` | one `ComponentShadow` (color, radius, x, y) cast by `.floatingShadow()` under anything that floats (`ComponentShadow.none` keeps a host flat), paired with `elevationRingWidth` for crisp ring elevation |
| Text | `componentTypography` | title, subtitle, heading, strongHeading, body, strongBody, detail, strongDetail, reading, glyph, prominentGlyph, value, marker, caption, smallGlyph (a glyph beside the smallest text), plus the control roles action, selection, field, fieldLabel |
| Spacing and strokes | `componentMetrics` | tight 4, compact 8, snug 10 (the inside of a pill or chip), medium 12, standard 16, loose 20, section 24; cornerSmall, corner, cornerSurface, cornerPill; controlXS, controlSmall, controlHeight, controlLarge, controlXL; touchTarget (44 floor); bar, thinBar, hairline; glyphScale 0.8 (a drawn glyph's side as a share of its text line, 0 to 1) |
| Press feedback | `controlAppearance` | pressedOpacity and disabledOpacity for controls that take no `appearance:` of their own, such as SegmentedControl |
| Glyphs | `componentIcons` | disclosure, info, check, previous, next, search, clear, error, selected, unselected (the host closure runs on the main actor, so a glyph may hold `@ScaledMetric` state) |
| Display type | `displayTypography` | display, title, headline and three numeral sizes |

Content goes in through `@ViewBuilder` slots or `Text`, never through styling flags. Molecules and organisms are built from atoms, never from raw `Text` and `Image` with their own fonts:

- `Heading(title, detail:, level:, isHeader:)` is the title-and-detail pair every row, notice, panel and section shares. Inside a row, button or toggle pass `isHeader: false`, so VoiceOver reads a list as rows, not as a run of headings.
- `StatusLabel(text, icon:, tone:)` is a glyph and a line of text in one tone, such as a field error. The glyph sits centered on the first line of text and takes its size from the label's font.
- `InlineGlyph(font:) { glyph }` is how every component puts a glyph beside text: StatusLabel, Notice, SelectionChip, InfoButton's row, SearchField, IndexRow's chevron, and the glyph-only IconButton, StatePanel mark and Pathway check. A glyph has no text baseline, so in a `.firstTextBaseline` row a bare glyph rests its bottom edge on the baseline and floats above the letters. `InlineGlyph` carries one line of the text's font, so it takes that line's baseline and centers the glyph on it. A drawn shape fills a square of `glyphScale` times the line height, so it follows the text role and Dynamic Type; an SF Symbol keeps the size its font gives it. A host glyph with its own fixed frame keeps that size and is only centered, so a host icon set should hand components bare shapes.
- `IconButton(icon, label:, prominent:)` is a glyph-only button with a spoken label and a full touch target.
- `ShareButton(url, label:, display: .iconOnly)` draws only the share glyph from `componentIcons`, in the `glyph` type and `secondary` color at a full `touchTarget`, and speaks `label` ("Share" by default). It keeps the same guard as the labeled form: only absolute http and https links are shared, and any other link draws it disabled.
- `.componentBorder(color, width:, cornerRadius:, placement:)` is the one outline that controls and fields share.
- `FlowStack(spacing:)` fills rows and starts a new one when the next item doesn't fit, so a group of chips stacks at large text sizes instead of breaking words.
- SelectionChip, BlockPanel, CutSurface, ShareBar and ActionButton read every style from the slots. A share bar's seam is the `hairline` width.
- IndexRow, NumberedSteps, InfoButton and SectionHeader read every style from the slots.
- ActionRow, PreferenceRow, Notice, ExpandablePanel, LabeledField and SearchField read every style from the slots. Setting rows and notices label their control, so their headings pass `isHeader: false`. A Notice can carry one action (`actionTitle:action:`, such as "Try again" or "Undo") under its text, in the `strongBody` type and accent with a full touch target; VoiceOver then reads the text as one element and the action as its own button. Notices without an action are unchanged.
- `ExpandablePanel(title, isExpanded:)` follows a host binding; `ExpandablePanel(title, initiallyExpanded:)` keeps its own open state. The title is a `LocalizedStringKey`, a `Text`, or a `String` shown verbatim, so database content is never looked up as a localization key. A `Text` title can carry a trailing `accessory:`, such as a count, drawn in the `detail` type and `secondary` color; VoiceOver reads the title row as one element.
- ContentSection, StatePanel, TaskPanel, Pathway and ContentRail read every style from the slots.
- `StatePanel(title, detail:, symbol:/icon:) { actions }` takes its description, mark and actions as optional parts, so `StatePanel("No saved stories yet")` is a whole empty state. Without a mark the title leads; the title is always read as a header.
- ProgressRing, SegmentedProgress, BigNumber, HighlightSurface and SymbolMark read every style from the slots.

`scripts/check-swift-literals.sh` fails on a font, glyph, color, spacing step, stroke width or opacity written inside a component. Foundations hold the defaults and are exempt. A line that truly needs a literal says why with `// literal-ok: <reason>`. CI runs it in the `swift` job, and also proves it still catches every line in `scripts/fixtures/hard-coded-styling.swift.fixture`.

## Social, audio and engagement

SwiftUI twins of the web social kit, with the same names, behavior rules and pure helpers (ported with the web test cases), so an app gets the same threads, voice notes, reactions and messaging on both platforms. Every piece reads its styling from the slots above; hosts own data, uploads, permissions and moderation.

| Area | Atoms | Molecules | Organisms |
| --- | --- | --- | --- |
| Audio | AudioTime, AudioPlayButton, AudioWaveform, PlaybackRateButton, AudioLevelMeter, SpeakerTile | AudioPlayer (with [AudioPlaybackModel](../Sources/CieoUI/Molecules/AudioPlaybackModel.swift), [AudioPlaybackEngine](../Sources/CieoUI/Molecules/AudioPlaybackEngine.swift) and [AudioSessionManager](../Sources/CieoUI/Molecules/AudioSessionManager.swift)), AudioTranscript, VoiceRecorder (with [VoiceRecorderModel](../Sources/CieoUI/Molecules/VoiceRecorderModel.swift), [VoiceRecorderRuntime](../Sources/CieoUI/Molecules/VoiceRecorderRuntime.swift), [VoiceRecorderDevice](../Sources/CieoUI/Molecules/VoiceRecorderDevice.swift) and [VoiceRecorderPureHelpers](../Sources/CieoUI/Molecules/VoiceRecorderPureHelpers.swift)) | AudioRoom |
| Comments | ByLine, ReplyPreview, CharacterCountRing, VerifiedBadge, Mention, RichText, NewItemsPill | Comment, CommentComposer, LinkPreview | [CommentThread](../Sources/CieoUI/Organisms/CommentThread.swift) (with [CommentTree](../Sources/CieoUI/Organisms/CommentTree.swift)) |
| Engagement | CompactCount, CountButton, FollowButton, NotifyToggle, ShareButton, Rating | ActionBar, ReactionPicker, ReactionSummary, Poll, ThumbsFeedback | |
| Messaging | TypingIndicator, DeliveryStatus, UnreadDivider, Avatar, GroupAvatar | SeenBy, ConversationListItem | ConversationList |
| Review | AnnotationPin | FeedbackPopover, ActivityItem | AnnotationLayer |

Voice replies use the same slots as text. Put a mic `IconButton` in the composer's `.tools { }`, swap in a recorder with `.recorder(isActive:) { VoiceRecorder(autoStart: true, onRecorded:) }` when it is pressed, show the clip with `.attachments { AudioPlayer(url:label:peaks:duration:variant: .compact) }` and pass `hasAttachments: true` so Post works without text. In the thread, the same `AudioPlayer` goes in a comment's `.attachments { }`. Only one player plays at a time (`AudioPlaybackCoordinator`).

```swift
CommentComposer(text: $draft, maxLength: 500, hasAttachments: clip != nil) { text in post(text, clip) }
    .avatar { avatar }
    .tools { IconButton(.microphone, label: "Record a voice reply") { recording = true } }
    .recorder(isActive: recording) {
        VoiceRecorder(autoStart: true, onRecorded: { clip = $0; recording = false }, onCancel: { recording = false })
    }
    .attachments { if let clip { AudioPlayer(url: clip.url, label: "Your voice reply", peaks: clip.peaks, duration: clip.duration, variant: .compact) } }
```

- Audio models own AVFoundation and tear down on disappear; the audio session is configured only after someone presses play or record, never on appear. The process-wide manager tracks owner-keyed leases: recording takes category priority while any recorder is active, and ending one owner cannot deactivate another owner's session. Playback releases its lease on pause, end, failure and teardown; stale callbacks cannot release a newer lease. Failed activation sends playback to its existing error state. A failed category change or release is exposed by `AudioSessionStatusCenter.current` and the models' `audioSessionStatus`; the manager runs at most three retries after the original attempt, cancels stale tickets when the lease generation changes, and reports exhaustion. Recorder cleanup detaches callbacks and resources, including on ordinary deinitialization. Tests pin these rules under load: hundreds of owners starting and releasing at once share one activation, a release that fails during pause or final teardown is retried by the manager, re-applying the playback category after a recording never deactivates playback, and a recorder freed off the main thread stops reading levels.

  A successful recorder delegate event is accepted as reaching the time limit only when its captured monotonic stop time is within 100 ms of the requested endpoint, capped at 10% of a short resumed segment. A live recorder whose own clock reaches the configured duration is also sufficient proof. If polling, Pause or Stop observes the recorder stopped before the queued delegate callback reaches the main actor, the model holds the take for 250 ms and uses only that captured delegate time; an early stop or a missing callback fails closed, deletes the temporary file and emits no clip. An interruption during recording uses the same 250 ms confirmation window: a captured, valid natural-limit receipt may finish the take, while a missing or invalid receipt fails closed. An already-paused take remains available to resume or cancel. A confirmed natural limit reports the configured duration even if AVAudioRecorder resets its clock. `AudioLevelMeter.levelBars(_:count:)` and its view are capped at 32 bars; `AudioWaveform.maximumBarCount` is 128 and also caps recorder downsampling. Recorder encoding errors and unexpected stops fail closed, stop timers and the recorder, remove the temporary file, and emit no clip. A completed clip is deleted when no callback receives it; a successful callback owns the file. A recording host needs `NSMicrophoneUsageDescription` (and the audio-input entitlement in a sandboxed Mac app). `autoStart` is for a recorder that appears because someone just asked to record.
- [`Avatar`](../Sources/CieoUI/Atoms/Avatar.swift) is one person's round face, the twin of the web `Avatar`: `Avatar(name:initials:imageURL:size:)` or `Avatar(person, size:)`. Initials default to the first letters of the first and last words of the name. `size` is `.sm` or `.md` (the `avatarSmall` and `avatar` metrics, growing with Dynamic Type up to twice their size) or `.points(_:)` for an exact diameter. A photo goes through `avatarImageLoader`, an `AvatarImageLoader` the host installs once at the root to use its own cache or verified-image check; the default is `AsyncImage`. The loader receives the initials as its fallback for loading and failure. VoiceOver reads the name once as an image; a face with no name is hidden. `GroupAvatar` and `SeenBy` draw every face with `Avatar`, so they use the same loader.
- Links in `RichText`, `Mention`, `ByLine` and `LinkPreview` open only http and https addresses, plus explicit same-app forms (`/path`, `./path`, `../path`, `#hash`, `?query`). Credential-bearing absolute URLs are rejected. Shortened URL text keeps the full parsed host, and a `LinkPreview` shows that host before optional site branding.
- A reply's connector is `CommentRailGeometry` (metrics `threadAvatar` 34, `threadReplyAvatar` 26, `threadElbowRadius` 13, `rail` 2): it leaves the parent avatar's centre line, turns through the elbow and ends 4 points before the reply's avatar. It runs on only when a sibling follows, mirrors in right-to-left layouts, and grows with Dynamic Type up to twice its size. Never a left border.
- Put `Avatar(name:imageURL:size: .fill, tone: .name, badge:)` in `Comment`'s avatar slot. `tone: .name` derives a stable tint from the name; every face has a surface-colour ring and a hairline, so it reads on white, tinted and dark fills. `AvatarBadge("3", spoken: "Pin 3")` draws at the bottom trailing corner and VoiceOver reads the name, then the spoken text. `Comment` no longer clips its avatar slot, so hosts pass a face that draws its own circle.
- `CommentThread` preserves its default depth of 3 and caps configured depth at 32. Replies at the cap flatten once; those rows have no further reply branch.
- Foundation additions are additive: 23 `ComponentIcon` cases (microphone, play, pause, bell, star, share, thumbs, verified, delivery ticks and others, each with an SF Symbol default), `Theme.success` and `Theme.warning`, `ComponentTypography.caption`, and `ComponentMetrics` `avatar`, `avatarSmall`, `rail`, `ring` and `thumbnail`.
- The gallery's Social tab shows every piece with local fixtures. Tests: `AudioPlaybackTests`, `AudioCaptureTests`, `EngagementTests`, `CommentsTests` and `MessagingFeedbackTests` port the web cases and draw each piece at 390 points in light and dark. Real microphone capture, network playback, VoiceOver and Dynamic Type at accessibility sizes are consumer checks on a device.

## Press and hold, and status chips

Two generic pieces for hosts that mark state:

- [`.pressAndHold`](../Sources/CieoUI/Foundations/PressAndHold.swift) adds a hold to any view without taking over its tap: `view.pressAndHold(minimumDuration:isHolding:accessibilityActionName:heldScale:onHold:)`. A quick press still runs a Button's own action; holding for `minimumDuration` (default 0.5 s, kept between 0.2 and 5 s) runs `onHold` once while the finger is down. `isHolding` is true from that moment until release or a system cancel, so a host can drive `.sensoryFeedback(.impact, trigger:)` from it. `accessibilityActionName` is required: VoiceOver and Switch Control list it as a custom action that runs `onHold`. While held the view settles at `heldScale` (0.96) on the Snap spring; Reduce Motion and a restricted render policy keep its size. `HoldPolicy` holds the timing, the drift allowance and the slide-to-cancel distance, and `VoiceRecorder`'s hold mode reads the same slide-to-cancel rule. Some system versions may also deliver a Button's action when the finger lifts after a hold; confirm on a device and guard in the host if so.
- [`StatusChip`](../Sources/CieoUI/Atoms/StatusChip.swift) is a small capsule that says where something stands: `StatusChip("In progress", tone: .active, symbol: .play)`. Tones `neutral`, `active`, `done`, `attention` and `danger` read `foreground`, `accent`, `success`, `warning` and `danger` from the theme on the `surface` fill (`tint` for `active`). `symbol` is a `ComponentIcon`, so a host's icon set draws it. The chip is as wide as its content, wraps at large text sizes, is not interactive, and VoiceOver reads only the title. Host-installed colors must give readable contrast on `surface`.

[PressAndHoldStatusChipTests](../Tests/CieoUITests/PressAndHoldStatusChipTests.swift) pin the duration limits, the cancel distance, the held-state rule, the Reduce Motion size rule, the tone-to-role map, content-sized width, wrapping and host colors. A real hold, haptics, VoiceOver and Dynamic Type at accessibility sizes are consumer checks on a device. The gallery's Atoms tab shows both.

## Haptics and drag to reorder

`MotionHaptic` names the six touch responses (`selection`, `lift`, `drop`, `success`, `warning`, `error`). `.motionHaptic(_:trigger:)` plays one when a value changes, and `.motionHaptic(trigger:_:)` picks one per change, for an answer that can be right or wrong. The system owns playback, so the Haptics setting and devices without a Taptic Engine silence them. Reduce Motion does not, because a haptic is not movement.

`ReorderDrag` is the pure model of one vertical drag: where the row would land (`over`) and how far each neighbour slides (`shift(forRowAt:)`). Three modifiers wire it to a list and need no other state:

- `.reorderList(frames:)` on the container measures every row.
- `.reorderRow(id:index:drag:)` on each row follows the finger and slides neighbours aside on the snap spring, immediately under Reduce Motion or a restricted render policy.
- `.reorderHandle(drag:id:order:frames:spacing:onDrop:)` on the grip drives the drag. Lift, each neighbour crossed and the drop play their haptic. `onDrop` gets the first and final index, equal when nothing moved. If the system cancels a drag (a scroll takes over, a sheet appears), `onDrop` is not called and the rows return to their places.

A reorder must also work without dragging: give the host list move-earlier and move-later actions for VoiceOver, Switch Control and keyboards.

## Consumer rollout boundary

Principle's current native consumer uses published Cieo 0.3.0 Theme,
renderingPreferences and renderPolicy with host-owned native brand styles.
The additive configuration APIs above remain unreleased draft producer APIs; they
are not a release blocker or dependency of that repaired consumer.

Consumer review closes three bounded waves: input reliability, native search
and filter rendering policy, and web Library forms; state/empty/error and
form controls; navigation and reader details. Consumer references record
implemented bridges, retained platform/domain controls and incompatible
installed API boundaries rather than treating every surface as a replacement. Consumers document
exact adapter/feature/test ownership in their existing adoption references and
source maps. A stock Cieo visual style does not replace platform behavior or
Principle brand geometry. Native focus, submit, selection identity and roles,
and web input/textarea/select/button/link semantics remain explicit contracts.
Each wave records locale/RTL, focus, disabled/busy, accessibility and constrained
rendering observations; producer tests alone do not establish consumer acceptance.

## Documentation ownership

[Maintenance process](documentation-maintenance.md) records same-PR and after-merge checks. [Source map](source-map.json) assigns current API documentation ownership.

A failed recorder completion preserves the last observed elapsed time, including while paused, while discarding its temporary clip and releasing the capture session. The paused-completion regression compares against the captured paused state rather than assuming a timer has never fired.

## Editorial frames

One idea per frame, in sentence case, on a ground chosen by role. These pieces read every style from the slots; the host installs its palette, a medium display weight and its fonts.

- Text roles: `componentTypography.kicker` (the short line above a headline and a chip's text) and `reference` (monospaced by default, for section numbers and page counts).
- Atoms: [TopicChip](../Sources/CieoUI/Atoms/TopicChip.swift) (canonical alias `TagChip`; accent dot and topic, replacing uppercase eyebrows), [ReferenceText](../Sources/CieoUI/Atoms/ReferenceText.swift) (canonical alias `MonoText`; `ReferenceText.page(4, of: 18)` reads "Page 4 of 18" and never shows page 0 or a page past the total), [Portrait](../Sources/CieoUI/Atoms/Portrait.swift) (a face in a circle with a meaning-carrying ring; grayscale by saturation keeps the ring in color; no photo shows a quiet fill, never initials), [LegendItem](../Sources/CieoUI/Atoms/LegendItem.swift) (a swatch and the meaning in words), and `ProportionBar` (canonical alias for `ShareBar`).
- Molecules: [FrameBar](../Sources/CieoUI/Molecules/FrameBar.swift) (canonical alias `PageBar`; leading and trailing pieces along a frame's edge, stacking when narrow), [PersonRow](../Sources/CieoUI/Molecules/PersonRow.swift) (portrait, one-line name, detail; `compact` is a roll-call entry), [QuotedText](../Sources/CieoUI/Molecules/QuotedText.swift) (a reference, a hanging accent quotation mark and the exact words; no side border), [StepList](../Sources/CieoUI/Molecules/StepList.swift) (quiet numbers, a check once done, "next" on the current step; a stale index is clamped).
- Organisms: [ContentFrame](../Sources/CieoUI/Organisms/ContentFrame.swift) (top bar, centered content, bottom bar on `background` or `block`; on a block, foreground and secondary switch to the block's partners) and [RollCall](../Sources/CieoUI/Organisms/RollCall.swift) (canonical alias `GroupedRoster`; groups led by a dot, title and count, with compact rows in as many columns as fit; a bad column width falls back to 140 points).

[EditorialFrameTests](../Tests/CieoUITests/EditorialFrameTests.swift) pin the page bounds, the step states and the column fallback, and draw every piece at 390 points in light and dark.

## Wave 2 physics, state, agents, styles and adaptive gallery

Wave 2 extends `Cieo`, `CieoUI`, and `CieoGallery` while preserving the 300-line file ceiling and environment-slot architecture:

- **Physics (`Cieo`)**: [Physics](../Sources/Cieo/Physics.swift) adds `MotionPhysics.rubberBand(overshoot:dimension:resistance:)`, `MotionPhysics.projectMomentum(value:velocity:decelerationRate:)`, `MotionPhysics.projectToDetent(value:velocity:detents:velocityThreshold:)`, and `VelocityTracker` for bounded sliding-window release velocity.
- **State machines, motion policy, copy & styles (`CieoUI` foundations)**:
  - [StateMachines](../Sources/CieoUI/Foundations/StateMachines.swift) provides `TransitionEnvelope`, `AsyncActionPhase` / `AsyncActionState` (preserving `attemptID` across `.failed` and `.uncertain` retries while minting fresh IDs after `.succeeded`), and `SheetDetentState`.
  - [InputStateMachines](../Sources/CieoUI/Foundations/InputStateMachines.swift) adds `DisclosureState` (reversible mid-flight), `FieldValidationState` (reward early on input, punish late on blur) and `SelectionState` (single or multiple with a roving focus index and a direction sign), matching the web `cieo/state` machines.
  - [ComponentMotionConfiguration](../Sources/CieoUI/Foundations/ComponentMotionConfiguration.swift) and [ComponentStrings](../Sources/CieoUI/Foundations/ComponentStrings.swift) install semantic spring/scale/speed presets, `HapticsPolicy` (`.disabled`, `.subtle`, `.standard`), and localizable default copy via `@Entry` environment values.
  - [ComponentStyles](../Sources/CieoUI/Foundations/ComponentStyles.swift) defines `ChipStyle` (`.capsule`, `.rounded`, `.soft`, `.outlined`), `NoticeStyle` + `Notice.Tone` (`.neutral`, `.info`, `.success`, `.warning`, `.danger`), and `ProgressRingStyle` (`.automatic`, `.subtle`) with `*StyleConfiguration` values and `.chipStyle(_:)`, `.noticeStyle(_:)`, and `.progressRingStyle(_:)` modifiers.
- **Agent, overlay, toast & auth controls (`CieoUI`)**:
  - [AgentEvent](../Sources/CieoUI/Foundations/AgentEvent.swift), [AgentViews](../Sources/CieoUI/Foundations/AgentViews.swift), and [AgentStore](../Sources/CieoUI/Foundations/AgentStore.swift) reduce contiguous agent streams with duplicate suppression, gap detection, settled-first entity eviction, and non-optimistic approval state.
  - [AgentStatus](../Sources/CieoUI/Atoms/AgentStatus.swift), [AgentIcon](../Sources/CieoUI/Atoms/AgentIcon.swift) (24 geometric roles), [RunControls](../Sources/CieoUI/Molecules/RunControls.swift), [ToolCallDisclosure](../Sources/CieoUI/Molecules/ToolCallDisclosure.swift), [ApprovalRequest](../Sources/CieoUI/Molecules/ApprovalRequest.swift), [AgentLanes](../Sources/CieoUI/Organisms/AgentLanes.swift) (cycle-safe hierarchy), and [AgentActivity](../Sources/CieoUI/Organisms/AgentActivity.swift) render host-owned agent state.
  - [ToastQueueModel](../Sources/CieoUI/Foundations/ToastQueueModel.swift), [ToastBanner](../Sources/CieoUI/Molecules/ToastBanner.swift), [ToastHost](../Sources/CieoUI/Molecules/ToastHost.swift), [BottomSheetPanel](../Sources/CieoUI/Organisms/BottomSheetPanel.swift), [CommandPaletteView](../Sources/CieoUI/Organisms/CommandPaletteView.swift), [SelectMenu](../Sources/CieoUI/Molecules/SelectMenu.swift), [ModalDialog](../Sources/CieoUI/Molecules/ModalDialog.swift), [DataTable](../Sources/CieoUI/Organisms/DataTable.swift), [AuthOtpInput](../Sources/CieoUI/Atoms/AuthOtpInput.swift), [AuthPasswordField](../Sources/CieoUI/Atoms/AuthPasswordField.swift), and [AuthSignInCard](../Sources/CieoUI/Organisms/AuthSignInCard.swift) cover priority toasts, detent sheets, keyboard-roving command palettes with `EdgesIndicator`, single/multi searchable select menus, destructive/async modal dialogs, sortable multi-column data tables, and accessible authentication flows.
  - [ActionButton](../Sources/CieoUI/Atoms/ActionButton.swift), [SelectionChip](../Sources/CieoUI/Atoms/SelectionChip.swift), [ProgressRing](../Sources/CieoUI/Atoms/ProgressRing.swift), [LabeledField](../Sources/CieoUI/Molecules/LabeledField.swift), and [Notice](../Sources/CieoUI/Molecules/Notice.swift) add `@ViewBuilder` content/icon/label/action slots and `AsyncActionPhase` wiring without breaking existing call sites.
- **Adaptive gallery (`CieoGallery`) & standalone app (`CieoShowcase`)**:
  - [CatalogRoot](../Sources/CieoGallery/CatalogRoot.swift) hosts [AdaptiveCatalogShell](../Sources/CieoGallery/AdaptiveCatalogShell.swift) (`NavigationSplitView` + live `.inspector` on regular widths/macOS; `TabView`/`NavigationStack` + multi-detent sheet inspector on compact widths) with global `⌘K` command search (`CatalogCommandIndex` + `CommandPaletteView` indexing sections, featured `MotionAtoms`, and instant brand/ground switching), [ConfigurableSpecimen](../Sources/CieoGallery/ConfigurableSpecimen.swift) (container width slider, `DynamicTypeSize` override, LTR/RTL toggle, and copyable SwiftUI code), [ThemeStudioView](../Sources/CieoGallery/ThemeStudioView.swift), [PhysicsLabView](../Sources/CieoGallery/PhysicsLabView.swift) (Swift `Charts` `x(t)`, `v(t)`, `Track` retarget superposition, and live `MotionHaptic` log), and [AgentAndAuthExamples](../Sources/CieoGallery/AgentAndAuthExamples.swift).
  - [CieoShowcaseApp](../Sources/CieoShowcase/CieoShowcaseApp.swift) provides the standalone runnable `CieoShowcase` executable target (`swift build --product CieoShowcase`) with native macOS window sizing and `.commands` menu bar integration (`⌘K` Command Search, `⌥⌘I` Inspector toggle, Theme Brand/Ground menus, and Reduce Motion preview) while keeping `scripts/export-apple.py` library-mirror clean.
