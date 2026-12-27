import SwiftUI
import UIKit

struct TouchOfThePerson: UIGestureRecognizerRepresentable {
  final class Recognizer: UIGestureRecognizer {
    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
      state = .recognized
    }

    override func canPrevent(_ other: UIGestureRecognizer) -> Bool {
      false
    }

    override func canBePrevented(by other: UIGestureRecognizer) -> Bool {
      false
    }
  }

  let touched: () -> Void

  func makeUIGestureRecognizer(context: Context) -> Recognizer {
    let recognizer = Recognizer()
    recognizer.cancelsTouchesInView = false
    return recognizer
  }

  func handleUIGestureRecognizerAction(_ recognizer: Recognizer, context: Context) {
    touched()
  }
}
