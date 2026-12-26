import Foundation

public struct ThisDevice {
  let name: String
  let way: any Way
  let keys: any KeysOfThisDevice

  public init(name: String, way: any Way, keys: any KeysOfThisDevice) {
    self.name = name
    self.way = way
    self.keys = keys
  }
}

struct Pass: Equatable {
  let email: String
  let ticket: String
}

public struct Finding {
  enum Outcome {
    case step(StepsOfAConnection.Step)
    case codeSentAgain
    case connected(Connection)
    case trouble(Trouble)
  }

  let pass: Pass?
  let outcome: Outcome
}

public struct Errand: Identifiable {
  enum Work {
    case findTheServer(ServerAddress)
    case askForACode(ServerSettings, email: String)
    case askForANewCode(ServerSettings, email: String)
    case giveTheCode(ServerSettings, email: String, code: String)
    case readTheKeys(ServerSettings, Pass)
    case openTheAccount(ServerSettings, Pass, TypedKey)
  }

  public let id = UUID()
  let work: Work
  let pass: Pass?

  public func finding(by device: ThisDevice) async -> Finding {
    var held = pass
    do throws(Trouble) {
      let outcome = try await outcome(by: device, holding: &held)
      return Finding(pass: held, outcome: outcome)
    } catch {
      return Finding(pass: held, outcome: .trouble(error))
    }
  }

  private func outcome(
    by device: ThisDevice, holding held: inout Pass?
  ) async throws(Trouble) -> Finding.Outcome {
    switch work {
    case .findTheServer(let address):
      return .step(.address(try await ServerOfTheSteps(address, device.way).settings()))
    case .askForACode(let settings, let email):
      held = nil
      try await ServerOfTheSteps(settings.address, device.way).sendACode(to: email)
      return .step(.code(settings, email: email))
    case .askForANewCode(let settings, let email):
      try await ServerOfTheSteps(settings.address, device.way).sendACode(to: email)
      return .codeSentAgain
    case .giveTheCode(let settings, let email, let code):
      let server = ServerOfTheSteps(settings.address, device.way)
      let pass = try await server.pass(for: email, code: code)
      held = pass
      return .step(try await server.keys(with: pass).step(at: settings))
    case .readTheKeys(let settings, let pass):
      let server = ServerOfTheSteps(settings.address, device.way)
      return .step(try await server.keys(with: pass).step(at: settings))
    case .openTheAccount(let settings, let pass, let key):
      let addition = Addition(device: device, settings: settings, pass: pass)
      return try await addition.outcome(of: key)
    }
  }
}

struct ServerOfTheSteps {
  private let server: Server

  init(_ address: ServerAddress, _ way: any Way) {
    server = Server(address: address, way: way)
  }

  func settings() async throws(Trouble) -> ServerSettings {
    do {
      let settings = try await server.answer(to: .settings)
      if settings.address == server.address {
        return settings
      }
    } catch {
      throw .noServer
    }
    throw .noServer
  }

  func sendACode(to email: String) async throws(Trouble) {
    do {
      try await server.send(.code(for: email))
    } catch {
      throw Trouble(error)
    }
  }

  func pass(for email: String, code: String) async throws(Trouble) -> Pass {
    do {
      let given = try await server.answer(to: .ticket(for: email, code: code))
      return Pass(email: email, ticket: given.ticket.text)
    } catch .refused {
      throw .wrongCode
    } catch {
      throw Trouble(error)
    }
  }

  func keys(with pass: Pass) async throws(Trouble) -> ListedKeys {
    do {
      return try await server.answer(to: .keys, withTicket: pass.ticket)
    } catch {
      throw Trouble(error)
    }
  }

  func added(
    by request: Request<AddedDevice>, with pass: Pass
  ) async throws(NotTaken) -> AddedDevice {
    do {
      return try await server.answer(to: request, withTicket: pass.ticket)
    } catch {
      guard [.away, .withoutAnAnswer].contains(error) else {
        throw error
      }
      return try await server.answer(to: request, withTicket: pass.ticket)
    }
  }
}

extension ListedKeys {
  func step(at settings: ServerSettings) -> StepsOfAConnection.Step {
    hasProof
      ? .connectionKey(settings, needsAOneTimeKey: !wrappings.contains(where: \.isRead))
      : .noAccount(settings)
  }
}
