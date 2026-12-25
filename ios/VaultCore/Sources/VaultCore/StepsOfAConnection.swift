import Foundation

public enum Trouble: Error, Equatable {
  case noAddress
  case noServer
  case addressOfAnotherDomain(than: String)
  case noCode
  case wrongCode
  case ticketRanOut
  case wrongConnectionKey
  case wrongOneTimeKey
  case keyOfAnotherAccount
  case askedTooOften
  case away
  case fault

  init(_ reason: NotTaken) {
    switch reason {
    case .refused(status: 401): self = .ticketRanOut
    case .refused(status: 403): self = .keyOfAnotherAccount
    case .tooOften: self = .askedTooOften
    case .away, .withoutAnAnswer: self = .away
    case .refused, .unfit, .notRecognized: self = .fault
    }
  }
}

public struct StepsOfAConnection {
  public enum Step: Equatable {
    case server
    case address(ServerSettings)
    case code(ServerSettings, email: String)
    case connectionKey(ServerSettings, needsAOneTimeKey: Bool)
    case noAccount(ServerSettings)

    var settings: ServerSettings? {
      switch self {
      case .server: nil
      case .address(let settings), .code(let settings, _), .connectionKey(let settings, _),
        .noAccount(let settings):
        settings
      }
    }
  }

  public enum Note: Equatable {
    case connectAgain
    case codeSentAgain
    case trouble(Trouble)
  }

  public var typed = ""
  public private(set) var step = Step.server
  public private(set) var note: Note?
  public private(set) var errand: Errand?
  private var pass: Pass?

  public init(note: Note? = nil) {
    self.note = note
  }

  public mutating func goOn() {
    guard errand == nil else {
      return
    }
    do throws(Trouble) {
      begin(try workOfTheStep())
    } catch {
      note = .trouble(error)
    }
  }

  public mutating func askForANewCode() {
    if errand == nil, case .code(let settings, let email) = step {
      begin(.askForANewCode(settings, email: email))
    }
  }

  public mutating func goBack() {
    guard errand == nil else {
      return
    }
    switch step {
    case .address: show(.server)
    case .code(let settings, _): show(.address(settings))
    case .server, .connectionKey, .noAccount: return
    }
  }

  public mutating func take(_ finding: Finding) -> Connection? {
    errand = nil
    pass = finding.pass
    switch finding.outcome {
    case .step(let next):
      show(next)
    case .codeSentAgain:
      typed = ""
      note = .codeSentAgain
    case .connected(let connection):
      return connection
    case .trouble(let trouble):
      take(trouble)
    }
    return nil
  }

  private mutating func take(_ trouble: Trouble) {
    if trouble == .ticketRanOut, let settings = step.settings {
      pass = nil
      show(.address(settings))
    }
    note = .trouble(trouble)
  }

  private func workOfTheStep() throws(Trouble) -> Errand.Work {
    switch step {
    case .server:
      guard let address = ServerAddress(typed: typed) else {
        throw .noAddress
      }
      return .findTheServer(address)
    case .address(let settings):
      guard let email = settings.address(ofItsMailIn: typed) else {
        throw .addressOfAnotherDomain(than: settings.mailDomain)
      }
      return .askForACode(settings, email: email)
    case .code(let settings, let email):
      return try workOfACode(at: settings, for: email)
    case .connectionKey(let settings, _):
      guard let key = TypedKey(typed) else {
        throw .wrongConnectionKey
      }
      return .openTheAccount(settings, try passOfTheStep(), key)
    case .noAccount(let settings):
      return .readTheKeys(settings, try passOfTheStep())
    }
  }

  private func workOfACode(
    at settings: ServerSettings, for email: String
  ) throws(Trouble) -> Errand.Work {
    let code = typed.trimmingCharacters(in: .whitespacesAndNewlines)
    if code.isEmpty {
      throw .noCode
    }
    if let pass, pass.email == email {
      return .readTheKeys(settings, pass)
    }
    return .giveTheCode(settings, email: email, code: code)
  }

  private func passOfTheStep() throws(Trouble) -> Pass {
    guard let pass else {
      throw .ticketRanOut
    }
    return pass
  }

  private mutating func begin(_ work: Errand.Work) {
    note = nil
    errand = Errand(work: work, pass: pass)
  }

  private mutating func show(_ next: Step) {
    step = next
    typed = ""
    note = nil
  }
}

extension ServerSettings {
  func address(ofItsMailIn typed: String) -> String? {
    let email = typed.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    let ending = "@\(mailDomain)"
    return email.hasSuffix(ending) && email != ending ? email : nil
  }
}
