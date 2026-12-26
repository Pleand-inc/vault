import XCTest

extension PersonAtThePhone {
  func findNoServerBehindARedirect() async throws {
    let asked = try await server.countOfRequests("GET /api/settings")
    try await look(at: "server")
    type(try await server.told(.addressThatRedirects), into: "회사 서버 주소")
    press("서버 찾기")
    sees("이 주소에서 회사 서버를 찾지 못했어요")
    try await look(at: "no-server")
    let askedSince = try await server.countOfRequests("GET /api/settings")
    XCTAssertEqual(askedSince, asked)
    try clear("회사 서버 주소")
  }

  func connect() async throws {
    type(server.address, into: "회사 서버 주소")
    press("서버 찾기")
    sees("보기 회사")
    try await look(at: "email")
    type("name@company.example", into: "회사 메일")
    press("코드 받기")
    sees("name@company.example로 코드를 보냈어요")
    try await look(at: "code")
    type(try await server.told(.code), into: "메일로 온 코드")
    press("연결")
    sees("연결 키 입력")
    try await look(at: "connection-key")
    type(try await server.told(.oneTimeKey), into: "연결 키")
    press("연결")
    try await showAFace(until: "기다리는 요청이 없어요")
    try await look(at: "nothing-waits")
  }

  func approveARun() async throws {
    let approval = try await server.told(.run, ["key": "first", "key": "second"])
    sees("작업실 맥의 명령이 키를 쓰려고 해요")
    sees("second")
    canPress("승인")
    try await look(at: "run")
    press("승인")
    sees("승인했어요")
    try await look(at: "run-approved")
    let given = try await server.answer(to: approval, as: ServerOfTheTest.GivenKeys.self)
    XCTAssertEqual(given.keys.map(\.name), ["first", "second"])
    XCTAssertEqual(given.keys.map(\.password), ["value of first", "value of second"])
    try await server.act(.keepsNoSecret)
  }

  func approveALogin() async throws {
    let approval = try await server.told(.login, ["page": "https://mail.example"])
    sees("작업실 맥의 Chrome이 로그인하려고 해요")
    canPress("거절")
    try await look(at: "login")
    press("업무 메일")
    press("승인")
    sees("승인했어요")
    let given = try await server.answer(to: approval, as: ServerOfTheTest.GivenLogin.self)
    XCTAssertEqual(given.login.username, "two")
    XCTAssertEqual(given.login.password, "password of 업무 메일")
  }

  func leaveAndComeBack() async throws {
    let twoLooks = Duration.seconds(10)
    leave()
    XCTAssert(app.wait(for: .runningBackground, timeout: 10))
    let asked = try await server.countOfRequests("GET /api/")
    try await Task.sleep(for: twoLooks)
    let askedSince = try await server.countOfRequests("GET /api/")
    XCTAssertEqual(askedSince, asked)
    app.activate()
    sees("열기")
    doesNotSee("작업실 맥")
    try await showAFace(until: "기다리는 요청이 없어요")
  }

  func refuseWithTheLargestText() async throws {
    app.launchArguments = [
      "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL",
    ]
    app.launch()
    try await showAFace(until: "기다리는 요청이 없어요")
    let approval = try await server.told(.run, ["key": "absent"])
    sees("이 기기의 금고에 absent 키가 없어요")
    canPress("거절")
    try await look(at: "largest-text")
    press("거절")
    sees("거절했어요")
    let answer = try await server.told(.answer, ["approval": approval])
    XCTAssertEqual(answer, "refused")
  }

  func loseTheConnection() async throws {
    try await server.act(.endThePhone)
    sees("이 기기의 연결이 끊겼어요")
    try await look(at: "ended")
    press("다시 연결")
    sees("회사 서버 주소")
  }

  private func look(at screen: String) async throws {
    seesNoBanner()
    try await server.act(.picture, ["name": screen])
  }
}
