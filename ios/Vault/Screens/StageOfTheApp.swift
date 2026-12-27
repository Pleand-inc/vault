import SwiftUI
import VaultCore

struct StageOfTheApp: View {
  @Binding var app: VaultApp

  var body: some View {
    if app.needsAPasscode {
      MiddleOfTheScreen {
        Text(WordsOfTheApp.needsAPasscode)
      }
    } else {
      switch app.stage {
      case .starting:
        Color.clear
      case .connecting(let steps):
        StepOfTheConnection(app: $app, steps: steps)
      case .locked:
        MiddleOfTheScreen {
          Button(WordsOfTheApp.open) {
            app.open()
          }
          .buttonStyle(.main)
        }
      case .open(let account):
        ApprovalsOfTheAccount(app: $app, account: account)
      case .ended(let note):
        MiddleOfTheScreen {
          Text(WordsOfTheApp.ended)
            .foregroundStyle(.quiet)
          if let note {
            Message(note.sentence)
              .foregroundStyle(.trouble)
          }
          Button(WordsOfTheApp.connectAgain) {
            app.connectAgain()
          }
          .buttonStyle(.main)
        }
      }
    }
  }
}
