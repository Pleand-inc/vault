import Foundation

public struct KeyOnACard: Hashable {
  public enum Held: Hashable {
    case once(minutes: Int)
    case never
    case moreThanOnce
  }

  public let name: String
  public let environment: String?
  public let held: Held
  public let isAskedEachTime: Bool
}

public struct LoginOnACard: Hashable, Identifiable {
  public let id: String
  public let name: String
  public let username: String?
  public let site: String?
}

public enum AskedOnACard: Equatable {
  case keys(program: String, [KeyOnACard])
  case login(site: String, minutes: Int, [LoginOnACard])

  public var presses: [Press] {
    [canBeGiven ? .approve : .tellWhy, .refuse]
  }

  var logins: [LoginOnACard] {
    switch self {
    case .keys: []
    case .login(_, _, let logins): logins
    }
  }

  var canBeGiven: Bool {
    switch self {
    case .keys(_, let keys):
      keys.allSatisfy { key in
        switch key.held {
        case .once: true
        case .never, .moreThanOnce: false
        }
      }
    case .login(_, _, let logins):
      !logins.isEmpty
    }
  }
}

public struct ConfirmedCard: Equatable {
  public let name: String
  public let askedAt: Date
  public let asked: AskedOnACard
  let mac: AskingMac
  let sealedQuestion: Data
  let question: Question.Asked
  let questionKey: QuestionKey
}

public enum ContentsOfACard: Equatable {
  case confirmed(ConfirmedCard)
  case unconfirmed

  var logins: [LoginOnACard] {
    switch self {
    case .confirmed(let card): card.asked.logins
    case .unconfirmed: []
    }
  }
}

struct AccountBehindACard {
  let person: String
  let key: AccountKey
  let entries: HeldEntries

  func contents(of approval: Approval, askedBy macs: [AskingMac]) -> ContentsOfACard {
    guard let mac = macs.first(where: { $0.id == approval.askingDevice }) else {
      return .unconfirmed
    }
    return contents(ofQuestion: approval.question.bytes, askedBy: mac)
  }

  func contents(ofQuestion sealed: Data, askedBy mac: AskingMac) -> ContentsOfACard {
    guard let name = key.nameOfAnAskingDevice(mac.sealed) else {
      return .unconfirmed
    }
    let questionKey = QuestionKey(of: mac.sealed.publicKeys, in: key)
    do {
      let question = try questionKey.question(
        sealedAs: sealed, by: AskingDevice(person: person, id: mac.id.text))
      return .confirmed(
        ConfirmedCard(
          name: name, askedAt: question.askedAt, asked: asked(question.asked), mac: mac,
          sealedQuestion: sealed, question: question.asked, questionKey: questionKey))
    } catch {
      return .unconfirmed
    }
  }

  private func asked(_ asked: Question.Asked) -> AskedOnACard {
    switch asked {
    case .run(let program, let keys, let minutes):
      .keys(program: program, keys.map { key($0, openFor: minutes) })
    case .login(let page, let minutes):
      .login(site: page.label, minutes: minutes, logins(fitting: page))
    }
  }

  private func key(_ asked: AskedKey, openFor minutes: Question.MinutesOfARun) -> KeyOnACard {
    let keys = entries.keys(named: asked)
    let isAskedEachTime = keys.contains(where: \.isAskedEachTime)
    let held: KeyOnACard.Held =
      switch keys.count {
      case 0: .never
      case 1: .once(minutes: isAskedEachTime ? minutes.ofAnAskedKey : minutes.ofAKey)
      default: .moreThanOnce
      }
    return KeyOnACard(
      name: asked.name, environment: asked.environment, held: held,
      isAskedEachTime: isAskedEachTime)
  }

  private func logins(fitting page: Site) -> [LoginOnACard] {
    let logins = entries.logins(fitting: page)
    return logins.map { login in
      let isAlone = logins.count { $0.name == login.name && $0.username == login.username } == 1
      return LoginOnACard(
        id: login.id, name: login.name, username: login.username.isEmpty ? nil : login.username,
        site: isAlone ? nil : login.site?.label)
    }
  }
}

extension HeldEntries {
  func thoseThatAnswer(_ asked: Question.Asked) -> HeldEntries {
    withContents { content in
      switch (content, asked) {
      case (.key(let key), .run(_, let keys, _)): keys.contains(key.name)
      case (.login(let login), .login(let page, _)): login.fits(page)
      default: false
      }
    }
  }

  func answer(to asked: Question.Asked, picked: String?) -> Answer? {
    switch asked {
    case .run(_, let keys, _):
      answer(about: keys)
    case .login(let page, _):
      answer(about: logins(fitting: page), picked: picked)
    }
  }

  private func answer(about asked: [AskedKey]) -> Answer {
    let found = asked.map { ($0, keys(named: $0)) }
    let notGiven = found.filter { $0.1.count != 1 }
    guard notGiven.isEmpty else {
      return .keysNotGiven(
        notGiven.map { key, held in
          .init(
            name: key.name, environment: .init(key.environment),
            reason: held.isEmpty ? .noKey : .twoKeys)
        })
    }
    return .keys(found.flatMap { $0.1.map(Answer.GivenKey.init) })
  }

  private func answer(about logins: [Entry.Login], picked: String?) -> Answer? {
    guard let first = logins.first else {
      return .noLogin
    }
    let login = logins.count == 1 ? first : logins.first { $0.id == picked }
    return login.map {
      .login(
        .init(url: $0.url, username: .init(orNullWhenEmpty: $0.username), password: $0.password))
    }
  }
}

extension Answer.GivenKey {
  init(_ key: Entry.Key) {
    self.init(
      name: key.name.name, environment: .init(key.name.environment),
      level: key.isAskedEachTime ? .asked : .open, url: key.url, scheme: key.scheme,
      username: .init(orNullWhenEmpty: key.username), password: key.password)
  }
}
