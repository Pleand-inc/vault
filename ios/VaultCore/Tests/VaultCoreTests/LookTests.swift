import Foundation
import Testing

@testable import VaultCore

struct LookTests {
  @Test func anOpeningFetchesUntilTheServerAnsweredThatNothingWaits() async throws {
    var world = try World()
    #expect(world.open.shown == .fetching)

    try await world.look()

    #expect(world.open.shown == .nothingWaits)
    #expect(world.open.reachesTheServer)
  }

  @Test func ninetyEntriesAreReadFortyAtATimeWithoutTheDeletedOnes() async throws {
    var world = try World()
    let stored = try (0..<90).map { index in
      try world.account.stored(.key("key \(index)", holding: "\(index)"), as: "entry-\(index)")
    }
    world.server.change { $0.entries = stored }
    for index in 0..<5 {
      try world.delete("deleted-\(index)")
    }

    try await world.look()

    let letters = world.server.asked(startingWith: "GET /api/entries")
    let counts = letters.map { $0.path.components(separatedBy: "id=").count - 1 }
    #expect(counts == [0, 40, 40, 10])
    #expect(letters.allSatisfy { !$0.path.contains("deleted") })
  }

  @Test func aLookAfterTheOpeningAsksForTheApprovalsAlone() async throws {
    var world = try World()
    try await world.look()
    world.forgetWhatWasAsked()

    try await world.look()

    #expect(world.server.asked == ["GET /api/approvals"])
  }

  @Test(arguments: [
    "GET /api/approvals", "GET /api/asking-devices", "GET /api/entries", "GET /api/entries?",
  ])
  func aRequestThatFailedIsToldAndSentAgainAtTheNextLook(line: String) async throws {
    let failures: [StateOfTheServer.Plan] = [
      .lost(acting: false), .status(503), .status(404), .body("{}"),
    ]
    for failure in failures {
      var world = try World()
      let approval = try world.asks(RunOfTheTests(for: "first"))
      world.server.plan(failure, for: line)

      try await world.look()
      #expect(!world.open.reachesTheServer)
      #expect(world.open.shown == nil)

      try await world.look()
      #expect(world.open.reachesTheServer)
      #expect(world.open.cards.map(\.id) == [approval])
    }
  }

  @Test func aRequestThatFailedIsSentAgainAlsoWhenNothingWaitsAnyMore() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.look()
    world.server.plan(.status(503), for: "GET /api/asking-devices")
    try await world.look()
    #expect(!world.open.reachesTheServer)
    world.server.change { $0.approvals = [] }

    try await world.look()

    #expect(world.open.reachesTheServer)
    #expect(try world.card(approval).said == .over)
  }

  @Test func theCardStaysAsItWasWhileTheServerIsNotReached() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    world.server.plan(.lost(acting: false), for: "GET /api/approvals")

    try await world.look()

    #expect(!world.open.reachesTheServer)
    #expect(world.open.shown == .cards)
    #expect(try world.card(approval).takes(.approve))
  }

  @Test func aClockThatIsOffSignsOnceMoreWithTheTimeOfTheServer() async throws {
    for secondsAhead in [-600, 600] {
      var world = try World()
      world.secondsAheadOfThePhone = secondsAhead

      try await world.look()
      #expect(world.open.reachesTheServer)
      let times = world.server.read().asked.compactMap { $0.headers["vault-time"] }
      #expect(world.server.asked.prefix(2) == ["GET /api/approvals", "GET /api/approvals"])
      #expect(Set(times.dropFirst()).count <= 2)

      world.forgetWhatWasAsked()
      try await world.look()
      #expect(world.server.asked == ["GET /api/approvals"])
    }
  }

  @Test func aDeviceThatWasEndedIsNoLongerRecognized() async throws {
    let world = try World()
    world.server.change { $0.devices[0].isEnded = true }

    let looked = await world.open.nextLook.looked(at: try world.asServer())

    #expect(!looked.isRecognized)
    #expect(world.server.asked == ["GET /api/approvals"])
  }

  @Test(arguments: [StateOfTheServer.Plan.status(503), .lost(acting: false), .status(401)])
  func aServerThatIsAwayEndsNoConnection(plan: StateOfTheServer.Plan) async throws {
    let world = try World()
    world.server.plan(plan, for: "GET /api/approvals")

    let looked = await world.open.nextLook.looked(at: try world.asServer())

    if case .status(401) = plan {
      #expect(!looked.isRecognized)
    } else {
      #expect(looked.isRecognized)
    }
  }

  @Test func eachRequestIsSignedOverItsPathItsQueryAndItsBody() async throws {
    var world = try World()
    let approval = try world.asks(RunOfTheTests(for: "first"))
    try await world.lookAndWaitAMoment()
    try await world.press(.approve, on: approval)

    let state = world.server.read()
    let key = try #require(state.devices.first).sealed.publicKeys
    for asked in state.asked {
      let headers = asked.headers
      let signature = try #require(headers["vault-signature"].flatMap(Base64Url.init(text:)))
      let digest = Base64Url((asked.letter.body ?? Data()).digest).text
      let lines = [
        StandInServer.address, asked.letter.method.rawValue, asked.letter.path,
        try #require(headers["vault-time"]), digest,
      ]
      #expect(key.signs(lines.joined(separator: "\n"), as: signature.bytes))
      for index in lines.indices {
        var changed = lines
        changed[index] += "x"
        #expect(!key.signs(changed.joined(separator: "\n"), as: signature.bytes))
      }
    }
    #expect(state.asked.contains { $0.line.hasPrefix("GET /api/entries?id=") })
    #expect(state.asked.contains { $0.line == "PUT /api/approvals/\(approval.text)" })
  }
}
