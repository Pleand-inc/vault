import XCTest

struct PersonAtThePhone {
  private static let patience: TimeInterval = 20
  private static let timeOfOneFace: TimeInterval = 2
  private static let mostFaces = 15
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

  func seesNoBanner() {
    XCTAssert(
      phone.otherElements["NotificationShortLookView"]
        .waitForNonExistence(timeout: PersonAtThePhone.patience),
      "a banner of iOS stays over the app")
  }

  func press(_ label: String) {
    canPress(label)
    button(label).tap()
  }

  func canPress(_ label: String) {
    let canBePressed = XCTNSPredicateExpectation(
      predicate: NSPredicate(format: "isEnabled == true"), object: button(label))
    XCTAssertEqual(
      XCTWaiter().wait(for: [canBePressed], timeout: PersonAtThePhone.patience), .completed,
      "no button can be pressed: \(label)")
  }

  func type(_ typed: String, into label: String) {
    let field = app.textFields[label]
    XCTAssert(field.waitForExistence(timeout: PersonAtThePhone.patience), "no field: \(label)")
    field.tap()
    field.typeText(typed)
  }

  func clear(_ label: String) throws {
    let field = app.textFields[label]
    let typed = try XCTUnwrap(field.value as? String)
    type(String(repeating: XCUIKeyboardKey.delete.rawValue, count: typed.count), into: label)
  }

  func showAFace(until sentence: String) async throws {
    let permission = phone.alerts.buttons
      .matching(NSPredicate(format: "label IN %@", PersonAtThePhone.namesOfThePermission))
      .firstMatch
    for _ in 1...PersonAtThePhone.mostFaces {
      if permission.exists {
        permission.tap()
      }
      try await server.act(.showAFace)
      if text(sentence).waitForExistence(timeout: PersonAtThePhone.timeOfOneFace) {
        return
      }
    }
    XCTFail("the app did not open")
  }

  func leave() {
    XCUIDevice.shared.press(.home)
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
