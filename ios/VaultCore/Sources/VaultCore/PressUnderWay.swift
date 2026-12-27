import Foundation

public struct PressUnderWay: Identifiable {
  enum Work {
    case sentAnswer(SentAnswer)
    case newAnswer(NewAnswer)
  }

  struct NewAnswer {
    let press: Press
    let card: ConfirmedCard
    let picked: String?
    let account: AccountBehindACard
  }

  public let id: UUID
  let approval: Identifier
  let device: SigningDevice
  let work: Work

  public func outcome(from server: Server) async -> OutcomeOfAPress {
    let deadline = ContinuousClock.now.advanced(by: Server.longestWait)
    var asks = Asks(server: server, device: device, deadline: deadline)
    var outcome = OutcomeOfAPress(press: id, approval: approval)
    switch work {
    case .sentAnswer(let sent):
      outcome.kind = await send(sent, with: &asks)
    case .newAnswer(let new):
      await take(new, into: &outcome, with: &asks)
    }
    outcome.secondsAhead = asks.device.secondsAhead
    return outcome
  }

  private func take(
    _ new: NewAnswer, into outcome: inout OutcomeOfAPress, with asks: inout Asks
  ) async {
    do throws(NotTaken) {
      let entries = try await new.account.entries.readAnew(
        with: &asks, openedBy: new.account.key)
      outcome.entries = entries
      let now = new.contents(with: entries)
      if let sent = try new.answer(from: entries, showing: now, to: approval) {
        outcome.kind = await send(sent, with: &asks)
      } else {
        outcome.kind = .changed(now)
      }
    } catch {
      outcome.kind = error == .notRecognized ? .notRecognized : .notTaken
    }
  }

  private func send(_ sent: SentAnswer, with asks: inout Asks) async -> OutcomeOfAPress.Kind {
    do throws(NotTaken) {
      try await asks.send(.answer(sent.bytes, to: approval))
      return .taken(sent.press)
    } catch {
      switch error {
      case .refused: return .over
      case .withoutAnAnswer: return .withoutAnAnswer(sent)
      case .notRecognized: return .notRecognized
      case .tooOften, .away, .unfit: return .notTaken
      }
    }
  }
}

extension PressUnderWay.NewAnswer {
  func contents(with entries: HeldEntries) -> ContentsOfACard {
    AccountBehindACard(person: account.person, key: account.key, entries: entries)
      .contents(ofQuestion: card.sealedQuestion, askedBy: card.mac)
  }

  func answer(
    from entries: HeldEntries, showing now: ContentsOfACard, to approval: Identifier
  ) throws(NotTaken) -> SentAnswer? {
    guard case .confirmed(let current) = now, current.asked == card.asked,
      let answer = entries.answer(to: current.question, picked: picked)
    else {
      return nil
    }
    let reader = ReaderOfAnAnswer(
      encryptionPublicKey: current.mac.sealed.publicKeys.encryption,
      questionKey: current.questionKey)
    do {
      let bytes = try reader.sealing(answer, to: current.sealedQuestion, of: approval.text)
      return SentAnswer(press: press, bytes: bytes)
    } catch {
      throw .unfit
    }
  }
}

public struct OutcomeOfAPress {
  enum Kind {
    case taken(Press)
    case over
    case withoutAnAnswer(SentAnswer)
    case changed(ContentsOfACard)
    case notTaken
    case notRecognized
  }

  let press: UUID
  let approval: Identifier
  var kind = Kind.notTaken
  var entries: HeldEntries?
  var secondsAhead = 0

  public var isRecognized: Bool {
    if case .notRecognized = kind {
      return false
    }
    return true
  }
}
