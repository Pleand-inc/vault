import SwiftUI
import VaultCore

struct StepOfTheConnection: View {
  @Binding var app: VaultApp
  let steps: StepsOfAConnection
  @FocusState private var fieldInUse: String?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        Text(steps.step.heading)
          .font(.title2.bold())
          .accessibilityAddTraits(.isHeader)
        if let note = steps.note, note.comesWithItsStep {
          Message(note.sentence)
        }
        AboutTheStep(step: steps.step)
        if let field = steps.step.field {
          FieldOfAStep(field: field, typed: typed, note: noteOfWhatWasTyped)
            .id(field.label)
            .focused($fieldInUse, equals: field.label)
            .onSubmit(goOn)
        } else if let note = noteOfWhatWasTyped {
          Message(note.sentence)
            .foregroundStyle(note.color)
        }
        ButtonsOfAStep(app: $app, step: steps.step)
          .disabled(steps.errand != nil)
        if steps.errand != nil {
          Message(WordsOfTheConnection.waiting)
            .font(.subheadline)
            .foregroundStyle(.quiet)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(Size.edgeOfTheScreen)
    }
    .scrollBounceBehavior(.basedOnSize)
    .task(id: steps.step) {
      if steps.step != .server {
        fieldInUse = steps.step.field?.label
      }
    }
  }

  private var noteOfWhatWasTyped: StepsOfAConnection.Note? {
    steps.note.flatMap { $0.comesWithItsStep ? nil : $0 }
  }

  private var typed: Binding<String> {
    Binding {
      steps.typed
    } set: { typed in
      app.changeTheSteps { $0.typed = typed }
    }
  }

  private func goOn() {
    app.changeTheSteps { $0.goOn() }
  }
}

struct AboutTheStep: View {
  let step: StepsOfAConnection.Step

  var body: some View {
    switch step {
    case .server:
      EmptyView()
    case .address(let settings):
      VStack(alignment: .leading) {
        Text(settings.name)
          .font(.headline)
        Text(settings.address.text)
          .font(.subheadline)
          .foregroundStyle(.quiet)
      }
    case .code(_, let email):
      Text(WordsOfTheConnection.codeWasSent(to: email))
        .foregroundStyle(.quiet)
    case .connectionKey(_, let needsAOneTimeKey):
      if needsAOneTimeKey {
        Text(WordsOfTheConnection.howToGetAOneTimeKey)
      }
    case .noAccount:
      Text(WordsOfTheConnection.noAccount)
    }
  }
}

struct ButtonsOfAStep: View {
  @Binding var app: VaultApp
  let step: StepsOfAConnection.Step

  var body: some View {
    VStack(spacing: 8) {
      Button(step.nameOfGoingOn) {
        app.changeTheSteps { $0.goOn() }
      }
      .buttonStyle(.main)
      switch step {
      case .server, .connectionKey, .noAccount:
        EmptyView()
      case .address:
        Button(WordsOfTheConnection.changeTheServer, action: goBack)
          .buttonStyle(.quiet)
      case .code:
        Button(WordsOfTheConnection.askForANewCode) {
          app.changeTheSteps { $0.askForANewCode() }
        }
        .buttonStyle(.quiet)
        Button(WordsOfTheConnection.changeTheEmail, action: goBack)
          .buttonStyle(.quiet)
      }
    }
  }

  private func goBack() {
    app.changeTheSteps { $0.goBack() }
  }
}

extension StepsOfAConnection.Step {
  var heading: String {
    switch self {
    case .server, .address, .code, .noAccount: WordsOfTheConnection.heading
    case .connectionKey: WordsOfTheConnection.headingOfTheConnectionKey
    }
  }

  var nameOfGoingOn: String {
    switch self {
    case .server: WordsOfTheConnection.findTheServer
    case .address: WordsOfTheConnection.askForACode
    case .code, .connectionKey: WordsOfTheConnection.connect
    case .noAccount: WordsOfTheConnection.lookAgain
    }
  }

  var field: FieldOfAStep.Field? {
    switch self {
    case .server: .server
    case .address(let settings): .email(at: settings)
    case .code: .code
    case .connectionKey: .connectionKey
    case .noAccount: nil
    }
  }
}

extension StepsOfAConnection.Note {
  var color: Color {
    switch self {
    case .connectAgain, .codeSentAgain: .quiet
    case .trouble: .trouble
    }
  }
}
