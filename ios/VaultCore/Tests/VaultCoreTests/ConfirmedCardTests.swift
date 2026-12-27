import CryptoKit
import Foundation
import Testing

@testable import VaultCore

struct ConfirmedCardTests {
  nonisolated static let run =
    #"{"nonce":"AAECAwQFBgcICQoLDA0ODw","askedAt":"2026-12-26T09:00:00+09:00","program":"claude","keyMinutes":480,"askedMinutes":15,"keys":[{"name":"first","environment":null}]}"#
  nonisolated static let login =
    #"{"nonce":"AAECAwQFBgcICQoLDA0ODw","askedAt":"2026-12-26T09:00:00.123Z","kind":"login","page":"https://shop.example","minutes":15}"#

  nonisolated enum FaultOfAMac: CaseIterable {
    case isNotListed
    case hasAnotherSeal
    case hasADescriptionThatDoesNotOpen
    case askedAsAnotherMac
  }

  @Test(arguments: [run, login])
  func theFormOfAQuestionIsConfirmed(text: String) async throws {
    var world = try World()
    let approval = try asks(text, in: world)
    try await world.look()
    #expect(try world.card(approval).presses == [.approve, .refuse])
  }

  @Test(arguments: [
    (#""keyMinutes":480"#, #""keyMinutes":0"#), (#""keyMinutes":480"#, #""keyMinutes":1441"#),
    (#""keyMinutes":480"#, #""keyMinutes":1.5"#), (#""askedMinutes":15"#, #""askedMinutes":481"#),
    (#""askedMinutes":15"#, #""askedMinutes":0"#), (#""askedMinutes":15,"#, ""),
    (#"{"name":"first","environment":null}"#, ""), (#","environment":null"#, ""),
    (#""program":"claude","#, ""),
    (#""program":"claude","#, #""program":"claude","kind":"other","#),
    (#""program":"claude","#, #""program":"claude","kind":"login","#),
    (#""program":"claude","#, #""program":"claude","kind":null,"#),
    ("ODw", ""), (#""nonce":"AAECAwQFBgcICQoLDA0ODw","#, ""), ("2026-12-26T09", "soon"),
    (#"{"nonce""#, #"{"nonce"#),
  ])
  func aQuestionOfARunOfAnotherFormIsNotConfirmed(part: String, other: String) async throws {
    try await expectNoCard(of: ConfirmedCardTests.run.replacing(part, with: other))
  }

  @Test(arguments: [
    ("https://shop.example", "https://shop.example/admin"),
    ("https://shop.example", "https://SHOP.example"),
    ("https://shop.example", "https://shop.example:443"),
    ("https://shop.example", "ftp://shop.example"), (#""page":"https://shop.example","#, ""),
    (#""minutes":15"#, #""minutes":0"#), (#""minutes":15"#, #""minutes":1441"#),
    (#""minutes":15"#, #""minutes":1.5"#), (#","minutes":15"#, ""),
    (#""minutes":15"#, #""minutes":15,"note":"급해요""#), (#""kind":"login""#, #""kind":"other""#),
    ("ODw", ""), (#""nonce":"AAECAwQFBgcICQoLDA0ODw","#, ""), ("2026-12-26T09", "soon"),
    (#""askedAt":"2026-12-26T09:00:00.123Z","#, ""),
  ])
  func aQuestionOfALoginOfAnotherFormIsNotConfirmed(part: String, other: String) async throws {
    try await expectNoCard(of: ConfirmedCardTests.login.replacing(part, with: other))
  }

  @Test(arguments: FaultOfAMac.allCases, [run, login])
  func aMacThatIsNotOneOfTheAccountIsNotConfirmed(fault: FaultOfAMac, text: String) async throws {
    var world = try World()
    let approval = try asks(text, in: world)
    try bring(fault, into: world)

    try await world.look()

    #expect(try world.card(approval).contents == .unconfirmed)
    #expect(try world.card(approval).presses.isEmpty)
  }

  @Test func aCardThatIsConfirmedLaterTakesNoPressForAMoment() async throws {
    var world = try World()
    let macs = world.server.read().macs
    world.server.change { $0.macs = [] }
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    #expect(try world.card(approval).contents == .unconfirmed)
    world.server.change { $0.macs = macs }

    try await world.look()

    #expect(try world.card(approval).presses == [.approve, .refuse])
    #expect(try !world.card(approval).takes(.approve))
    world.waitAMoment()
    #expect(try world.card(approval).takes(.approve))
  }

  private func asks(_ text: String, in world: World) throws -> Identifier {
    let sealed = try world.mac.sealed(text: Data(text.utf8), for: world.device.person)
    let id = try Identifier.new()
    world.server.change { $0.approvals = [.init(id: id, mac: world.mac.id, question: sealed)] }
    return id
  }

  private func expectNoCard(of text: String) async throws {
    #expect(![ConfirmedCardTests.run, ConfirmedCardTests.login].contains(text))
    var world = try World()
    let approval = try asks(text, in: world)
    try await world.look()
    #expect(try world.card(approval).contents == .unconfirmed)
    #expect(try world.card(approval).presses.isEmpty)
  }

  private func bring(_ fault: FaultOfAMac, into world: World) throws {
    let other = try MacOfTheTests(in: world.account)
    let mine = world.mac.sealed
    let description = Data("작업실 맥".utf8)
    world.server.change { state in
      switch fault {
      case .isNotListed:
        state.macs = [(other.id, other.sealed)]
      case .hasAnotherSeal:
        let sealed = SealedDevice(
          publicKeys: mine.publicKeys, description: mine.description, seal: other.sealed.seal)
        state.macs = [(world.mac.id, sealed)]
      case .hasADescriptionThatDoesNotOpen:
        let sealed = SealedDevice(
          publicKeys: mine.publicKeys, description: description, seal: mine.seal)
        state.macs = [(world.mac.id, sealed)]
      case .askedAsAnotherMac:
        state.macs.append((other.id, other.sealed))
        state.approvals = state.approvals.map {
          .init(id: $0.id, mac: other.id, question: $0.question)
        }
      }
    }
  }
}
