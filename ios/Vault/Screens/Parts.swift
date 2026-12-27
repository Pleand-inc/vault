import SwiftUI

enum Size {
  static let smallestControl: CGFloat = 44
  static let edgeOfTheScreen: CGFloat = 16
  static let cornerOfAControl: CGFloat = 10
  static let cornerOfACard: CGFloat = 16
}

struct MiddleOfTheScreen<Content: View>: View {
  @ViewBuilder let content: Content

  var body: some View {
    ScrollView {
      VStack(spacing: 20) {
        content
      }
      .multilineTextAlignment(.center)
      .frame(maxWidth: .infinity)
      .padding(Size.edgeOfTheScreen)
    }
    .defaultScrollAnchor(.center)
    .scrollBounceBehavior(.basedOnSize)
  }
}

struct Message: View {
  let sentence: String

  init(_ sentence: String) {
    self.sentence = sentence
  }

  var body: some View {
    Text(sentence)
      .task(id: sentence) {
        var spoken = AttributedString(sentence)
        spoken.accessibilitySpeechAnnouncementPriority = .high
        AccessibilityNotification.Announcement(spoken).post()
      }
  }
}

struct LooksOfAButton: ButtonStyle {
  let surface: Color
  let line: Color
  @Environment(\.isEnabled) private var isEnabled

  func makeBody(configuration: Configuration) -> some View {
    let shape = RoundedRectangle(cornerRadius: Size.cornerOfAControl)
    configuration.label
      .font(.headline)
      .padding(.horizontal, 12)
      .padding(.vertical, 10)
      .frame(maxWidth: .infinity, minHeight: Size.smallestControl)
      .background(surface, in: shape)
      .overlay(shape.strokeBorder(line))
      .contentShape(shape)
      .opacity(isEnabled ? 1 : 0.5)
      .brightness(configuration.isPressed ? -0.08 : 0)
  }
}

struct MainButton: PrimitiveButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    Button(configuration)
      .buttonStyle(LooksOfAButton(surface: .accentColor, line: .clear))
      .foregroundStyle(.onAccent)
  }
}

struct QuietButton: PrimitiveButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    Button(configuration)
      .buttonStyle(LooksOfAButton(surface: .clear, line: .clear))
      .foregroundStyle(.tint)
  }
}

struct AnswerButton: PrimitiveButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    Button(configuration)
      .buttonStyle(LooksOfAButton(surface: .answer, line: .line))
  }
}

extension PrimitiveButtonStyle where Self == MainButton {
  static var main: MainButton { MainButton() }
}

extension PrimitiveButtonStyle where Self == QuietButton {
  static var quiet: QuietButton { QuietButton() }
}

extension PrimitiveButtonStyle where Self == AnswerButton {
  static var answer: AnswerButton { AnswerButton() }
}
