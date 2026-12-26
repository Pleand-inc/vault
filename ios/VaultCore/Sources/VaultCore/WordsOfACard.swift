import Foundation

public enum WordsOfACard {
  public static let askedEachTime = "쓸 때마다 묻는 키"
  public static let pickALogin = "채울 계정을 골라 주세요"
  public static let noUsername = "아이디 없음"
  public static let noLogin = "이 기기의 금고에 이 사이트의 계정이 없어요"
  static let notConfirmed =
    "확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요"
  static let over = "이미 끝난 요청이에요"

  private static let minutesInAnHour = 60

  static func opensFor(minutes: Int) -> String {
    "\(length(ofMinutes: minutes)) 동안 열려요"
  }

  public static func fillsFor(minutes: Int) -> String {
    "\(length(ofMinutes: minutes)) 동안 다시 묻지 않고 채워요"
  }

  private static func length(ofMinutes whole: Int) -> String {
    let (hours, minutes) = whole.quotientAndRemainder(dividingBy: minutesInAnHour)
    return [hours == 0 ? nil : "\(hours)시간", minutes == 0 ? nil : "\(minutes)분"]
      .compactMap { $0 }
      .joined(separator: " ")
  }
}

extension Press {
  public var label: String {
    switch self {
    case .approve: "승인"
    case .tellWhy: "이유 보내기"
    case .refuse: "거절"
    }
  }

  var sentenceOnceTaken: String {
    switch self {
    case .approve: "승인했어요"
    case .tellWhy: "이유를 보냈어요"
    case .refuse: "거절했어요"
    }
  }
}

extension AskedOnACard {
  public var reasonsEndTheRequest: String {
    switch self {
    case .keys: "키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요"
    case .login: "이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요"
    }
  }

  var entriesChanged: String {
    switch self {
    case .keys: "금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요"
    case .login: "금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요"
    }
  }
}

extension ConfirmedCard {
  public var whoAsks: String {
    switch asked {
    case .keys: "\(name)의 명령이 키를 쓰려고 해요"
    case .login: "\(name)의 Chrome이 로그인하려고 해요"
    }
  }
}

extension KeyOnACard {
  public var label: String {
    environment.map { "\(name) (\($0))" } ?? name
  }

  public var whatItGives: String {
    switch held {
    case .once(let minutes): WordsOfACard.opensFor(minutes: minutes)
    case .never: "이 기기의 금고에 \(label) 키가 없어요"
    case .moreThanOnce: "이 기기의 금고에 \(label) 키가 여러 개예요"
    }
  }
}

extension Card {
  public var sentence: String? {
    if !isOver, contents == .unconfirmed {
      return WordsOfACard.notConfirmed
    }
    return sentenceOfWhatWasSaid
  }

  private var sentenceOfWhatWasSaid: String? {
    switch said {
    case .taken(let press): press.sentenceOnceTaken
    case .over: WordsOfACard.over
    case .overAfterAnAnswer: "\(WordsOfACard.over). 앞서 보낸 답이 전해졌을 수 있어요"
    case .entriesChanged: sentenceOfAChange
    case .failed: "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요"
    case nil: nil
    }
  }

  private var sentenceOfAChange: String? {
    switch contents {
    case .confirmed(let card): card.asked.entriesChanged
    case .unconfirmed: nil
    }
  }
}

extension Date {
  private static let secondsInAMinute = 60
  private static let secondsInAnHour = 3_600
  private static let secondsInADay = 86_400
  private static let daysToldFromNow = 30

  public func told(at now: Date, in calendar: Calendar = .current) -> String {
    let seconds = Int(now.timeIntervalSince(self).rounded(.down))
    let days = seconds / Date.secondsInADay
    if seconds < Date.secondsInAMinute {
      return "방금"
    }
    if seconds < Date.secondsInAnHour {
      return "\(seconds / Date.secondsInAMinute)분 전"
    }
    if seconds < Date.secondsInADay {
      return "\(seconds / Date.secondsInAnHour)시간 전"
    }
    return days < Date.daysToldFromNow ? "\(days)일 전" : date(at: now, in: calendar)
  }

  private func date(at now: Date, in calendar: Calendar) -> String {
    let year = calendar.component(.year, from: self)
    let date =
      "\(calendar.component(.month, from: self))월 \(calendar.component(.day, from: self))일"
    return year == calendar.component(.year, from: now) ? date : "\(year)년 \(date)"
  }
}
