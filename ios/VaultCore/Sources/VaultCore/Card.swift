import Foundation

public enum Press: Hashable {
  case approve
  case tellWhy
  case refuse
}

struct SentAnswer: Equatable {
  let press: Press
  let bytes: Data?
}

public struct Card: Identifiable {
  public enum Said: Equatable {
    case taken(Press)
    case over
    case overAfterAnAnswer
    case entriesChanged
    case failed
  }

  public let id: Identifier
  public private(set) var contents: ContentsOfACard
  public private(set) var picked: String?
  public private(set) var said: Said?
  public private(set) var isOver = false
  public private(set) var pause = 1
  private(set) var answerThatMayHaveArrived: SentAnswer?
  private var pressUnderWay: UUID?
  private var isPaused = true

  init(id: Identifier, contents: ContentsOfACard) {
    self.id = id
    self.contents = contents
  }

  public var presses: [Press] {
    guard !isOver, case .confirmed(let card) = contents else {
      return []
    }
    if let sent = answerThatMayHaveArrived {
      return [sent.press]
    }
    return [card.asked.canBeGiven ? .approve : .tellWhy, .refuse]
  }

  public var isSending: Bool {
    pressUnderWay != nil
  }

  public var waitsForAPick: Bool {
    contents.logins.count > 1 && picked == nil
  }

  public var takesPicks: Bool {
    isPressable && !presses.isEmpty && answerThatMayHaveArrived == nil
      && contents.logins.count > 1
  }

  public func takes(_ press: Press) -> Bool {
    isPressable && presses.contains(press) && !(press == .approve && waitsForAPick)
  }

  mutating func pick(_ login: String) {
    if takesPicks, contents.logins.contains(where: { $0.id == login }) {
      picked = login
    }
  }

  mutating func takeNoPressForAMoment() {
    pause += 1
    isPaused = true
  }

  mutating func endPause(_ ended: Int) {
    if ended == pause {
      isPaused = false
    }
  }

  mutating func begin(_ press: UUID) {
    pressUnderWay = press
    said = nil
  }

  mutating func take(listed: ContentsOfACard) {
    if !isOver, !isSending, answerThatMayHaveArrived == nil, asksTheSame(as: listed) {
      show(listed)
    }
  }

  mutating func takeThatItWaitsNoMore() {
    if !isOver, !isSending {
      end()
    }
  }

  mutating func take(_ outcome: OutcomeOfAPress) {
    guard outcome.press == pressUnderWay else {
      return
    }
    pressUnderWay = nil
    switch outcome.kind {
    case .taken(let press):
      changeWhatIsOffered { $0.isOver = true }
      said = .taken(press)
    case .over:
      end()
    case .withoutAnAnswer(let sent):
      changeWhatIsOffered { $0.answerThatMayHaveArrived = sent }
      said = .failed
    case .changed(let now):
      show(now)
      said = .entriesChanged
    case .notTaken, .notRecognized:
      said = .failed
    }
  }

  private var isPressable: Bool {
    !isPaused && !isSending
  }

  private func asksTheSame(as listed: ContentsOfACard) -> Bool {
    guard case .confirmed(let mine) = contents, case .confirmed(let other) = listed else {
      return true
    }
    return mine.sealedQuestion == other.sealedQuestion
  }

  private mutating func end() {
    changeWhatIsOffered { $0.isOver = true }
    said = answerThatMayHaveArrived == nil ? .over : .overAfterAnAnswer
  }

  private mutating func show(_ listed: ContentsOfACard) {
    changeWhatIsOffered { $0.contents = listed }
    if !contents.logins.contains(where: { $0.id == picked }) {
      picked = nil
    }
  }

  private mutating func changeWhatIsOffered(_ change: (inout Card) -> Void) {
    let before = (presses, contents.logins)
    change(&self)
    if before != (presses, contents.logins) {
      takeNoPressForAMoment()
    }
  }
}
