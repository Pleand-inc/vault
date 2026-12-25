import Foundation

public enum WordsOfTheConnection {
  public static let heading = "회사 계정에 연결"
  public static let server = "회사 서버 주소"
  public static let descriptionOfTheServer = "회사에서 받은 주소를 넣어 주세요"
  public static let findTheServer = "서버 찾기"
  public static let changeTheServer = "서버 주소 바꾸기"
  public static let email = "회사 메일"
  public static let askForACode = "코드 받기"
  public static let code = "메일로 온 코드"
  public static let connect = "연결"
  public static let askForANewCode = "코드 다시 받기"
  public static let changeTheEmail = "메일 주소 바꾸기"
  public static let waiting = "확인하는 중이에요"
  public static let headingOfTheConnectionKey = "연결 키 입력"
  public static let connectionKey = "연결 키"
  public static let descriptionOfTheConnectionKey =
    "보관한 연결 키나, 연결된 기기에서 만든 일회용 키예요"
  public static let howToGetAOneTimeKey =
    "연결된 기기의 계정 페이지에서 '다른 기기 연결하기'를 눌러 일회용 키를 만들어 주세요"
  public static let noAccount =
    "아직 연결된 컴퓨터가 없는 계정이에요. 컴퓨터의 확장에서 먼저 연결해 주세요"
  public static let lookAgain = "다시 확인"

  public static func descriptionOfTheEmail(at settings: ServerSettings) -> String {
    "@\(settings.mailDomain) 메일로 코드를 보내요"
  }

  public static func codeWasSent(to email: String) -> String {
    "\(email)로 코드를 보냈어요"
  }
}

extension Trouble {
  public var isAboutTheField: Bool {
    switch self {
    case .noAddress, .noServer, .addressOfAnotherDomain, .noCode, .wrongCode,
      .wrongConnectionKey, .wrongOneTimeKey, .keyOfAnotherAccount:
      true
    case .ticketRanOut, .askedTooOften, .away, .fault:
      false
    }
  }

  public var sentence: String {
    switch self {
    case .noAddress: "주소를 확인해 주세요. 예: vault.example.com"
    case .noServer: "이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요"
    case .addressOfAnotherDomain(let domain): "@\(domain) 메일을 입력해 주세요"
    case .noCode: "메일로 온 코드를 입력해 주세요"
    case .wrongCode: "코드가 맞지 않거나 시간이 지났어요. 코드를 다시 받아 주세요"
    case .ticketRanOut: "코드를 확인한 지 오래됐어요. 코드를 다시 받아 주세요"
    case .wrongConnectionKey: "연결 키가 맞지 않아요. 보관한 키를 다시 확인해 주세요"
    case .wrongOneTimeKey: "일회용 키가 맞지 않거나 시간이 지났어요. 연결된 기기에서 새로 만들어 주세요"
    case .keyOfAnotherAccount:
      "이 계정의 연결 키가 아니에요. 연결된 기기에서 연결 키를 새로 만든 뒤에 다시 시도해 주세요"
    case .askedTooOften: "코드를 너무 자주 요청했어요. 잠시 뒤에 다시 시도해 주세요"
    case .away: "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요"
    case .fault: "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요"
    }
  }
}

extension StepsOfAConnection.Note {
  public var isAboutTheField: Bool {
    switch self {
    case .trouble(let trouble): trouble.isAboutTheField
    case .connectAgain, .codeSentAgain: false
    }
  }

  public var sentence: String {
    switch self {
    case .connectAgain: "이 iPhone을 다시 연결해 주세요"
    case .codeSentAgain: "코드를 다시 보냈어요"
    case .trouble(let trouble): trouble.sentence
    }
  }
}
