import CryptoKit
import Foundation

@testable import VaultCore

struct WayOfTheTests: Way {
  let answered: (Letter, Delivery) throws(WayFailure) -> Answered

  func answer(to letter: Letter, by delivery: Delivery) async throws(WayFailure) -> Answered {
    try answered(letter, delivery)
  }
}

struct StandInServer {
  static let address = "https://vault.company.example"

  let read: () -> StateOfTheServer
  let change: ((inout StateOfTheServer) -> Void) -> Void
  let way: any Way

  init(_ state: StateOfTheServer = StateOfTheServer()) {
    var held = state
    read = { held }
    change = { $0(&held) }
    way = WayOfTheTests { letter, delivery throws(WayFailure) in
      try held.answer(to: letter, by: delivery)
    }
  }

  var asked: [String] {
    read().asked.map(\.line)
  }

  func asked(startingWith start: String) -> [Letter] {
    read().asked.map(\.letter).filter { $0.line.hasPrefix(start) }
  }

  func plan(_ plan: StateOfTheServer.Plan, for start: String) {
    change { $0.plans.append((start, plan)) }
  }
}

struct StateOfTheServer {
  struct Asked {
    let letter: Letter
    let headers: [String: String]
    let address: String
    let deadline: ContinuousClock.Instant

    var line: String {
      letter.line
    }
  }

  struct Device {
    let id: String
    let sealed: SealedDevice
    var isEnded = false
  }

  struct Stored {
    let version: VersionOfAnEntry
    let ciphertext: Data
  }

  struct Waiting {
    let id: Identifier
    let mac: Identifier
    let question: Data
    var answers: [Data?] = []

    var waits: Bool {
      answers.isEmpty
    }
  }

  struct StoredWrapping {
    let kind: String
    let salt: Data
    let wrappedKey: Data
  }

  enum Plan {
    case lost(acting: Bool)
    case status(Int)
    case body(String)
  }

  static let code = "123456"
  static let secondsOfASignature = 300

  let person = UUID().uuidString.lowercased()
  var settings = [
    "address": StandInServer.address, "name": "보기 회사", "mailDomain": "company.example",
    "passkeyDomain": "company.example",
  ]
  var proof: Data?
  var wrappings: [StoredWrapping] = []
  var devices: [Device] = []
  var entries: [Stored] = []
  var macs: [(id: Identifier, sealed: SealedDevice)] = []
  var approvals: [Waiting] = []
  var tickets: [String] = []
  var plans: [(start: String, plan: Plan)] = []
  var asked: [Asked] = []
  var secondsAhead = 0

  var second: Int {
    Int(Date().timeIntervalSince1970) + secondsAhead
  }

  mutating func answer(
    to letter: Letter, by delivery: Delivery
  ) throws(WayFailure) -> Answered {
    asked.append(
      Asked(
        letter: letter, headers: delivery.headers, address: delivery.address.text,
        deadline: delivery.deadline))
    guard let index = plans.firstIndex(where: { letter.line.hasPrefix($0.start) }) else {
      return routed(letter, delivery)
    }
    switch plans.remove(at: index).plan {
    case .lost(let acting):
      if acting {
        throw .noAnswer(LostAnswer(answered: routed(letter, delivery)))
      }
      throw .tooLate
    case .status(let status):
      return Answered(status: status, body: Data())
    case .body(let text):
      return Answered(status: 200, body: Data(text.utf8))
    }
  }

  private mutating func routed(_ letter: Letter, _ delivery: Delivery) -> Answered {
    let path = letter.path.split(separator: "?").first.map(String.init) ?? ""
    switch "\(letter.method.rawValue) \(path)" {
    case "GET /api/settings":
      return .init(200, settings)
    case "POST /api/codes":
      return .init(202, [String: String]())
    case "POST /api/tickets":
      return ticket(for: letter)
    case "GET /api/keys", "POST /api/devices":
      return withATicket(letter, delivery)
    default:
      return signed(letter, delivery)
    }
  }

  private mutating func ticket(for letter: Letter) -> Answered {
    guard letter.fields["code"] == StateOfTheServer.code else {
      return .init(401, ["reason": "not-recognized"])
    }
    let ticket = UUID().uuidString
    tickets.append(ticket)
    return .init(201, ["ticket": ticket])
  }

  private mutating func withATicket(_ letter: Letter, _ delivery: Delivery) -> Answered {
    guard tickets.contains(where: { delivery.headers["authorization"] == "Bearer \($0)" }) else {
      return .init(401, ["reason": "not-recognized"])
    }
    return letter.method == .get ? keys : added(letter)
  }

  private var keys: Answered {
    let listed = wrappings.map { wrapping in
      [
        "id": UUID().uuidString.lowercased(), "kind": wrapping.kind,
        "salt": Base64Url(wrapping.salt).text, "wrappedKey": Base64Url(wrapping.wrappedKey).text,
      ]
    }
    return .init(200, ListedKeysOfTheTests(keys: listed, hasProof: proof != nil))
  }

  private mutating func added(_ letter: Letter) -> Answered {
    let fields = letter.fields.compactMapValues(Base64Url.init(text:))
    guard let given = fields["proof"], let encryption = fields["encryptionPublicKey"],
      let signature = fields["signaturePublicKey"], let description = fields["description"],
      let seal = fields["seal"]
    else {
      return .init(400, ["reason": "does-not-fit"])
    }
    guard given.bytes == proof else {
      return .init(403, ["reason": "another-proof"])
    }
    let sealed = SealedDevice(
      publicKeys: PublicKeys(encryption: encryption.bytes, signature: signature.bytes),
      description: description.bytes, seal: seal.bytes)
    if let held = devices.first(where: { $0.sealed == sealed }) {
      return .init(200, ["person": person, "device": held.id])
    }
    let device = Device(id: UUID().uuidString.lowercased(), sealed: sealed)
    devices.append(device)
    return .init(201, ["person": person, "device": device.id])
  }

  private mutating func signed(_ letter: Letter, _ delivery: Delivery) -> Answered {
    guard isSigned(letter, delivery) else {
      return .init(401, ["time": second])
    }
    switch (letter.method, letter.path.split(separator: "?").first) {
    case (.get, "/api/approvals"):
      return .init(200, ["approvals": approvals.filter(\.waits).map(\.fields)])
    case (.get, "/api/asking-devices"):
      return .init(200, ["devices": macs.map { $0.sealed.fields(of: $0.id) }])
    case (.get, "/api/entries"):
      return listed(letter)
    case (.put, _):
      return answered(letter)
    default:
      return ended(letter)
    }
  }

  private func listed(_ letter: Letter) -> Answered {
    let asked = Set(
      (URLComponents(string: letter.path)?.queryItems ?? []).compactMap(\.value))
    guard !asked.isEmpty else {
      return .init(200, ["entries": entries.map { EntryOfAList(stored: $0, isWhole: false) }])
    }
    let found = entries.filter { asked.contains($0.version.id) }
    return .init(200, ["entries": found.map { EntryOfAList(stored: $0, isWhole: true) }])
  }

  private mutating func answered(_ letter: Letter) -> Answered {
    guard let index = approvals.firstIndex(where: { letter.path.hasSuffix($0.id.text) }) else {
      return .init(404, ["reason": "not-found"])
    }
    guard approvals[index].waits else {
      return .init(409, ["reason": "another-state"])
    }
    approvals[index].answers.append(
      letter.fields["answer"].flatMap(Base64Url.init(text:))?.bytes)
    return .init(200, [String: String]())
  }

  private mutating func ended(_ letter: Letter) -> Answered {
    guard let index = devices.firstIndex(where: { letter.path == "/api/devices/\($0.id):end" })
    else {
      return .init(404, ["reason": "not-found"])
    }
    devices[index].isEnded = true
    return .init(200, [String: String]())
  }

  private func isSigned(_ letter: Letter, _ delivery: Delivery) -> Bool {
    let headers = delivery.headers
    let device = devices.first { $0.id == headers["vault-device"] && !$0.isEnded }
    guard headers["vault-person"] == person, let device,
      let time = headers["vault-time"], let signedAt = Int(time),
      abs(signedAt - second) <= StateOfTheServer.secondsOfASignature,
      let signature = headers["vault-signature"].flatMap(Base64Url.init(text:))
    else {
      return false
    }
    let digest = Base64Url((letter.body ?? Data()).digest).text
    let lines = [delivery.address.text, letter.method.rawValue, letter.path, time, digest]
    return device.sealed.publicKeys.signs(lines.joined(separator: "\n"), as: signature.bytes)
  }
}

struct LostAnswer: Error {
  let answered: Answered
}

private struct ListedKeysOfTheTests: Encodable {
  let keys: [[String: String]]
  let hasProof: Bool
}

private struct EntryOfAList: Encodable {
  let id: String
  let version: Int
  let deleted: Bool
  let ciphertext: String?

  init(stored: StateOfTheServer.Stored, isWhole: Bool) {
    id = stored.version.id
    version = stored.version.version
    deleted = stored.version.deleted
    ciphertext = isWhole ? Base64Url(stored.ciphertext).text : nil
  }
}

extension Letter {
  var line: String {
    "\(method.rawValue) \(path)"
  }

  var fields: [String: String] {
    guard let body else {
      return [:]
    }
    do {
      return try JSONDecoder().decode([String: String?].self, from: body).compactMapValues { $0 }
    } catch {
      return [:]
    }
  }
}

extension Answered {
  init(_ status: Int, _ contents: some Encodable) {
    do {
      self.init(status: status, body: try JSONEncoder().encode(contents))
    } catch {
      self.init(status: 500, body: Data())
    }
  }
}

extension PublicKeys {
  func signs(_ text: String, as signature: Data) -> Bool {
    do {
      let key = try P256.Signing.PublicKey(x963Representation: self.signature)
      return key.isValidSignature(
        try P256.Signing.ECDSASignature(rawRepresentation: signature), for: Data(text.utf8))
    } catch {
      return false
    }
  }
}

extension SealedDevice {
  func fields(of id: Identifier) -> [String: String] {
    [
      "id": id.text,
      "encryptionPublicKey": Base64Url(publicKeys.encryption).text,
      "signaturePublicKey": Base64Url(publicKeys.signature).text,
      "description": Base64Url(description).text,
      "seal": Base64Url(seal).text,
    ]
  }
}

extension StateOfTheServer.Waiting {
  var fields: [String: String] {
    ["id": id.text, "askingDevice": mac.text, "question": Base64Url(question).text]
  }
}
