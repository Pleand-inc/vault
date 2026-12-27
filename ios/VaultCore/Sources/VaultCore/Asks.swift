import CryptoKit
import Foundation

public enum SignatureFailure: Error {
  case notSigned(any Error)
}

public protocol SignatureKey {
  func signature(over bytes: Data) throws(SignatureFailure) -> Data
}

public struct SigningDevice {
  public let person: String
  public let id: String
  let key: any SignatureKey
  var secondsAhead = 0

  public init(person: String, id: String, key: any SignatureKey) {
    self.person = person
    self.id = id
    self.key = key
  }

  func headers(
    for letter: Letter, to address: ServerAddress, at second: Int
  ) throws(SignatureFailure) -> [String: String] {
    let lines = [
      address.text, letter.method.rawValue, letter.path, String(second),
      Base64Url(Data(SHA256.hash(data: letter.body ?? Data()))).text,
    ]
    return [
      "vault-person": person,
      "vault-device": id,
      "vault-time": String(second),
      "vault-signature": Base64Url(try key.signature(over: Data(ofLines: lines))).text,
    ]
  }
}

public struct Server {
  static let longestWait = Duration.seconds(10)

  public let address: ServerAddress
  let way: any Way
  let now: () -> Date

  public init(address: ServerAddress, way: any Way, now: @escaping () -> Date = { Date() }) {
    self.address = address
    self.way = way
    self.now = now
  }

  var second: Int {
    Int(now().timeIntervalSince1970.rounded(.down))
  }

  func answer<Body: Decodable>(
    to request: Request<Body>, withTicket ticket: String? = nil
  ) async throws(NotTaken) -> Body {
    try request.body(in: try await answered(to: try letter(of: request), withTicket: ticket))
  }

  func send(_ request: Request<Void>) async throws(NotTaken) {
    try request.checkTheStatus(
      of: try await answered(to: try letter(of: request), withTicket: nil))
  }

  private func answered(
    to letter: Letter, withTicket ticket: String?
  ) async throws(NotTaken) -> Answered {
    try await answered(
      to: letter, with: ticket.map { ["authorization": "Bearer \($0)"] } ?? [:],
      until: ContinuousClock.now.advanced(by: Server.longestWait))
  }

  func letter<Body>(of request: Request<Body>) throws(NotTaken) -> Letter {
    do {
      return try request.letter()
    } catch {
      throw .unfit
    }
  }

  func answered(
    to letter: Letter, with headers: [String: String], until deadline: ContinuousClock.Instant
  ) async throws(NotTaken) -> Answered {
    do {
      return try await way.answer(
        to: letter, by: .init(address: address, headers: headers, deadline: deadline))
    } catch {
      throw .withoutAnAnswer
    }
  }
}

struct Asks {
  private struct Refusal: Decodable {
    let time: Double
  }

  private static let secondsThatAClockMayBeOff = 60
  private static let notRecognized = 401

  let server: Server
  private(set) var device: SigningDevice
  private let deadline: ContinuousClock.Instant?

  init(server: Server, device: SigningDevice, deadline: ContinuousClock.Instant? = nil) {
    self.server = server
    self.device = device
    self.deadline = deadline
  }

  mutating func answer<Body: Decodable>(to request: Request<Body>) async throws(NotTaken) -> Body {
    try request.body(in: try await answered(to: try server.letter(of: request)))
  }

  mutating func send(_ request: Request<Void>) async throws(NotTaken) {
    try request.checkTheStatus(of: try await answered(to: try server.letter(of: request)))
  }

  private mutating func answered(to letter: Letter) async throws(NotTaken) -> Answered {
    let signedAt = server.second + device.secondsAhead
    let first = try await answered(to: letter, signedAt: signedAt)
    guard first.status == Asks.notRecognized else {
      return first
    }
    guard let time = timeOfTheServer(in: first),
      abs(time - signedAt) > Asks.secondsThatAClockMayBeOff
    else {
      throw .notRecognized
    }
    device.secondsAhead = time - server.second
    let second = try await answered(to: letter, signedAt: time)
    guard second.status != Asks.notRecognized else {
      throw .notRecognized
    }
    return second
  }

  private func answered(to letter: Letter, signedAt second: Int) async throws(NotTaken) -> Answered
  {
    let headers: [String: String]
    do {
      headers = try device.headers(for: letter, to: server.address, at: second)
    } catch {
      throw .unfit
    }
    return try await server.answered(
      to: letter, with: headers,
      until: deadline ?? ContinuousClock.now.advanced(by: Server.longestWait))
  }

  private func timeOfTheServer(in answered: Answered) -> Int? {
    do {
      let refusal = try JSONDecoder().decode(Refusal.self, from: answered.body)
      return Int(exactly: refusal.time.rounded(.down))
    } catch {
      return nil
    }
  }
}
