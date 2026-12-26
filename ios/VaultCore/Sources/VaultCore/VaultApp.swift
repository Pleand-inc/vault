import Foundation

public struct VaultApp {
  public enum Stage {
    case starting
    case connecting(StepsOfAConnection)
    case locked
    case open(OpenAccount)
    case ended(StepsOfAConnection.Note?)
  }

  public private(set) var stage = Stage.starting
  public private(set) var needsAPasscode = false
  public private(set) var address: ServerAddress?
  public private(set) var opening: Opening?
  public private(set) var pressesUnderWay: [PressUnderWay] = []
  public private(set) var touches = 0
  private var isAway = true
  private let phone: any Phone

  public init(on phone: any Phone) {
    self.phone = phone
  }

  public var errand: Errand? {
    if case .connecting(let steps) = stage {
      return steps.errand
    }
    return nil
  }

  public var account: OpenAccount? {
    if case .open(let account) = stage {
      return account
    }
    return nil
  }

  public mutating func comeToTheFront() {
    guard isAway else {
      return
    }
    isAway = false
    needsAPasscode = !phone.hasAPasscode
    if needsAPasscode {
      return
    }
    switch stage {
    case .starting, .locked: start()
    case .connecting, .open, .ended: return
    }
  }

  public mutating func leaveTheScreen() {
    isAway = true
    opening = nil
    lock()
  }

  public mutating func touch() {
    touches += 1
  }

  public mutating func lockWithoutATouch(since touch: Int) {
    if touch == touches {
      lock()
    }
  }

  public mutating func open() {
    if case .locked = stage, opening == nil {
      opening = Opening()
    }
  }

  public mutating func take(_ outcome: OutcomeOfAnOpening) {
    guard outcome.opening == opening?.id else {
      return
    }
    opening = nil
    switch outcome.kind {
    case .opened(let account, let address):
      touch()
      self.address = address
      stage = .open(account)
    case .notOpened:
      return
    case .keyIsGone:
      startOver(with: .connectAgain)
    }
  }

  public mutating func connectAgain() {
    if case .ended = stage {
      startOver(with: nil)
    }
  }

  public mutating func changeTheSteps(_ change: (inout StepsOfAConnection) -> Void) {
    if case .connecting(var steps) = stage {
      change(&steps)
      stage = .connecting(steps)
    }
  }

  public mutating func take(_ finding: Finding) {
    var made: Connection?
    changeTheSteps { made = $0.take(finding) }
    guard let made else {
      return
    }
    do {
      try phone.keep(made)
    } catch {
      startOver(with: .trouble(.fault))
      return
    }
    stage = .locked
    if !isAway {
      open()
    }
  }

  public mutating func changeTheAccount(_ change: (inout OpenAccount) -> Void) {
    if case .open(var account) = stage {
      change(&account)
      stage = .open(account)
    }
  }

  public mutating func take(_ looked: Looked) {
    guard looked.account == account?.id else {
      return
    }
    if looked.isRecognized {
      changeTheAccount { $0.take(looked) }
    } else {
      end()
    }
  }

  public mutating func pick(_ login: String, on card: Identifier) {
    touch()
    changeTheAccount { $0.pick(login, on: card) }
  }

  public mutating func begin(_ press: Press, on card: Identifier) {
    touch()
    var begun: PressUnderWay?
    changeTheAccount { begun = $0.begin(press, on: card) }
    if let begun {
      pressesUnderWay.append(begun)
    }
  }

  public mutating func take(_ outcome: OutcomeOfAPress) {
    pressesUnderWay.removeAll { $0.id == outcome.press }
    if outcome.isRecognized {
      changeTheAccount { $0.take(outcome) }
      return
    }
    switch stage {
    case .open, .locked: end()
    case .starting, .connecting, .ended: return
    }
  }

  private mutating func start() {
    do {
      if try phone.connection() == nil {
        startOver(with: nil)
        return
      }
    } catch {
      stage = .locked
      return
    }
    stage = .locked
    open()
  }

  private mutating func lock() {
    if case .open = stage {
      stage = .locked
    }
  }

  private mutating func end() {
    opening = nil
    pressesUnderWay = []
    stage = .ended(noteOfForgetting())
  }

  private mutating func startOver(with note: StepsOfAConnection.Note?) {
    stage = .connecting(StepsOfAConnection(note: noteOfForgetting() ?? note))
  }

  private mutating func noteOfForgetting() -> StepsOfAConnection.Note? {
    address = nil
    do {
      try phone.removeTheConnection()
      try phone.removeAll()
      return nil
    } catch {
      return .trouble(.fault)
    }
  }
}
