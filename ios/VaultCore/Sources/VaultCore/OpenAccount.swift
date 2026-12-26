import Foundation

public struct OpenAccount: Identifiable {
  public enum Shown: Equatable {
    case fetching
    case nothingWaits
    case cards
  }

  public let id = UUID()
  public private(set) var cards: [Card] = []
  private let accountKey: AccountKey
  private var device: SigningDevice
  private var entries: HeldEntries?
  private var notAnswered: Set<Listing> = []
  private var wasAnswered = false

  public init(accountKey: AccountKey, device: SigningDevice) {
    self.accountKey = accountKey
    self.device = device
  }

  public var reachesTheServer: Bool {
    notAnswered.isEmpty
  }

  public var shown: Shown? {
    if !cards.isEmpty {
      return .cards
    }
    guard reachesTheServer else {
      return nil
    }
    return wasAnswered && entries != nil ? .nothingWaits : .fetching
  }

  public var nextLook: Look {
    Look(
      account: id, device: device, accountKey: accountKey, notAnswered: notAnswered,
      readsTheEntries: entries == nil)
  }

  public mutating func take(_ looked: Looked) {
    device.secondsAhead = looked.secondsAhead
    notAnswered.subtract(looked.answered)
    if let failure = looked.failure {
      notAnswered.insert(failure.listing)
    }
    if let read = looked.entries {
      entries = read
    }
    guard looked.answered.contains(.approvals) else {
      return
    }
    wasAnswered = true
    endCards(notIn: looked.approvals)
    if looked.answered.contains(.askingDevices), let entries {
      let account = AccountBehindACard(person: device.person, key: accountKey, entries: entries)
      for approval in looked.approvals {
        show(account.contents(of: approval, askedBy: looked.macs), of: approval.id)
      }
    }
  }

  public mutating func begin(_ press: Press, on card: Identifier) -> PressUnderWay? {
    guard let index = index(of: card), cards[index].takes(press),
      let work = work(of: press, on: cards[index])
    else {
      return nil
    }
    let id = UUID()
    cards[index].begin(id)
    return PressUnderWay(id: id, approval: card, device: device, work: work)
  }

  public mutating func take(_ outcome: OutcomeOfAPress) {
    device.secondsAhead = outcome.secondsAhead
    if let read = outcome.entries {
      entries?.take(newerOf: read)
    }
    if let index = index(of: outcome.approval) {
      cards[index].take(outcome)
    }
  }

  public mutating func pick(_ login: String, on card: Identifier) {
    if let index = index(of: card) {
      cards[index].pick(login)
    }
  }

  public mutating func takeNoPressForAMoment(on card: Identifier) {
    if let index = index(of: card) {
      cards[index].takeNoPressForAMoment()
    }
  }

  public mutating func endPause(_ pause: Int, on card: Identifier) {
    if let index = index(of: card) {
      cards[index].endPause(pause)
    }
  }

  private func index(of card: Identifier) -> Int? {
    cards.firstIndex { $0.id == card }
  }

  private mutating func endCards(notIn listed: [Approval]) {
    for index in cards.indices where !listed.contains(where: { $0.id == cards[index].id }) {
      cards[index].takeThatItWaitsNoMore()
    }
  }

  private mutating func show(_ contents: ContentsOfACard, of approval: Identifier) {
    if let index = index(of: approval) {
      cards[index].take(listed: contents)
    } else {
      cards.append(Card(id: approval, contents: contents))
    }
  }

  private func work(of press: Press, on card: Card) -> PressUnderWay.Work? {
    if let sent = card.answerThatMayHaveArrived {
      return .sentAnswer(sent)
    }
    if press == .refuse {
      return .sentAnswer(.init(press: .refuse, bytes: nil))
    }
    guard let entries, case .confirmed(let confirmed) = card.contents else {
      return nil
    }
    let account = AccountBehindACard(
      person: device.person, key: accountKey,
      entries: entries.thoseThatAnswer(confirmed.question))
    return .newAnswer(
      .init(press: press, card: confirmed, picked: card.picked, account: account))
  }
}
