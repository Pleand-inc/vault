import Foundation
import Testing

@testable import VaultCore

struct AdditionTests {
  @Test func aOneTimeKeyInAnotherWritingConnectsTheDevice() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheKey()

    let connection = await visit.goOn(with: " abcd efgh jkmn opqr ")

    let made = try #require(connection)
    #expect(made.address.text == StandInServer.address)
    #expect(made.name == "보기 회사")
    #expect(made.email == Visit.email)
    #expect(made.person == visit.server.read().person)
    let device = try #require(visit.server.read().devices.first)
    #expect(made.device == device.id)
    #expect(visit.account.key.nameUnderASeal(device.sealed, sealedWith: .seal) == "iPhone")
    #expect(visit.phone.read().accountKey == visit.account.key)
    #expect(
      visit.phone.read().signatureKey?.key.publicKey.x963Representation
        == device.sealed.publicKeys.signature)
  }

  @Test func theSecondOfTwoWrappingsOpensTheAccount() async throws {
    var visit = try Visit()
    let account = visit.account
    let wrappings = [
      try account.wrapping(.connectionKey, under: Visit.keptKey.replacing("A", with: "B")),
      try account.wrapping(.connectionKey, under: Visit.keptKey),
    ]
    visit.server.change { $0.wrappings = wrappings }
    await visit.goToTheStepOfTheKey()

    let connection = await visit.goOn(with: Visit.keptKey)

    #expect(connection != nil)
  }

  @Test(arguments: [
    ("no key", Trouble.wrongConnectionKey), ("", .wrongConnectionKey),
    ("ABCD-EFGH-JKMN-0PQU", .wrongConnectionKey),
    (Visit.keptKey, .wrongConnectionKey), ("ABCD-EFGH-JKMN-0PQQ", .wrongOneTimeKey),
  ])
  func aKeyThatOpensNothingIsTold(typed: String, trouble: Trouble) async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheKey()

    await visit.goOnWithoutAConnection(with: typed)

    #expect(visit.trouble == trouble)
    #expect(visit.steps.typed == typed)
    #expect(visit.server.asked(startingWith: "POST /api/devices").isEmpty)
    #expect(visit.phone.read().holdsNothing)
  }

  @Test func anAccountThatWasMadeAnewDoesNotTakeAKeyOfTheOldOne() async throws {
    var visit = try Visit()
    visit.server.change { $0.proof = Data(ofRandomBytes: 32) }
    await visit.goToTheStepOfTheKey()

    await visit.goOnWithoutAConnection(with: Visit.oneTimeKey)

    #expect(visit.trouble == .keyOfAnotherAccount)
    #expect(visit.phone.read().holdsNothing)
  }

  @Test func aServerThatIsAwayKeepsTheKeyInTheFieldAndTheNextPressConnects() async throws {
    for failure in [StateOfTheServer.Plan.status(503), .lost(acting: false)] {
      var visit = try Visit()
      await visit.goToTheStepOfTheKey()
      visit.server.plan(failure, for: "GET /api/keys")
      await visit.goOnWithoutAConnection(with: Visit.oneTimeKey)
      #expect(visit.trouble == .away)
      #expect(visit.steps.typed == Visit.oneTimeKey)

      let connection = await visit.goOn()

      #expect(connection != nil)
    }
  }

  @Test func anAdditionWhoseAnswerWasLostIsSentOnceMoreAsItWas() async throws {
    for failure in [StateOfTheServer.Plan.status(503), .lost(acting: true)] {
      var visit = try Visit()
      await visit.goToTheStepOfTheKey()
      visit.server.plan(failure, for: "POST /api/devices")

      let connection = await visit.goOn(with: Visit.oneTimeKey)

      let additions = visit.server.asked(startingWith: "POST /api/devices")
      #expect(additions.count == 2)
      #expect(Set(additions.map(\.body)).count == 1)
      #expect(connection != nil)
      #expect(visit.server.read().devices.count == 1)
    }
  }

  @Test func anAdditionThatStaysWithoutAnAnswerLeavesNothingOnThePhone() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheKey()
    for _ in 0..<2 {
      visit.server.plan(.lost(acting: false), for: "POST /api/devices")
    }

    await visit.goOnWithoutAConnection(with: Visit.oneTimeKey)

    #expect(visit.trouble == .away)
    #expect(visit.server.asked(startingWith: "POST /api/devices").count == 2)
    #expect(visit.phone.read().holdsNothing)
  }

  @Test(arguments: [1, 2])
  func keysThatAreTakenAreReplacedOnce(timesTheyAreTaken: Int) async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheKey()
    for _ in 0..<timesTheyAreTaken {
      visit.server.plan(.status(409), for: "POST /api/devices")
    }

    let connection = await visit.goOn(with: Visit.oneTimeKey)

    let additions = visit.server.asked(startingWith: "POST /api/devices").map(\.fields)
    #expect(additions.count == 2)
    for name in ["encryptionPublicKey", "signaturePublicKey", "seal"] {
      #expect(Set(additions.map { $0[name] }).count == 2)
    }
    #expect((connection != nil) == (timesTheyAreTaken == 1))
    if timesTheyAreTaken == 2 {
      #expect(visit.trouble == .fault)
      #expect(visit.phone.read().holdsNothing)
    }
  }

  @Test(arguments: [StateOfThePhone.Act.keepTheAccountKey, .makeKeyPairs])
  func aKeychainThatRefusesSendsNoAddition(act: StateOfThePhone.Act) async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheKey()
    visit.phone.change { $0.refuses = [act] }

    await visit.goOnWithoutAConnection(with: Visit.oneTimeKey)

    #expect(visit.trouble == .fault)
    #expect(visit.server.asked(startingWith: "POST /api/devices").isEmpty)
    #expect(visit.phone.read().holdsNothing)
  }
}
