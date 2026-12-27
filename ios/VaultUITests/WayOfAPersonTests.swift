import XCTest

nonisolated final class WayOfAPersonTests: XCTestCase {
  @MainActor func testAPersonConnectsTheAppAndAnswersApprovals() async throws {
    continueAfterFailure = false
    let person = PersonAtThePhone(server: try ServerOfTheTest())
    person.app.launch()
    try await person.findNoServerBehindARedirect()
    try await person.connect()
    try await person.approveARun()
    try await person.leaveAndComeBack()
    try await person.approveALogin()
    try await person.refuseWithTheLargestText()
    try await person.loseTheConnection()
    let cookies = try await person.server.told(.countOfCookies)
    XCTAssertEqual(cookies, "0")
  }
}
