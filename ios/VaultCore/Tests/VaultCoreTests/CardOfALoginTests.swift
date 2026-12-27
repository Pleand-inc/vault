import Foundation
import Testing

@testable import VaultCore

struct CardOfALoginTests {
  @Test func aCardTellsWhichMacAsksForWhichSiteAndListsTheLogin() async throws {
    var world = try World()
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://shop.example"))

    try await world.look()

    let card = try world.confirmed(approval)
    #expect(card.whoAsks == "작업실 맥의 Chrome이 로그인하려고 해요")
    #expect(
      card.asked
        == .login(
          site: "shop.example", minutes: 15,
          [.init(id: "shop", name: "본점", username: "main", site: nil)]))
    #expect(try world.card(approval).presses == [.approve, .refuse])
    #expect(try !world.card(approval).waitsForAPick)
  }

  @Test func aSiteWithoutALoginHasAReasonInPlaceOfAnApproval() async throws {
    var world = try World()
    let approval = try world.asks(
      LoginAskedOfTheTests(page: "https://shop.example.other.example"))

    try await world.look()

    #expect(try world.asked(on: approval).logins.isEmpty)
    #expect(try world.card(approval).presses == [.tellWhy, .refuse])
    #expect(
      try world.asked(on: approval).reasonsEndTheRequest
        == "이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요")
  }

  @Test func theLoginsAreInTheOrderOfTheirNamesAndThoseWithoutAPasswordAreLeftOut() async throws {
    var world = try World()
    for (id, title) in [("1", "다 계정"), ("2", "가 계정"), ("3", "나 계정")] {
      try world.put(.login(title, at: "https://order.example", as: "one"), as: id)
    }
    try world.put(.init(title: "열쇠", url: "https://order.example"), as: "4")
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://order.example"))

    try await world.look()

    #expect(
      try world.asked(on: approval).logins.map(\.name) == ["가 계정", "나 계정", "다 계정"])
  }

  @Test func aLoginWithoutATitleIsNamedByItsSite() async throws {
    var world = try World()
    try world.put(.init(url: "https://bare.example/start", password: "x"), as: "bare")
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://bare.example"))

    try await world.look()

    #expect(
      try world.asked(on: approval).logins
        == [.init(id: "bare", name: "bare.example", username: nil, site: nil)])
  }

  @Test func loginsOfOneNameAndOneUserNameAloneShowTheirSites() async throws {
    var world = try World()
    try world.put(.login("팀", at: "https://team.example", as: "one"), as: "1")
    try world.put(.login("팀", at: "https://login.team.example", as: "one"), as: "2")
    try world.put(.login("팀", at: "https://team.example", as: "two"), as: "3")
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://login.team.example"))

    try await world.look()

    #expect(
      try world.asked(on: approval).logins.map(\.site)
        == ["team.example", "login.team.example", nil])
  }

  @Test func anApprovalOfSeveralLoginsWaitsForAPick() async throws {
    var world = try World()
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://mail.example"))
    try await world.look()
    #expect(try world.card(approval).waitsForAPick)
    world.open.pick("mail", on: approval)
    #expect(try world.card(approval).picked == nil)
    world.waitAMoment()
    #expect(try !world.card(approval).takes(.approve))
    #expect(try world.card(approval).takes(.refuse))

    world.open.pick("mail", on: approval)
    world.open.pick("work", on: approval)
    world.open.pick("shop", on: approval)
    #expect(try world.card(approval).picked == "work")
    try await world.press(.approve, on: approval)

    #expect(
      try world.givenAnswer(to: approval).login
        == .init(url: "https://mail.example", username: "two", password: "password of 업무 메일"))
    world.open.pick("mail", on: approval)
    #expect(try world.card(approval).picked == "work")
    #expect(try world.card(approval).sentence == "승인했어요")
  }

  @Test func aPickStaysWithItsLoginUntilThatLoginIsGone() async throws {
    var world = try World()
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://mail.example"))
    try await world.lookAndWaitAMoment()
    world.open.pick("mail", on: approval)
    try world.put(.login("고객 메일", at: "https://mail.example", as: "three"), as: "customer")
    try await world.press(.approve, on: approval)
    #expect(try world.asked(on: approval).logins.map(\.id) == ["customer", "mail", "work"])
    #expect(try world.card(approval).picked == "mail")
    world.waitAMoment()
    try world.delete("mail")

    try await world.press(.approve, on: approval)

    #expect(try world.asked(on: approval).logins.map(\.id) == ["customer", "work"])
    #expect(try world.card(approval).picked == nil)
    #expect(try !world.card(approval).takes(.approve))
    #expect(try world.answers(to: approval).isEmpty)
  }

  @Test func aPickStandsStillWhileAnAnswerIsSentAndAfterOneThatWasLost() async throws {
    var world = try World()
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://mail.example"))
    try await world.lookAndWaitAMoment()
    world.open.pick("mail", on: approval)
    let begun = world.open.begin(.approve, on: approval)
    let press = try #require(begun)
    world.open.pick("work", on: approval)
    #expect(try world.card(approval).picked == "mail")
    world.server.plan(.lost(acting: true), for: "PUT")
    world.open.take(await press.outcome(from: try world.asServer()))
    world.waitAMoment()

    world.open.pick("work", on: approval)

    #expect(try world.card(approval).picked == "mail")
  }

  @Test func anotherLoginMayBePickedAfterAnAnswerThatTheServerDidNotTake() async throws {
    var world = try World()
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://mail.example"))
    try await world.lookAndWaitAMoment()
    world.open.pick("mail", on: approval)
    world.server.plan(.status(503), for: "PUT")
    try await world.press(.approve, on: approval)

    world.open.pick("work", on: approval)
    try await world.press(.approve, on: approval)

    #expect(try world.givenAnswer(to: approval).login?.username == "two")
  }

  @Test func anAnswerHoldsTheAddressTheUserNameAndThePasswordAlone() async throws {
    var world = try World()
    try world.put(
      .init(title: "본점", url: "https://shop.example/admin", password: "new"), as: "shop")
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://shop.example"))
    try await world.lookAndWaitAMoment()

    try await world.press(.approve, on: approval)

    #expect(
      try world.givenAnswer(to: approval)
        == .init(
          login: .init(url: "https://shop.example/admin", username: nil, password: "new")))
  }

  @Test func theReasonOfALoginSaysThatThereIsNone() async throws {
    var world = try World()
    let approval = try world.asks(LoginAskedOfTheTests(page: "https://absent.example"))
    try await world.lookAndWaitAMoment()

    try await world.press(.tellWhy, on: approval)

    #expect(try world.givenAnswer(to: approval) == .init(hasNoLogin: true))
    #expect(try world.card(approval).sentence == "이유를 보냈어요")
  }
}
