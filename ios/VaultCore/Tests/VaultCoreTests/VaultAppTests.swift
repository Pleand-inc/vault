import Foundation
import Testing

@testable import VaultCore

struct HeldPhone {
  let world: World
  let phone: StandInPhone
  var app: VaultApp

  init() throws {
    let world = try World()
    var state = StateOfThePhone()
    state.connection = try world.connection()
    state.accountKey = world.account.key
    state.signatureKey = world.keyOfTheDevice
    let wrapping = try world.account.wrapping(.oneTimeKey, under: Visit.oneTimeKey)
    world.server.change { $0.wrappings = [wrapping] }
    self.world = world
    phone = StandInPhone(state)
    app = VaultApp(on: phone)
  }

  var isOpen: Bool {
    guard case .open = app.stage else {
      return false
    }
    return true
  }

  var isLocked: Bool {
    guard case .locked = app.stage else {
      return false
    }
    return true
  }

  func steps() throws -> StepsOfAConnection {
    guard case .connecting(let steps) = app.stage else {
      Issue.record("the app does not show the steps of a connection")
      throw CancellationError()
    }
    return steps
  }

  func noteOfTheEnd() throws -> StepsOfAConnection.Note? {
    guard case .ended(let note) = app.stage else {
      Issue.record("the app does not say that its connection ended")
      throw CancellationError()
    }
    return note
  }

  func account() throws -> OpenAccount {
    guard case .open(let account, _) = app.stage else {
      Issue.record("the app is not open")
      throw CancellationError()
    }
    return account
  }

  mutating func finishTheOpening() async throws {
    let opening = try #require(app.opening)
    app.take(await opening.outcome(on: phone, by: world.server.way))
  }

  mutating func comeAndOpen() async throws {
    app.comeToTheFront()
    try await finishTheOpening()
  }

  mutating func look() async throws {
    let looked = await (try account()).nextLook.looked(at: try world.asServer())
    app.take(looked)
  }

  mutating func comeOpenAndLook() async throws {
    try await comeAndOpen()
    try await look()
    app.changeTheAccount { account in
      for card in account.cards {
        account.endPause(card.pause, on: card.id)
      }
    }
  }

  mutating func finding(typing typed: String) async throws -> Finding {
    app.changeTheSteps { steps in
      steps.typed = typed
      steps.goOn()
    }
    let errand = try #require(try steps().errand)
    return await errand.finding(
      by: ThisDevice(name: "iPhone", way: world.server.way, keys: phone))
  }

  mutating func findingOfAnAddition() async throws -> Finding {
    phone.change { $0.connection = nil }
    app.comeToTheFront()
    for typed in [StandInServer.address, Visit.email, StateOfTheServer.code] {
      app.take(try await finding(typing: typed))
    }
    return try await finding(typing: Visit.oneTimeKey)
  }

  mutating func beginAPress(_ press: Press, on approval: Identifier) throws -> PressUnderWay {
    app.begin(press, on: approval)
    return try #require(app.pressesUnderWay.last)
  }
}

struct VaultAppTests {
  @Test func aPhoneWithoutAConnectionShowsTheStepsAndHoldsNoOldKey() throws {
    var held = try HeldPhone()
    held.phone.change { $0.connection = nil }

    held.app.comeToTheFront()

    #expect(try held.steps().step == .server)
    #expect(try held.steps().note == nil)
    #expect(held.app.opening == nil)
    #expect(held.phone.read().holdsNothing)
  }

  @Test func theAppAsksOnceWhenItComesToTheFrontAndThenShowsWhatWaits() async throws {
    var held = try HeldPhone()
    let approval = try held.world.asks(RunOfTheTests(for: "first"))
    #expect(held.app.opening == nil)

    try await held.comeAndOpen()
    try await held.look()

    #expect(held.phone.read().reasons == ["승인을 기다리는 요청을 보여 주려고 해요"])
    #expect(try held.account().cards.map(\.id) == [approval])
    held.app.comeToTheFront()
    #expect(held.app.opening == nil)
    #expect(held.isOpen)
  }

  @Test func aQuestionThatWasPutAwayLeavesTheAppLockedUntilItIsOpened() async throws {
    var held = try HeldPhone()
    held.phone.change { $0.refuses = [.giveTheAccountKey] }
    try await held.comeAndOpen()
    #expect(held.isLocked)
    #expect(held.app.opening == nil)
    #expect(held.world.server.asked.isEmpty)
    held.phone.change { $0.refuses = [] }

    held.app.open()
    try await held.finishTheOpening()

    #expect(held.isOpen)
  }

  @Test func leavingTheScreenLocksAndTheNextFrontAsksAgain() async throws {
    var held = try HeldPhone()
    try await held.comeAndOpen()

    held.app.leaveTheScreen()
    #expect(held.isLocked)
    #expect(held.app.opening == nil)
    try await held.comeAndOpen()

    #expect(held.isOpen)
    #expect(held.phone.read().reasons.count == 2)
  }

  @Test func anOpeningThatEndsAfterTheAppWasLeftOpensNothing() async throws {
    var held = try HeldPhone()
    held.app.comeToTheFront()
    let opening = try #require(held.app.opening)
    held.app.leaveTheScreen()

    held.app.take(await opening.outcome(on: held.phone, by: held.world.server.way))

    #expect(held.isLocked)
  }

  @Test func anAppThatIsNotTouchedLocksAndATouchKeepsItOpen() async throws {
    var held = try HeldPhone()
    try await held.comeAndOpen()
    let touches = held.app.touches
    held.app.touch()

    held.app.lockWithoutATouch(since: touches)
    #expect(held.isOpen)
    held.app.lockWithoutATouch(since: held.app.touches)

    #expect(held.isLocked)
    #expect(held.app.opening == nil)
  }

  @Test func aLookThatEndsAfterTheLockShowsNothing() async throws {
    var held = try HeldPhone()
    let approval = try held.world.asks(RunOfTheTests(for: "first"))
    try await held.comeAndOpen()
    let look = try held.account().nextLook
    held.app.leaveTheScreen()

    let looked = await look.looked(at: try held.world.asServer())
    held.app.take(looked)
    #expect(held.isLocked)
    try await held.comeAndOpen()
    held.app.take(looked)
    #expect(try held.account().cards.isEmpty)
    try await held.look()

    #expect(try held.account().cards.map(\.id) == [approval])
  }

  @Test func aDeviceThatTheServerDoesNotKnowForgetsItsConnection() async throws {
    var held = try HeldPhone()
    try await held.comeAndOpen()
    held.world.server.change { $0.devices = [] }

    try await held.look()

    #expect(try held.noteOfTheEnd() == nil)
    #expect(held.phone.read().holdsNothing)
    held.app.connectAgain()
    #expect(try held.steps().step == .server)
  }

  @Test func aConnectionThatCannotBeForgottenIsToldAsAFault() async throws {
    var held = try HeldPhone()
    try await held.comeAndOpen()
    held.world.server.change { $0.devices = [] }
    held.phone.change { $0.refuses = [.removeTheKeys] }

    try await held.look()

    #expect(try held.noteOfTheEnd() == .trouble(.fault))
  }

  @Test func aServerThatIsAwayKeepsTheConnection() async throws {
    var held = try HeldPhone()
    try await held.comeAndOpen()
    held.world.server.plan(.status(503), for: "GET /api/approvals")

    try await held.look()

    #expect(held.isOpen)
    #expect(try !held.account().reachesTheServer)
    #expect(held.phone.read().connection != nil)
  }

  @Test(arguments: [false, true])
  func aKeyThatIsGoneEndsTheDeviceAndLeadsToANewConnection(isAway: Bool) async throws {
    var held = try HeldPhone()
    held.phone.change { $0.accountKey = nil }
    if isAway {
      held.world.server.plan(.lost(acting: false), for: "POST")
    }

    try await held.comeAndOpen()

    let device = held.world.device.id
    #expect(held.world.server.asked == ["POST /api/devices/\(device)/end"])
    #expect(held.world.server.read().devices.map(\.isEnded) == [!isAway])
    #expect(try held.steps().note == .connectAgain)
    #expect(held.phone.read().holdsNothing)
  }

  @Test(arguments: [StateOfThePhone.Act.giveTheSignatureKey, .readTheFile])
  func aFaultOfThePhoneKeepsTheConnection(act: StateOfThePhone.Act) async throws {
    var held = try HeldPhone()
    held.phone.change { $0.refuses = [act] }

    held.app.comeToTheFront()
    if held.app.opening != nil {
      try await held.finishTheOpening()
    }

    #expect(held.isLocked)
    #expect(!held.phone.read().holdsNothing)
    held.phone.change { $0.refuses = [] }
    held.app.open()
    try await held.finishTheOpening()
    #expect(held.isOpen)
  }

  @Test func aPhoneWithoutAPasscodeAsksForOneBeforeAnythingElse() async throws {
    var held = try HeldPhone()
    held.phone.change { $0.hasAPasscode = false }
    held.app.comeToTheFront()
    #expect(held.app.needsAPasscode)
    #expect(held.app.opening == nil)
    held.app.leaveTheScreen()
    held.phone.change { $0.hasAPasscode = true }

    try await held.comeAndOpen()

    #expect(!held.app.needsAPasscode)
    #expect(held.isOpen)
  }

  @Test(arguments: [false, true])
  func aConnectionThatWasMadeOpensInFrontAlone(isAway: Bool) async throws {
    var held = try HeldPhone()
    let finding = try await held.findingOfAnAddition()
    if isAway {
      held.app.leaveTheScreen()
    }

    held.app.take(finding)

    #expect(held.isLocked)
    #expect(held.phone.read().connection != nil)
    #expect((held.app.opening != nil) == !isAway)
    held.app.comeToTheFront()
    try await held.finishTheOpening()
    #expect(held.isOpen)
  }

  @Test func aConnectionThatIsNotWrittenLeavesNoKeyBehind() async throws {
    var held = try HeldPhone()
    let finding = try await held.findingOfAnAddition()
    held.phone.change { $0.refuses = [.writeTheFile] }

    held.app.take(finding)

    #expect(try held.steps().note == .trouble(.fault))
    #expect(held.phone.read().holdsNothing)
  }

  @Test func aPressGoesOnAfterTheAppWasLeft() async throws {
    var held = try HeldPhone()
    let approval = try held.world.asks(RunOfTheTests(for: "first"))
    try await held.comeOpenAndLook()
    let press = try held.beginAPress(.approve, on: approval)
    held.app.leaveTheScreen()
    #expect(held.app.pressesUnderWay.map(\.id) == [press.id])

    held.app.take(await press.outcome(from: try held.world.asServer()))

    #expect(held.app.pressesUnderWay.isEmpty)
    #expect(held.isLocked)
    #expect(try held.world.givenAnswer(to: approval).keys?.count == 1)
  }

  @Test func aPressOfADeviceThatTheServerDoesNotKnowEndsTheConnectionAlsoWhenLocked()
    async throws
  {
    var held = try HeldPhone()
    let approval = try held.world.asks(RunOfTheTests(for: "first"))
    try await held.comeOpenAndLook()
    let press = try held.beginAPress(.refuse, on: approval)
    held.app.leaveTheScreen()
    held.world.server.change { $0.devices = [] }

    held.app.take(await press.outcome(from: try held.world.asServer()))

    #expect(try held.noteOfTheEnd() == nil)
    #expect(held.phone.read().holdsNothing)
  }
}
