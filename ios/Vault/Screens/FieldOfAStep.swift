import SwiftUI
import VaultCore

struct FieldOfAStep: View {
  enum Field: Equatable {
    case server
    case email(at: ServerSettings)
    case code
    case connectionKey
  }

  let field: Field
  @Binding var typed: String
  let note: StepsOfAConnection.Note?

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(field.label)
        .font(.subheadline.bold())
        .accessibilityHidden(true)
      TextField("", text: $typed)
        .accessibilityLabel(field.label)
        .keyboardType(field.keyboard)
        .textContentType(field.content)
        .textInputAutocapitalization(.never)
        .autocorrectionDisabled()
        .submitLabel(.go)
        .padding(12)
        .frame(minHeight: Size.smallestControl)
        .background(.surface, in: shape)
        .overlay(shape.strokeBorder(isAtFault ? .trouble : .line))
      if let note {
        Message(note.sentence)
          .font(.subheadline)
          .foregroundStyle(note.color)
      }
      if let description = field.description {
        Text(description)
          .font(.subheadline)
          .foregroundStyle(.quiet)
      }
    }
  }

  private var shape: RoundedRectangle {
    RoundedRectangle(cornerRadius: Size.cornerOfAControl)
  }

  private var isAtFault: Bool {
    switch note {
    case .trouble: true
    case .connectAgain, .codeSentAgain, nil: false
    }
  }
}

extension FieldOfAStep.Field {
  var label: String {
    switch self {
    case .server: WordsOfTheConnection.server
    case .email(let settings): WordsOfTheConnection.email(at: settings)
    case .code: WordsOfTheConnection.code
    case .connectionKey: WordsOfTheConnection.connectionKey
    }
  }

  var description: String? {
    switch self {
    case .server: WordsOfTheConnection.descriptionOfTheServer
    case .email(let settings): WordsOfTheConnection.descriptionOfTheEmail(at: settings)
    case .code: nil
    case .connectionKey: WordsOfTheConnection.descriptionOfTheConnectionKey
    }
  }

  var keyboard: UIKeyboardType {
    switch self {
    case .server: .URL
    case .email: .emailAddress
    case .code: .numberPad
    case .connectionKey: .asciiCapable
    }
  }

  var content: UITextContentType? {
    switch self {
    case .server: .URL
    case .email: .emailAddress
    case .code: .oneTimeCode
    case .connectionKey: nil
    }
  }
}
