import Foundation
import Testing

@testable import VaultCore

struct PressTests {
  private static let away = "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요"
  private static let keysChanged = "금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요"

  @Test func anApprovalGivesTheKeysOfTheQuestionWithTheirFieldsAndNoOther() async throws {
    var world = try World()
    var store = EntryOfTheTests.key("store", holding: "value of store")
    store.url = "https://store.example/v1"
    store.scheme = "sigv4"
    store.username = "someone"
    try world.put(store, as: "store")
    var staging = EntryOfTheTests.key("records", holding: "of staging")
    staging.environment = "staging"
    try world.put(staging, as: "staging")
    try world.put(.login("records", at: "https://records.example", as: "one"), as: "login")
    let approval = try world.asks(RunOfTheTests(for: "store", inProduction: ["records"]))
    try await world.lookAndWaitAMoment()

    try await world.press(.approve, on: approval)

    #expect(
      try world.givenAnswer(to: approval)
        == .init(keys: [
          .init(
            name: "store", environment: nil, level: "open", kind: "key",
            url: "https://store.example/v1", scheme: "sigv4", username: "someone",
            password: "value of store"),
          .init(
            name: "records", environment: "production", level: "asked", kind: "key",
            url: "https://api.example/v1", scheme: "x-api-key", username: nil,
            password: "value of records"),
        ]))
    #expect(try world.card(approval).sentence == "승인했어요")
    #expect(try world.card(approval).presses.isEmpty)
  }

  @Test func keysWithATypeOrAChoiceInTheAnswerAreGivenByTheirLevelAlone() async throws {
    var world = try World()
    let approval = try world.asksForKeysWithATypeOrAChoice()
    try await world.lookAndWaitAMoment()

    try await world.press(.approve, on: approval)

    #expect(
      try world.givenAnswer(to: approval).keys?.map { [$0.name, $0.level] } == [
        ["panel", "open"], ["pages", "open"], ["letters", "asked"], ["old", "open"],
        ["signing", "open"],
      ])
    #expect(
      try world.fieldsOfTheKeysGiven(to: approval).allSatisfy {
        $0.isDisjoint(with: ["type", "confirmation"])
      })
  }

  @Test func aKeyIsGivenWithItsEightFieldsAloneToAMacThatTakesATimeInTheAnswer() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first", inProduction: ["records"]))
    try await world.lookAndWaitAMoment()

    try await world.press(.approve, on: approval)

    let fields: Set = [
      "name", "environment", "level", "kind", "url", "scheme", "username", "password",
    ]
    #expect(try world.fieldsOfTheKeysGiven(to: approval) == [fields, fields])
    #expect(!world.server.asked.contains { $0.contains("key-confirmation") })
  }

  @Test func theReasonsNameTheKeysThatAreNotGivenAndNoOther() async throws {
    var world = try World()
    try world.put(.key("second", holding: "another"), as: "second-2")
    let approval = try world.asks(
      RunOfTheTests(for: "first", "second", inProduction: ["missing"]))
    try await world.lookAndWaitAMoment()

    try await world.press(.tellWhy, on: approval)

    #expect(
      try world.givenAnswer(to: approval)
        == .init(notGiven: [
          .init(name: "second", environment: nil, reason: "two-keys"),
          .init(name: "missing", environment: "production", reason: "no-key"),
        ]))
    #expect(try world.card(approval).sentence == "이유를 보냈어요")
  }

  @Test func aRefusalIsSentWithoutReadingTheEntries() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "absent"))
    try await world.lookAndWaitAMoment()
    world.forgetWhatWasAsked()

    try await world.press(.refuse, on: approval)

    #expect(world.server.asked == ["PUT /api/approvals/\(approval.text)"])
    #expect(try world.answers(to: approval) == [nil])
    #expect(try world.card(approval).sentence == "거절했어요")
  }

  @Test func aPressReadsTheEntriesThatChangedAloneAndGivesTheNewValue() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first", "second"))
    try await world.lookAndWaitAMoment()
    try world.put(.key("first", holding: "new value"), as: "first")
    world.forgetWhatWasAsked()

    try await world.press(.approve, on: approval)

    #expect(
      world.server.asked == [
        "GET /api/entries", "GET /api/entries?id=first", "PUT /api/approvals/\(approval.text)",
      ])
    #expect(
      try world.givenAnswer(to: approval).keys?.map(\.password)
        == ["new value", "value of second"])
    #expect(Set(world.server.read().asked.map(\.deadline)).count == 1)
  }

  @Test func aKeyThatWentCameTwiceOrBecameAnAskedOneSendsNothingAndDrawsTheCardAnew()
    async throws
  {
    let changes: [((World) throws -> Void, KeyOnACard.Held, [Press])] = [
      ({ try $0.delete("first") }, .never, [.tellWhy, .refuse]),
      (
        { try $0.put(.key("first", holding: "x"), as: "first-2") }, .moreThanOnce,
        [.tellWhy, .refuse]
      ),
      (
        {
          var asked = EntryOfTheTests.key("first", holding: "x")
          asked.level = "asked"
          try $0.put(asked, as: "first")
        }, .once(minutes: 15), [.approve, .refuse]
      ),
    ]
    for (change, held, presses) in changes {
      var world = try World()
      let approval = try world.asks(RunOfTheTests(for: "first"))
      try await world.lookAndWaitAMoment()
      try change(world)

      try await world.press(.approve, on: approval)

      #expect(try world.answers(to: approval).isEmpty)
      #expect(try world.card(approval).sentence == PressTests.keysChanged)
      #expect(try world.card(approval).presses == presses)
      guard case .keys(_, let keys) = try world.asked(on: approval) else {
        Issue.record("the card asks for no key")
        return
      }
      #expect(keys.map(\.held) == [held])
    }
  }

  @Test func aKeyThatGetsATypeOrAChoiceWhileTheCardStoodIsGivenAsAnOpenOne() async throws {
    let first = EntryOfTheTests.key("first", holding: "new value")
    let signing = EntryOfTheTests.key("signing", holding: "new value").inProduction()
    let changes = [
      (RunOfTheTests(for: "first"), "first", first.with(type: "service-management")),
      (RunOfTheTests(for: "first"), "first", first.with(confirmation: .word("important"))),
      (RunOfTheTests(for: "first"), "first", first.with(type: "other", confirmation: .number(7))),
      (
        RunOfTheTests(inProduction: ["signing"]), "signing", signing.with(type: "server-secrets")
      ),
    ]
    for (question, id, changed) in changes {
      var world = try World()
      try world.put(signing, as: "signing", version: 1)
      let approval = try world.asks(question)
      try await world.lookAndWaitAMoment()
      try world.put(changed, as: id)

      try await world.press(.approve, on: approval)

      #expect(
        try world.givenAnswer(to: approval).keys?.map { [$0.name, $0.level, $0.password] }
          == [[id, "open", "new value"]])
    }
  }

  @Test func aKeyThatGetsAChoiceAndTheLevelWhileTheCardStoodSendsNothingAndIsShownAsAnAskedOne()
    async throws
  {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    let changed = EntryOfTheTests.key("first", holding: "value of first")
    try world.put(changed.with(confirmation: .word("usual"), level: "asked"), as: "first")

    try await world.press(.approve, on: approval)

    #expect(try world.answers(to: approval).isEmpty)
    #expect(
      try world.textsOfTheKeys(on: approval) == [["first", "15분 동안 열려요", "쓸 때마다 묻는 키"]])
    #expect(try world.card(approval).presses.contains(.approve))
    #expect(try world.card(approval).sentence == PressTests.keysChanged)
  }

  @Test func aKeyThatCameSendsNoReasonAndIsGivenAtTheNextPress() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "absent"))
    try await world.lookAndWaitAMoment()
    try world.put(.key("absent", holding: "here now"), as: "absent", version: 1)

    try await world.press(.tellWhy, on: approval)
    #expect(try world.answers(to: approval).isEmpty)
    #expect(try world.card(approval).sentence == PressTests.keysChanged)
    world.waitAMoment()
    try await world.press(.approve, on: approval)

    #expect(try world.givenAnswer(to: approval).keys?.map(\.password) == ["here now"])
  }

  @Test func aLoginThatShowsAnotherThingSendsNothing() async throws {
    let shop = "https://shop.example"
    let changes: [((World) throws -> Void, [String?])] = [
      ({ try $0.put(.login("본점", at: shop, as: "other"), as: "shop") }, ["other"]),
      ({ try $0.put(.login("지점", at: shop, as: "main"), as: "shop") }, ["main"]),
      ({ try $0.put(.login("둘째", at: shop, as: "two"), as: "two") }, ["two", "main"]),
      ({ try $0.delete("shop") }, []),
    ]
    for (change, usernames) in changes {
      var world = try World()
      let approval = try world.asks(LoginAskedOfTheTests(page: shop))
      try await world.lookAndWaitAMoment()
      try change(world)

      try await world.press(.approve, on: approval)

      #expect(try world.answers(to: approval).isEmpty)
      #expect(
        try world.card(approval).sentence
          == "금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요")
      #expect(try world.asked(on: approval).logins.map(\.username) == usernames)
      #expect(try world.card(approval).picked == nil)
    }
  }

  @Test(arguments: [("first", Press.approve), ("absent", .tellWhy)])
  func entriesThatCannotBeReadSendNothing(key: String, press: Press) async throws {
    for failure in [StateOfTheServer.Plan.status(503), .lost(acting: false), .body("{}")] {
      var world = try World()
      let approval = try world.asks(RunOfTheTests(for: key))
      try await world.lookAndWaitAMoment()
      world.server.plan(failure, for: "GET /api/entries")

      try await world.press(press, on: approval)

      #expect(try world.answers(to: approval).isEmpty)
      #expect(try world.card(approval).sentence == PressTests.away)
      #expect(try world.card(approval).takes(press))
      #expect(try world.card(approval).takes(.refuse))
    }
  }

  @Test func aChangedEntryWhoseCiphertextCannotBeReadSendsNothing() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    try world.put(.key("first", holding: "new value"), as: "first")
    world.server.plan(.status(503), for: "GET /api/entries?id=first")
    world.forgetWhatWasAsked()

    try await world.press(.approve, on: approval)

    #expect(world.server.asked == ["GET /api/entries", "GET /api/entries?id=first"])
    #expect(try world.answers(to: approval).isEmpty)
    #expect(try world.card(approval).sentence == PressTests.away)
  }

  @Test func aCardTakesNoOtherPressUntilTheAnswerOfTheFirst() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    let begun = world.open.begin(.approve, on: approval)
    let press = try #require(begun)

    for other in [Press.approve, .refuse] {
      let second = world.open.begin(other, on: approval)
      #expect(second == nil)
    }
    #expect(try world.card(approval).isSending)
    world.open.take(await press.outcome(from: try world.asServer()))

    #expect(try world.answers(to: approval).count == 1)
    #expect(try !world.card(approval).isSending)
  }

  @Test(arguments: [404, 409])
  func anAnswerThatComesTooLateIsTold(status: Int) async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    world.server.plan(.status(status), for: "PUT")

    try await world.press(.approve, on: approval)

    #expect(try world.card(approval).sentence == "이미 끝난 요청이에요")
    #expect(try world.card(approval).presses.isEmpty)
  }

  @Test func anAnswerThatTheServerDidNotTakeMayBeSentAgain() async throws {
    for status in [503, 429, 500, 302] {
      var world = try World()
      let approval = try world.asks(RunOfTheTests(for: "first"))
      try await world.lookAndWaitAMoment()
      world.server.plan(.status(status), for: "PUT")
      try await world.press(.approve, on: approval)
      #expect(try world.card(approval).sentence == PressTests.away)
      #expect(try world.card(approval).presses == [.approve, .refuse])

      try await world.press(.approve, on: approval)

      #expect(try world.card(approval).sentence == "승인했어요")
    }
  }

  @Test(arguments: [("first", Press.approve), ("first", .refuse), ("absent", .tellWhy)])
  func anAnswerThatMayHaveArrivedIsSentAgainAsItWas(key: String, press: Press) async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: key))
    try await world.lookAndWaitAMoment()
    world.server.plan(.lost(acting: false), for: "PUT")
    try await world.press(press, on: approval)
    #expect(try world.card(approval).presses == [press])
    #expect(try !world.card(approval).takes(press))
    world.waitAMoment()
    world.forgetWhatWasAsked()
    world.server.plan(.lost(acting: true), for: "PUT")

    try await world.press(press, on: approval)
    try await world.press(press, on: approval)

    let bodies = world.server.asked(startingWith: "PUT").map(\.body)
    #expect(world.server.asked.count == 2)
    #expect(Set(bodies).count == 1)
    #expect(
      try world.card(approval).sentence == "이미 끝난 요청이에요. 앞서 보낸 답이 전해졌을 수 있어요")
    #expect(try world.card(approval).presses.isEmpty)
  }

  @Test func aListWithoutTheApprovalAfterALostAnswerSaysThatItMayHaveArrived() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    world.server.plan(.lost(acting: true), for: "PUT")
    try await world.press(.approve, on: approval)

    try await world.look()

    #expect(try world.card(approval).said == .overAfterAnAnswer)
  }

  @Test func anAnswerIsForTheQuestionThatTheCardShowed() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    let shown = try world.confirmed(approval).sealedQuestion
    let other = try world.mac.sealed(RunOfTheTests(for: "second"), for: world.device.person)
    world.server.change {
      $0.approvals = [.init(id: approval, mac: world.mac.id, question: other)]
    }
    try await world.look()

    try await world.press(.approve, on: approval)

    let sent = try #require(world.server.asked(startingWith: "PUT").first?.fields["answer"])
    let answer = try #require(Base64Url(text: sent)).bytes
    let opened = try world.mac.opened(answer, to: shown, of: approval)
    #expect(opened.keys?.map(\.name) == ["first"])
  }

  @Test func anAnswerOpensForItsApprovalItsQuestionAndItsMacAlone() async throws {
    var world = try World()
    let approvals = try [
      world.asks(RunOfTheTests(for: "first")), world.asks(RunOfTheTests(for: "first")),
    ]
    try await world.lookAndWaitAMoment()
    for approval in approvals {
      try await world.press(.approve, on: approval)
    }
    let waiting = world.server.read().approvals
    let answers = waiting.flatMap(\.answers).compactMap { $0 }
    let answer = try #require(answers.first)
    let first = try #require(waiting.first)
    let second = try #require(waiting.last)
    let other = try MacOfTheTests(in: world.account)

    #expect(answer.first == 1)
    #expect(answers.map { $0[1..<78] }.count == Set(answers.map { $0[1..<78] }).count)
    #expect(try world.mac.opened(answer, to: first.question, of: first.id).keys?.count == 1)
    var changed = answer
    changed[changed.endIndex - 1] ^= 1
    #expect(throws: (any Error).self) {
      try world.mac.opened(changed, to: first.question, of: first.id)
    }
    #expect(throws: (any Error).self) {
      try world.mac.opened(answer, to: first.question, of: second.id)
    }
    #expect(throws: (any Error).self) {
      try world.mac.opened(answer, to: second.question, of: first.id)
    }
    #expect(throws: (any Error).self) {
      try other.opened(answer, to: first.question, of: first.id)
    }
  }

  @Test func aPressHoldsTheEntriesOfItsQuestionAlone() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()

    let begun = world.open.begin(.approve, on: approval)

    guard case .newAnswer(let new) = try #require(begun).work else {
      Issue.record("the press makes no answer")
      return
    }
    let shop = try #require(Site(address: "https://shop.example"))
    #expect(new.account.entries.keys(named: .init(name: "first", environment: nil)).count == 1)
    #expect(new.account.entries.keys(named: .init(name: "second", environment: nil)).isEmpty)
    #expect(new.account.entries.logins(fitting: shop).isEmpty)
  }

  @Test func aCardTakesNoPressInTheMomentAfterItAppearedChangedOrMoved() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.look()
    let early = world.open.begin(.approve, on: approval)
    #expect(early == nil)
    let appeared = try world.card(approval).pause
    world.open.takeNoPressForAMoment(on: approval)

    world.open.endPause(appeared, on: approval)
    #expect(try !world.card(approval).takes(.approve))
    world.waitAMoment()
    #expect(try world.card(approval).takes(.approve))
    try world.delete("first")
    try await world.press(.approve, on: approval)
    let afterAChange = world.open.begin(.tellWhy, on: approval)
    #expect(afterAChange == nil)
    world.waitAMoment()

    try await world.press(.tellWhy, on: approval)

    #expect(try world.card(approval).sentence == "이유를 보냈어요")
  }
}
