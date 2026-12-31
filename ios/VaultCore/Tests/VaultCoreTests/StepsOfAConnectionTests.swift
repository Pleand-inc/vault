import Foundation
import Testing

@testable import VaultCore

struct Visit {
  static let email = "name@company.example"
  static let oneTimeKey = "ABCD-EFGH-JKMN-0PQR"
  nonisolated static let keptKey = "ABCD-EFGH-JKMN-0PQR-STVW-XYZ1-2345-6789"

  let server: StandInServer
  let phone = StandInPhone()
  let account: AccountOfTheTests
  var steps = StepsOfAConnection()

  init() throws {
    account = try AccountOfTheTests()
    var state = StateOfTheServer()
    state.proof = account.key.proof
    state.wrappings = [try account.wrapping(.oneTimeKey, under: Visit.oneTimeKey)]
    server = StandInServer(state)
  }

  var trouble: Trouble? {
    guard case .trouble(let trouble) = steps.note else {
      return nil
    }
    return trouble
  }

  mutating func goOn(with typed: String? = nil) async -> Connection? {
    steps.typed = typed ?? steps.typed
    steps.goOn()
    return await finishTheErrand()
  }

  mutating func finishTheErrand() async -> Connection? {
    guard let errand = steps.errand else {
      return nil
    }
    let device = ThisDevice(name: "iPhone", way: server.way, keys: phone)
    return steps.take(await errand.finding(by: device))
  }

  mutating func goToTheStepOfTheCode() async {
    for typed in [StandInServer.address, Visit.email] {
      let connection = await goOn(with: typed)
      #expect(connection == nil)
    }
  }

  mutating func goToTheStepOfTheKey() async {
    await goToTheStepOfTheCode()
    let connection = await goOn(with: StateOfTheServer.code)
    #expect(connection == nil)
  }

  mutating func goOnWithoutAConnection(with typed: String? = nil) async {
    let connection = await goOn(with: typed)
    #expect(connection == nil)
  }
}

struct StepsOfAConnectionTests {
  @Test func aServerIsShownBeforeTheMailIsAsked() async throws {
    var visit = try Visit()

    await visit.goOnWithoutAConnection(with: " Vault.Company.example/ ")

    #expect(visit.server.asked == ["GET /api/settings"])
    guard case .address(let settings) = visit.steps.step else {
      Issue.record("the step is not that of the address")
      return
    }
    #expect(settings.name == "보기 회사")
    #expect(settings.address.text == StandInServer.address)
    #expect(visit.steps.typed.isEmpty)
    visit.steps.goBack()
    #expect(visit.steps.step == .server)
  }

  @Test func whatIsNoServerOfTheVaultIsToldAtTheField() async throws {
    let answers: [StateOfTheServer.Plan] = [
      .body("<html></html>"), .status(302), .lost(acting: false), .status(500),
      .body(
        #"{"address":"https://vault.company.example","mailDomain":"company.example","passkeyDomain":"company.example"}"#
      ),
      .body(
        #"{"address":"https://other.example","name":"보기 회사","mailDomain":"company.example","passkeyDomain":"company.example"}"#
      ),
      .body(
        #"{"address":"https://vault.company.example","name":"보기 회사","mailDomain":null,"passkeyDomain":"company.example"}"#
      ),
      .body(
        #"{"address":"https://vault.company.example","name":"보기 회사","mailDomain":"","passkeyDomain":"company.example"}"#
      ),
      .body(
        #"{"address":"https://vault.company.example","name":"보기 회사","mailDomain":"*","passkeyDomain":"company.example"}"#
      ),
    ]
    for answer in answers {
      var visit = try Visit()
      visit.server.plan(answer, for: "GET /api/settings")

      await visit.goOnWithoutAConnection(with: "vault.company.example")

      #expect(visit.trouble == .noServer)
      #expect(visit.steps.note?.comesWithItsStep == false)
      #expect(visit.steps.step == .server)
      #expect(visit.steps.typed == "vault.company.example")
      #expect(visit.server.asked == ["GET /api/settings"])
    }
  }

  @Test(arguments: [
    "http://vault.company.example", "http://vault.company.example/install", "", " ", "https://",
    "https://a:b@vault.example", "https://name@vault.example/install", "name@company.example",
    "ftp://vault.example", "a b", "http://localhost:4010",
  ])
  func aTextThatIsNoAddressSendsNoRequest(typed: String) async throws {
    var visit = try Visit()

    await visit.goOnWithoutAConnection(with: typed)

    #expect(visit.trouble == .noAddress)
    #expect(visit.server.asked.isEmpty)
  }

  @Test(arguments: [
    ("https://vault.company.example", "https://vault.company.example"),
    ("HTTPS://vault.company.example:443/", "https://vault.company.example"),
    ("localhost:4010", "https://localhost:4010"),
    ("http://127.0.0.1:4010", "http://127.0.0.1:4010"),
    ("금고.example", "https://xn--299ayv.example"),
    ("https://vault.company.example/install", "https://vault.company.example"),
    ("vault.company.example/devices?settings=account", "https://vault.company.example"),
    ("vault.company.example/sign-in?next=https://other.example/", "https://vault.company.example"),
    ("https://vault.company.example/#how-to-begin", "https://vault.company.example"),
    ("http://127.0.0.1:4010/install", "http://127.0.0.1:4010"),
  ])
  func theFormsOfAnAddressAreReadAsItsOrigin(typed: String, origin: String) {
    #expect(ServerAddress(typed: typed)?.text == origin)
  }

  @Test(arguments: ["name@other.example", "@company.example", "name", "", "a@sub.company.example"])
  func aMailOfAnotherDomainSendsNoRequest(typed: String) async throws {
    var visit = try Visit()
    await visit.goOnWithoutAConnection(with: StandInServer.address)

    await visit.goOnWithoutAConnection(with: typed)

    #expect(visit.trouble == .addressOfAnotherDomain(than: "company.example"))
    #expect(visit.server.asked(startingWith: "POST").isEmpty)
  }

  @Test func aServerWithoutAMailDomainTakesAnyMailAddress() async throws {
    let longest = String(repeating: "a", count: 238) + "@company.example"
    for (typed, sent) in [(" Lee@Other.example ", "lee@other.example"), (longest, longest)] {
      var visit = try Visit()
      visit.server.change { $0.settings["mailDomain"] = nil }
      await visit.goOnWithoutAConnection(with: StandInServer.address)
      guard case .address(let settings) = visit.steps.step else {
        Issue.record("the step is not that of the address")
        return
      }
      #expect(WordsOfTheConnection.email(at: settings) == "메일 주소")
      #expect(WordsOfTheConnection.descriptionOfTheEmail(at: settings) == "이 주소로 코드를 보내요")

      await visit.goOnWithoutAConnection(with: typed)

      #expect(visit.steps.step == .code(settings, email: sent))
      #expect(visit.server.asked(startingWith: "POST").map(\.line) == ["POST /api/codes"])
    }
  }

  @Test(arguments: [
    "other.example", "lee other@other.example", "lee@", "@other.example", "lee@@other.example",
    "lee..kim@other.example", "lee@other", "이영희@other.example", "",
    String(repeating: "a", count: 241) + "@other.example",
  ])
  func aTextThatIsNoMailAddressSendsNoRequest(typed: String) async throws {
    var visit = try Visit()
    visit.server.change { $0.settings["mailDomain"] = nil }
    await visit.goOnWithoutAConnection(with: StandInServer.address)

    await visit.goOnWithoutAConnection(with: typed)

    #expect(visit.trouble == .noMailAddress)
    #expect(visit.trouble?.sentence == "메일 주소를 확인해 주세요")
    #expect(visit.steps.typed == typed)
    #expect(visit.server.asked(startingWith: "POST").isEmpty)
  }

  @Test func aRightCodeLeadsToTheStepOfTheKey() async throws {
    var visit = try Visit()
    await visit.goOnWithoutAConnection(with: StandInServer.address)
    await visit.goOnWithoutAConnection(with: " Name@Company.example ")
    #expect(
      visit.server.asked(startingWith: "POST /api/codes").map(\.fields)
        == [["email": Visit.email]])
    visit.server.change { $0.asked = [] }

    await visit.goOnWithoutAConnection(with: " \(StateOfTheServer.code) ")

    #expect(visit.server.asked == ["POST /api/tickets", "GET /api/keys"])
    guard case .connectionKey(_, needsAOneTimeKey: false) = visit.steps.step else {
      Issue.record("the step is not that of the key")
      return
    }
  }

  @Test func aCodeThatIsWrongOrMissingIsToldAndANewOneCanBeAskedFor() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheCode()
    await visit.goOnWithoutAConnection(with: " ")
    #expect(visit.trouble == .noCode)
    await visit.goOnWithoutAConnection(with: "000000")
    #expect(visit.trouble == .wrongCode)
    #expect(visit.steps.typed == "000000")

    visit.steps.askForANewCode()
    let connection = await visit.finishTheErrand()

    #expect(connection == nil)
    #expect(visit.steps.note == .codeSentAgain)
    #expect(visit.steps.typed.isEmpty)
    #expect(visit.server.asked(startingWith: "POST /api/codes").count == 2)
    visit.steps.goBack()
    guard case .address = visit.steps.step else {
      Issue.record("the step is not that of the address")
      return
    }
  }

  @Test func aCodeThatWasTakenIsNotGivenAgainWhenTheKeysDidNotCome() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheCode()
    visit.server.plan(.status(503), for: "GET /api/keys")
    await visit.goOnWithoutAConnection(with: StateOfTheServer.code)
    #expect(visit.trouble == .away)

    await visit.goOnWithoutAConnection()

    #expect(visit.server.asked(startingWith: "POST /api/tickets").count == 1)
    guard case .connectionKey = visit.steps.step else {
      Issue.record("the step is not that of the key")
      return
    }
  }

  @Test func aTicketGoesToNoOtherServer() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheCode()
    visit.server.plan(.status(503), for: "GET /api/keys")
    await visit.goOnWithoutAConnection(with: StateOfTheServer.code)
    visit.steps.goBack()
    visit.steps.goBack()
    visit.server.change { state in
      state.settings["address"] = "https://other.example"
      state.asked = []
    }

    for typed in ["other.example", Visit.email, StateOfTheServer.code] {
      await visit.goOnWithoutAConnection(with: typed)
    }

    #expect(
      visit.server.asked
        == ["GET /api/settings", "POST /api/codes", "POST /api/tickets", "GET /api/keys"])
    let tickets = visit.server.read().tickets
    let lastAsked = try #require(visit.server.read().asked.last)
    #expect(tickets.count == 2)
    #expect(lastAsked.headers.values.contains { $0.contains(tickets[1]) })
  }

  @Test func aTicketThatIsNotTakenRightAfterTheCodeSendsThePersonBack() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheCode()
    visit.server.plan(.status(401), for: "GET /api/keys")

    await visit.goOnWithoutAConnection(with: StateOfTheServer.code)

    #expect(visit.trouble == .ticketRanOut)
    guard case .address = visit.steps.step else {
      Issue.record("the step is not that of the address")
      return
    }
  }

  @Test func aTicketThatRanOutSendsThePersonBackForANewCode() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheKey()
    visit.server.change { $0.tickets = [] }

    await visit.goOnWithoutAConnection(with: Visit.oneTimeKey)

    #expect(visit.trouble == .ticketRanOut)
    #expect(visit.steps.note?.comesWithItsStep == true)
    guard case .address = visit.steps.step else {
      Issue.record("the step is not that of the address")
      return
    }
    for typed in [Visit.email, StateOfTheServer.code] {
      await visit.goOnWithoutAConnection(with: typed)
    }
    let connection = await visit.goOn(with: Visit.oneTimeKey)
    #expect(connection != nil)
  }

  @Test func anAccountWithoutAWrappingThatIsReadNeedsAOneTimeKey() async throws {
    let visit = try Visit()
    let kept = try visit.account.wrapping(.connectionKey, under: Visit.keptKey)
    let newer = StateOfTheServer.StoredWrapping(
      kind: kept.kind, salt: kept.salt, wrappedKey: Data([2]) + kept.wrappedKey.dropFirst())
    let passkey = StateOfTheServer.StoredWrapping(
      kind: "passkey", salt: kept.salt, wrappedKey: kept.wrappedKey)
    for (wrappings, needsAOneTimeKey) in [
      ([], true), ([passkey], true), ([newer], true), ([passkey, kept], false),
      (visit.server.read().wrappings, false),
    ] {
      var visit = try Visit()
      visit.server.change { $0.wrappings = wrappings }

      await visit.goToTheStepOfTheKey()

      guard case .connectionKey(_, let needs) = visit.steps.step else {
        Issue.record("the step is not that of the key")
        return
      }
      #expect(needs == needsAOneTimeKey)
    }
  }

  @Test func anAccountWithoutAProofIsMadeOnAComputer() async throws {
    var visit = try Visit()
    let proof = visit.server.read().proof
    visit.server.change { $0.proof = nil }
    await visit.goToTheStepOfTheKey()
    guard case .noAccount = visit.steps.step else {
      Issue.record("the step does not say that there is no account")
      return
    }
    visit.server.change { state in
      state.proof = proof
      state.asked = []
    }

    await visit.goOnWithoutAConnection()

    #expect(visit.server.asked == ["GET /api/keys"])
    guard case .connectionKey = visit.steps.step else {
      Issue.record("the step is not that of the key")
      return
    }
  }

  @Test func aRequestThatFailedKeepsWhatWasTyped() async throws {
    let failures: [(StateOfTheServer.Plan, Trouble)] = [
      (.status(503), .away), (.lost(acting: false), .away), (.status(429), .askedTooOften),
      (.status(500), .fault), (.status(302), .fault),
    ]
    for (failure, trouble) in failures {
      var visit = try Visit()
      await visit.goOnWithoutAConnection(with: StandInServer.address)
      let step = visit.steps.step
      visit.server.plan(failure, for: "POST /api/codes")

      await visit.goOnWithoutAConnection(with: Visit.email)

      #expect(visit.trouble == trouble)
      #expect(visit.steps.step == step)
      #expect(visit.steps.typed == Visit.email)
    }
  }

  @Test func aPressWaitsForItsAnswer() async throws {
    var visit = try Visit()
    await visit.goToTheStepOfTheCode()
    visit.steps.typed = StateOfTheServer.code
    visit.steps.goOn()
    let errand = visit.steps.errand?.id

    visit.steps.goOn()
    visit.steps.askForANewCode()
    visit.steps.goBack()

    #expect(visit.steps.errand?.id == errand)
    guard case .code = visit.steps.step else {
      Issue.record("the step changed during the errand")
      return
    }
  }
}
