import SwiftUI

/// The measurements of a thread's connector: it drops from the parent avatar's centre line and turns into
/// each reply through a rounded elbow that ends just before the reply's avatar. Offsets are measured from
/// the comment's leading edge, negative toward the parent's column.
public struct CommentRailGeometry: Equatable, Sendable {
    public let avatar: CGFloat
    public let parentAvatar: CGFloat
    public let railX: CGFloat
    public let avatarCenterY: CGFloat
    public let avatarLeft: CGFloat
    public let radius: CGFloat
    public let lineWidth: CGFloat

    /// `depth` is 0 for a top-level comment. `textScale` is the Dynamic Type growth, held between 1 and
    /// `Avatar.maximumTextScale` so faces and elbows grow together and never crowd the row.
    public init(metrics: ComponentMetrics, depth: Int, textScale: CGFloat = 1) {
        let scale = textScale.isFinite ? min(Avatar.maximumTextScale, max(1, textScale)) : 1
        let level = max(0, depth)
        avatar = (level == 0 ? metrics.threadAvatar : metrics.threadReplyAvatar) * scale
        parentAvatar = (level <= 1 ? metrics.threadAvatar : metrics.threadReplyAvatar) * scale
        railX = -(metrics.medium + parentAvatar / 2)
        avatarCenterY = metrics.compact + avatar / 2
        avatarLeft = -metrics.tight
        radius = metrics.threadElbowRadius * scale
        lineWidth = metrics.rail
    }

    /// Drawn paths use absolute x, so a right-to-left layout flips them about the row.
    public static func mirrors(_ direction: LayoutDirection) -> Bool { direction == .rightToLeft }
}

/// The connector's curve out of a parent's column into a reply's avatar, optionally running on down to the
/// next sibling.
struct RailElbow: Shape {
    let railX: CGFloat
    let avatarCenterY: CGFloat
    let avatarLeft: CGFloat
    let radius: CGFloat
    let continues: Bool
    let mirrored: Bool

    init(geometry: CommentRailGeometry, centerY: CGFloat? = nil, continues: Bool, mirrored: Bool) {
        railX = geometry.railX
        avatarCenterY = centerY ?? geometry.avatarCenterY
        avatarLeft = geometry.avatarLeft
        radius = geometry.radius
        self.continues = continues
        self.mirrored = mirrored
    }

    func path(in rect: CGRect) -> Path {
        var path = Path()
        let r = Swift.max(0, Swift.min(radius, avatarCenterY, avatarLeft - railX))
        func point(_ dx: CGFloat, _ dy: CGFloat) -> CGPoint {
            CGPoint(x: mirrored ? rect.maxX - dx : rect.minX + dx, y: rect.minY + dy)
        }
        path.move(to: point(railX, 0))
        path.addLine(to: point(railX, avatarCenterY - r))
        path.addQuadCurve(to: point(railX + r, avatarCenterY), control: point(railX, avatarCenterY))
        path.addLine(to: point(avatarLeft, avatarCenterY))
        if continues {
            path.move(to: point(railX, avatarCenterY - r))
            path.addLine(to: CGPoint(x: point(railX, 0).x, y: rect.maxY))
        }
        return path
    }
}
