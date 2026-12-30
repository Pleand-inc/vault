import Foundation
import Testing

@testable import VaultCore

struct CardOfARunTests {
  @Test func aCardTellsWhoAsksForWhichKeysAndForHowLong() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first", inProduction: ["records"]))

    try await world.look()

    let card = try world.confirmed(approval)
    #expect(card.whoAsks == "작업실 맥의 명령이 키를 쓰려고 해요")
    #expect(card.askedAt.told(at: Date()) == "방금")
    #expect(
      card.asked
        == .keys(
          program: "deploy",
          [
            .init(
              name: "first", environment: nil, held: .once(minutes: 480), isAskedEachTime: false),
            .init(
              name: "records", environment: "production", held: .once(minutes: 15),
              isAskedEachTime: true),
          ]))
    #expect(try world.card(approval).presses == [.approve, .refuse])
  }

  @Test func keysWithATypeOrAChoiceOnTheCardAreShownByTheirLevelAlone() async throws {
    var world = try World()
    let approval = try world.asksForKeysWithATypeOrAChoice()

    try await world.look()

    #expect(
      try world.textsOfTheKeys(on: approval) == [
        ["panel", "8시간 동안 열려요"], ["pages", "8시간 동안 열려요"],
        ["letters", "15분 동안 열려요", "쓸 때마다 묻는 키"], ["old", "8시간 동안 열려요"],
        ["signing (production)", "8시간 동안 열려요"],
      ])
  }

  @Test(arguments: [true, nil])
  func theMinutesOfAQuestionAreToldWhetherOrNotItsMacTakesATimeInTheAnswer(
    takesOpensFor: Bool?
  ) async throws {
    var world = try World()
    var question = RunOfTheTests(for: "first", inProduction: ["records"])
    question.keyMinutes = 90
    question.askedMinutes = 5
    question.takesOpensFor = takesOpensFor
    let approval = try world.asks(question)

    try await world.look()

    #expect(
      try world.textsOfTheKeys(on: approval) == [
        ["first", "1시간 30분 동안 열려요"],
        ["records (production)", "5분 동안 열려요", "쓸 때마다 묻는 키"],
      ])
    #expect(!world.server.asked.contains { $0.contains("key-confirmation") })
  }

  @Test func theCardsOfTwoMacsStandInTheOrderInWhichTheyCame() async throws {
    var world = try World()
    let other = try MacOfTheTests(named: "집 맥", in: world.account)
    world.server.change { $0.macs.append((other.id, other.sealed)) }
    let first = try world.asks(RunOfTheTests(for: "first"))
    try await world.look()
    let second = try world.asks(LoginAskedOfTheTests(page: "https://shop.example"), from: other)
    try await world.look()

    #expect(world.open.cards.map(\.id) == [first, second])
    #expect(try world.confirmed(first).name == "작업실 맥")
    #expect(try world.confirmed(second).name == "집 맥")
  }

  @Test func aKeyThatIsMissingOrThereTwiceIsNamedAndHasAReasonInPlaceOfAnApproval() async throws {
    var world = try World()
    try world.put(.key("second", holding: "another"), as: "second-2")
    let approval = try world.asks(
      RunOfTheTests(for: "first", "second", "absent", inProduction: ["first"]))

    try await world.look()

    guard case .keys(_, let keys) = try world.asked(on: approval) else {
      Issue.record("the card asks for no key")
      return
    }
    #expect(
      keys.map(\.whatItGives) == [
        "8시간 동안 열려요", "이 기기의 금고에 second 키가 여러 개예요", "이 기기의 금고에 absent 키가 없어요",
        "이 기기의 금고에 first (production) 키가 없어요",
      ])
    #expect(try world.card(approval).presses == [.tellWhy, .refuse])
    #expect(
      try world.asked(on: approval).reasonsEndTheRequest
        == "키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요")
  }

  @Test(arguments: [
    #"{}"#, #"{"title":"second","password":"x","kind":"key","scheme":"x-api-key"}"#,
    #"{"title":"second","password":"x","kind":"key","url":"http://a.example","scheme":"bearer"}"#,
    #"{"title":"second","password":"x","kind":"key","url":"https://a.example","scheme":"basic"}"#,
    #"{"title":"second","password":"x","kind":"key","url":"https://a.example","scheme":"bearer","level":"open"}"#,
    #"{"title":"second","password":"x","kind":"key","url":"https://a.example","scheme":"bearer","level":"maker"}"#,
    #"{"title":"second","password":"x","kind":"key","url":"https://a.example","scheme":"bearer","environment":"Test"}"#,
    #"{"title":"second","password":"x","kind":"note"}"#, "no object",
  ])
  func anEntryThatIsNoKeyCountsAsOneThatIsNotThere(plaintext: String) async throws {
    var world = try World()
    let version = VersionOfAnEntry(id: "second", version: 2, deleted: false)
    let ciphertext = try world.account.sealed(Data(plaintext.utf8), as: version)
    world.server.change { state in
      state.entries.removeAll { $0.version.id == "second" }
      state.entries.append(.init(version: version, ciphertext: ciphertext))
    }
    try await expectThatSecondIsMissing(in: &world)
  }

  @Test func anEntryWhoseCiphertextWasChangedCountsAsOneThatIsNotThere() async throws {
    var world = try World()
    world.server.change { state in
      state.entries = state.entries.map { stored in
        var ciphertext = stored.ciphertext
        if stored.version.id == "second" {
          ciphertext[ciphertext.endIndex - 1] ^= 1
        }
        return .init(version: stored.version, ciphertext: ciphertext)
      }
    }
    try await expectThatSecondIsMissing(in: &world)
  }

  private func expectThatSecondIsMissing(in world: inout World) async throws {
    let approval = try world.asks(RunOfTheTests(for: "first", "second"))
    try await world.look()
    guard case .keys(_, let keys) = try world.asked(on: approval) else {
      Issue.record("the card asks for no key")
      return
    }
    #expect(keys.map(\.held) == [.once(minutes: 480), .never])
  }

  @Test func aCardThatEndedKeepsItsPlaceWithoutAButton() async throws {
    var world = try World()
    let first = try world.asks(RunOfTheTests(for: "first"))
    let second = try world.asks(RunOfTheTests(for: "second"))
    try await world.lookAndWaitAMoment()
    try await world.press(.refuse, on: first)
    world.server.change { $0.approvals = [] }

    try await world.look()

    #expect(world.open.cards.map(\.id) == [first, second])
    #expect(world.open.cards.map(\.said) == [.taken(.refuse), .over])
    #expect(world.open.cards.map(\.sentence) == ["거절했어요", "이미 끝난 요청이에요"])
    #expect(world.open.cards.flatMap(\.presses).isEmpty)
    #expect(world.open.shown == .cards)
  }
}
