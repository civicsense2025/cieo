import SwiftUI

/// How an avatar turns a photo URL into a view. The default uses `AsyncImage`; a host with its own image
/// pipeline (a cache, a verified-image check) installs one loader at the root with `avatarImageLoader`
/// and every Avatar, GroupAvatar and SeenBy uses it. The loader shows `fallback` (the initials) until a
/// photo is ready and whenever one fails, and should fill the frame it is given.
public struct AvatarImageLoader {
    private let make: @MainActor (URL, AnyView) -> AnyView

    public init<Photo: View>(@ViewBuilder _ make: @escaping @MainActor (_ url: URL, _ fallback: AnyView) -> Photo) {
        self.make = { AnyView(make($0, $1)) }
    }

    @MainActor
    public func callAsFunction(_ url: URL, fallback: AnyView) -> AnyView {
        make(url, fallback)
    }

    /// Loads with `AsyncImage`, filling and cropping the circle; the initials stay while loading or on failure.
    public static let system = AvatarImageLoader { url, fallback in
        AsyncImage(url: url) { phase in
            if let image = phase.image { image.resizable().scaledToFill() } else { fallback }
        }
    }
}

public extension EnvironmentValues {
    @Entry var avatarImageLoader = AvatarImageLoader.system
}

/// One person's round face: a photo when the host gives an approved URL, otherwise initials in the
/// accent on a tint. VoiceOver reads the person's name once, as an image. Twin of the web `Avatar`.
public struct AvatarBadge: Equatable, Sendable {
    public let text: String
    public let spoken: String

    /// `text` is drawn in the badge; `spoken` is what VoiceOver adds after the name ("Pin 3").
    public init(_ text: String, spoken: String? = nil) {
        self.text = text
        self.spoken = spoken ?? text
    }
}

public struct Avatar: View {
    /// `sm` and `md` read `avatarSmall` and `avatar` from `componentMetrics` and grow with Dynamic Type,
    /// up to twice their size. `points` is an exact diameter that does not scale, for a host that sizes
    /// the face itself.
    public enum Size: Sendable, Equatable {
        case sm, md
        case points(CGFloat)
        /// Fills the frame the parent gives it, such as a comment's avatar slot.
        case fill
    }

    /// Where the fill behind the initials comes from: the theme's tint, or a hue derived from the name.
    public enum Tone: Sendable, Equatable { case theme, name }

    @Environment(\.componentTheme) private var theme
    @Environment(\.componentTypography) private var typography
    @Environment(\.componentMetrics) private var metrics
    @Environment(\.avatarImageLoader) private var loader
    @Environment(\.colorScheme) private var scheme
    @ScaledMetric private var textScale: CGFloat = 1
    private let name: String
    private let initials: String
    private let imageURL: URL?
    private let size: Size
    private let tone: Tone
    private let badge: AvatarBadge?

    /// `initials` defaults to the first letters of the first and last words of `name`. Pass `imageURL`
    /// only for an approved photo; never guess one.
    public init(name: String, initials: String? = nil, imageURL: URL? = nil, size: Size = .md,
                tone: Tone = .theme, badge: AvatarBadge? = nil) {
        self.name = name
        self.tone = tone
        self.badge = badge
        let given = initials?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.initials = given.isEmpty ? Self.initials(from: name) : given
        self.imageURL = imageURL
        self.size = size
    }

    public init(_ person: GroupAvatarPerson, size: Size = .md, tone: Tone = .theme, badge: AvatarBadge? = nil) {
        self.init(name: person.name, initials: person.initials, imageURL: person.imageURL, size: size, tone: tone, badge: badge)
    }

    public var body: some View {
        let side = Self.diameter(size, metrics: metrics, textScale: textScale)
        face
            .modifier(FaceFrame(size: size, side: side))
            .clipShape(Circle())
            .overlay { Circle().strokeBorder(theme.track, lineWidth: metrics.hairline) }
            .overlay { Circle().stroke(theme.surface, lineWidth: metrics.rail).padding(-metrics.rail / 2) }
            .overlay(alignment: .bottomTrailing) { badgeView(side: side) }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: name))
            .accessibilityAddTraits(.isImage)
            .accessibilityValue(Text(verbatim: badge?.spoken ?? ""))
            .accessibilityHidden(Self.isDecorative(name: name))
    }

    private var face: some View {
        ZStack {
            Circle().fill(fill)
            if let imageURL {
                loader(imageURL, fallback: AnyView(initialsView))
            } else {
                initialsView
            }
        }
    }

    private var fill: Color {
        tone == .name ? Self.nameTint(for: name, dark: scheme == .dark).fill : theme.tint
    }

    private var ink: Color {
        tone == .name ? Self.nameTint(for: name, dark: scheme == .dark).ink : theme.accent
    }

    @ViewBuilder
    private func badgeView(side: CGFloat) -> some View {
        if let badge {
            let d = Self.badgeDiameter(face: side)
            Text(verbatim: badge.text)
                .font(.system(size: d * 0.62, weight: .bold).monospacedDigit()) // literal-ok: digit fits the badge
                .foregroundStyle(theme.surface)
                .lineLimit(1)
                .minimumScaleFactor(Self.shrinkLimit)
                .padding(.horizontal, 1) // literal-ok: keeps ink off the badge edge
                .frame(width: d, height: d)
                .background(theme.accent, in: Circle())
                .overlay { Circle().stroke(theme.surface, lineWidth: metrics.rail) }
                .offset(x: d / 4, y: d / 4) // literal-ok: sits a quarter of its width outside the corner
        }
    }

    private struct FaceFrame: ViewModifier {
        let size: Size
        let side: CGFloat
        func body(content: Content) -> some View {
            if size == .fill {
                content.aspectRatio(1, contentMode: .fit)
            } else {
                content.frame(width: side, height: side)
            }
        }
    }

    private var initialsView: some View {
        Text(verbatim: initials)
            .font(typography.glyph)
            .foregroundStyle(ink)
            .lineLimit(1)
            .minimumScaleFactor(Self.shrinkLimit)
            .padding(.horizontal, 1) // literal-ok: keeps ink off the circle's edge at the smallest size
    }

    // MARK: - Pure helpers

    /// Smallest share initials may shrink to before they clip.
    static let shrinkLimit: CGFloat = 0.4 // literal-ok: text-fit limit, not a style

    /// Largest Dynamic Type growth for the metric sizes, so a face never crowds out its row.
    public static let maximumTextScale: CGFloat = 2

    /// The face's diameter. Metric sizes grow with text up to `maximumTextScale` and never shrink;
    /// an explicit size is used as given, with nonfinite or negative values drawing nothing.
    public static func diameter(_ size: Size, metrics: ComponentMetrics, textScale: CGFloat = 1) -> CGFloat {
        let scale = textScale.isFinite ? min(maximumTextScale, max(1, textScale)) : 1
        switch size {
        case .sm: return metrics.avatarSmall * scale
        case .md: return metrics.avatar * scale
        case .points(let side): return side.isFinite ? max(0, side) : 0
        case .fill: return metrics.avatar * scale
        }
    }

    /// Up to two uppercase letters: the first of the first word and the first of the last word.
    /// "Earl Warren" is "EW", "Cher" is "C", and a blank name gives "".
    public static func initials(from name: String) -> String {
        let words = name.split(whereSeparator: { $0.isWhitespace || $0.isNewline })
        guard let first = words.first?.first else { return "" }
        guard words.count > 1, let last = words.last?.first else { return String(first).uppercased() }
        return (String(first) + String(last)).uppercased()
    }

    /// A face with no name has nothing to say, so VoiceOver skips it.
    public static func isDecorative(name: String) -> Bool {
        name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    /// The badge's diameter: 40% of the face, never under 14 points so a digit stays legible.
    public static func badgeDiameter(face: CGFloat) -> CGFloat { max(14, face * 0.4) } // literal-ok: badge proportion

    /// A stable hue from 0 up to 1 for a name: the same name always gives the same hue, ignoring case and
    /// surrounding blanks. A blank name gives 0.
    public static func nameHue(for name: String) -> Double {
        let key = name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        var hash: UInt64 = 14_695_981_039_346_656_037 // FNV-1a offset basis
        for byte in key.utf8 { hash = (hash ^ UInt64(byte)) &* 1_099_511_628_211 }
        return Double(hash % 360) / 360 // literal-ok: whole degrees of hue
    }

    /// The fill and initials colours for a name's hue, tuned for light and dark surfaces.
    public static func nameTint(for name: String, dark: Bool) -> (fill: Color, ink: Color) {
        let hue = nameHue(for: name)
        return dark
            ? (Color(hue: hue, saturation: 0.45, brightness: 0.32), Color(hue: hue, saturation: 0.25, brightness: 0.95))
            : (Color(hue: hue, saturation: 0.22, brightness: 0.97), Color(hue: hue, saturation: 0.65, brightness: 0.4))
    }
}
