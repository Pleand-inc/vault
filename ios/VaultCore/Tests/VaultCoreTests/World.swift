import CryptoKit
import Foundation
import Testing

@testable import VaultCore

struct World {
  let server: StandInServer
  let account: AccountOfTheTests
  let mac: MacOfTheTests
  let device: SigningDevice
  let keyOfTheDevice: KeyOfTheTests
  var open: OpenAccount
  var secondsAheadOfThePhone = 0

  init() throws {
    let account = try AccountOfTheTests()
    let mac = try MacOfTheTests(in: account)
    let key = KeyOfTheTests()
    var state = StateOfTheServer()
    let publicKeys = PublicKeys(
      encryption: P256.KeyAgreement.PrivateKey().publicKey.x963Representation,
      signature: key.key.publicKey.x963Representation)
    let sealed = SealedDevice(publicKeys: publicKeys, description: Data(), seal: Data())
    let phone = StateOfTheServer.Device(id: UUID().uuidString.lowercased(), sealed: sealed)
    var records = EntryOfTheTests.key("records", holding: "value of records")
    records.environment = "production"
    records.level = "asked"
    state.proof = account.key.proof
    state.devices = [phone]
    state.macs = [(mac.id, mac.sealed)]
    state.entries = [
      try account.stored(.key("first", holding: "value of first"), as: "first"),
      try account.stored(.key("second", holding: "value of second"), as: "second"),
      try account.stored(records, as: "records"),
      try account.stored(.login("본점", at: "https://shop.example", as: "main"), as: "shop"),
      try account.stored(.login("메일", at: "https://mail.example", as: "one"), as: "mail"),
      try account.stored(.login("업무 메일", at: "https://mail.example", as: "two"), as: "work"),
    ]
    self.account = account
    self.mac = mac
    server = StandInServer(state)
    device = SigningDevice(person: state.person, id: phone.id, key: key)
    keyOfTheDevice = key
    open = OpenAccount(accountKey: account.key, device: device)
  }

  func connection() throws -> Connection {
    let decoder = JSONDecoder()
    let settings = try JSONEncoder().encode(server.read().settings)
    let added = try JSONEncoder().encode(["person": device.person, "device": device.id])
    return Connection(
      settings: try decoder.decode(ServerSettings.self, from: settings), email: Visit.email,
      added: try decoder.decode(AddedDevice.self, from: added))
  }

  func asServer() throws -> Server {
    let address = try #require(ServerAddress(typed: StandInServer.address))
    let ahead = TimeInterval(secondsAheadOfThePhone)
    return Server(address: address, way: server.way, now: { Date().addingTimeInterval(ahead) })
  }

  func asks(_ question: some Encodable, from other: MacOfTheTests? = nil) throws -> Identifier {
    let mac = other ?? mac
    let sealed = try mac.sealed(question, for: device.person)
    let id = try Identifier.new()
    server.change { $0.approvals.append(.init(id: id, mac: mac.id, question: sealed)) }
    return id
  }

  func asksForKeysWithATypeOrAChoice() throws -> Identifier {
    let keys = [
      EntryOfTheTests.key("panel", holding: "of panel").with(type: "service-management"),
      .key("pages", holding: "of pages").with(confirmation: .word("important")),
      .key("letters", holding: "of letters").with(confirmation: .word("usual"), level: "asked"),
      .key("old", holding: "of old").with(type: "other", confirmation: .number(7)),
      .key("signing", holding: "of signing").with(type: "server-secrets").inProduction(),
    ]
    for (index, key) in keys.enumerated() {
      try put(key, as: "typed-\(index)", version: 1)
    }
    return try asks(
      RunOfTheTests(for: "panel", "pages", "letters", "old", inProduction: ["signing"]))
  }

  func put(_ entry: EntryOfTheTests, as id: String, version: Int = 2) throws {
    let stored = try account.stored(entry, as: id, version: version)
    server.change { state in
      state.entries.removeAll { $0.version.id == id }
      state.entries.append(stored)
    }
  }

  func delete(_ id: String) throws {
    let version = VersionOfAnEntry(id: id, version: 2, deleted: true)
    let ciphertext = try account.sealed(Data("{}".utf8), as: version)
    server.change { state in
      state.entries.removeAll { $0.version.id == id }
      state.entries.append(.init(version: version, ciphertext: ciphertext))
    }
  }

  func forgetWhatWasAsked() {
    server.change { $0.asked = [] }
  }

  mutating func look() async throws {
    open.take(await open.nextLook.looked(at: try asServer()))
  }

  mutating func waitAMoment() {
    for card in open.cards {
      open.endPause(card.pause, on: card.id)
    }
  }

  mutating func lookAndWaitAMoment() async throws {
    try await look()
    waitAMoment()
  }

  mutating func press(_ press: Press, on card: Identifier) async throws {
    let begun = open.begin(press, on: card)
    open.take(await (try #require(begun)).outcome(from: try asServer()))
  }

  func card(_ id: Identifier) throws -> Card {
    try #require(open.cards.first { $0.id == id })
  }

  func asked(on card: Identifier) throws -> AskedOnACard {
    try confirmed(card).asked
  }

  func textsOfTheKeys(on card: Identifier) throws -> [[String]] {
    guard case .keys(_, let keys) = try asked(on: card) else {
      Issue.record("the card asks for no key")
      return []
    }
    return keys.map { key in
      [key.label, key.whatItGives] + (key.isAskedEachTime ? [WordsOfACard.askedEachTime] : [])
    }
  }

  func confirmed(_ card: Identifier) throws -> ConfirmedCard {
    guard case .confirmed(let confirmed) = try self.card(card).contents else {
      Issue.record("the card is not confirmed")
      throw CancellationError()
    }
    return confirmed
  }

  func answers(to approval: Identifier) throws -> [OpenedAnswer?] {
    let waiting = try #require(server.read().approvals.first { $0.id == approval })
    return try waiting.answers.map { answer in
      try answer.map { try mac.opened($0, to: waiting.question, of: approval) }
    }
  }

  func givenAnswer(to approval: Identifier) throws -> OpenedAnswer {
    let answers = try answers(to: approval)
    #expect(answers.count == 1)
    let answer = try #require(answers.first)
    return try #require(answer)
  }

  func fieldsOfTheKeysGiven(to approval: Identifier) throws -> [Set<String>] {
    let waiting = try #require(server.read().approvals.first { $0.id == approval })
    let answer = try #require(waiting.answers.compactMap { $0 }.first)
    let plaintext = try mac.plaintext(of: answer, to: waiting.question, of: approval)
    let given = try JSONDecoder().decode([String: [[String: String?]]].self, from: plaintext)
    return try #require(given["keys"]).map { Set($0.keys) }
  }
}
