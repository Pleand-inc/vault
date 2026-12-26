import XCTest

struct PersonAtThePhone {
  private static let patience: TimeInterval = 60
  private static let timeOfOneFace: TimeInterval = 2
  private static let timeOfOneTap: TimeInterval = 15
  private static let mostTaps = 8
  private static let facesOfOneQuestion = 8
  private static let mostQuestions = 4
  private static let namesOfThePermission = ["허용", "Allow", "OK"]

  let app = XCUIApplication()
  let server: ServerOfTheTest
  private let phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  func sees(_ sentence: String) {
    XCTAssert(
      text(sentence).waitForExistence(timeout: PersonAtThePhone.patience),
      "the screen does not show: \(sentence)")
  }

  func doesNotSee(_ sentence: String) {
    XCTAssertFalse(text(sentence).exists, "the screen shows: \(sentence)")
  }

  func press(_ label: String) {
    let canBePressed = XCTNSPredicateExpectation(
      predicate: NSPredicate(format: "isEnabled == true"), object: button(label))
    XCTAssertEqual(
      XCTWaiter().wait(for: [canBePressed], timeout: PersonAtThePhone.patience), .completed,
      "no button can be pressed: \(label)")
    button(label).tap()
  }

  func type(_ typed: String, into label: String) {
    let field = app.textFields[label]
    XCTAssert(field.waitForExistence(timeout: PersonAtThePhone.patience), "no field: \(label)")
    XCTAssert(takesTheKeyboard(field), "the field does not take the keyboard: \(label)")
    field.typeText(typed)
  }

  func clear(_ label: String) throws {
    let field = app.textFields[label]
    let typed = try XCTUnwrap(field.value as? String)
    type(String(repeating: XCUIKeyboardKey.delete.rawValue, count: typed.count), into: label)
  }

  func showAFace(until sentence: String) async throws {
    for _ in 1...PersonAtThePhone.mostQuestions {
      if try await answersTheQuestion(until: sentence) {
        return
      }
      if button("열기").exists {
        press("열기")
      }
    }
    XCTFail("the app did not open")
  }

  func leave() {
    XCUIDevice.shared.press(.home)
  }

  private func takesTheKeyboard(_ field: XCUIElement) -> Bool {
    let hasTheKeyboard = NSPredicate(format: "hasKeyboardFocus == true")
    for _ in 1...PersonAtThePhone.mostTaps {
      field.tap()
      let taken = XCTNSPredicateExpectation(predicate: hasTheKeyboard, object: field)
      if XCTWaiter().wait(for: [taken], timeout: PersonAtThePhone.timeOfOneTap) == .completed {
        return true
      }
    }
    return false
  }

  private func answersTheQuestion(until sentence: String) async throws -> Bool {
    let permission = phone.alerts.buttons
      .matching(NSPredicate(format: "label IN %@", PersonAtThePhone.namesOfThePermission))
      .firstMatch
    for _ in 1...PersonAtThePhone.facesOfOneQuestion {
      if permission.exists {
        permission.tap()
      }
      try await server.act(.showAFace)
      if text(sentence).waitForExistence(timeout: PersonAtThePhone.timeOfOneFace) {
        return true
      }
    }
    return false
  }

  private func button(_ label: String) -> XCUIElement {
    app.buttons.matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
  }

  private func text(_ sentence: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label CONTAINS %@", sentence))
      .firstMatch
  }
}
