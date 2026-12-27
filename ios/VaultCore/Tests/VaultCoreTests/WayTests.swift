import Foundation
import Testing

@testable import VaultCore

struct WayTests {
  private static let portWithoutAServer = "http://127.0.0.1:1"

  private func failure(until deadline: ContinuousClock.Instant) async throws -> WayFailure? {
    let address = try #require(ServerAddress(typed: WayTests.portWithoutAServer))
    let letter = Letter(method: .get, path: "/api/settings")
    let delivery = Delivery(address: address, headers: [:], deadline: deadline)
    do {
      let answered = try await WayOfTheNetwork().answer(to: letter, by: delivery)
      Issue.record("a port without a server answered with \(answered.status)")
      return nil
    } catch {
      return error
    }
  }

  @Test func aServerThatIsNotThereGivesNoAnswer() async throws {
    let failure = try await failure(until: .now.advanced(by: .seconds(10)))
    guard case .noAnswer = failure else {
      Issue.record("the failure is \(String(describing: failure))")
      return
    }
  }

  @Test func aRequestWhoseTimeIsOverIsNotSent() async throws {
    let failure = try await failure(until: .now)
    guard case .tooLate = failure else {
      Issue.record("the failure is \(String(describing: failure))")
      return
    }
  }
}
