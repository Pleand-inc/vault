import Foundation
import XCTest

struct ServerOfTheTest {
  enum Question: String {
    case addressThatRedirects = "address-that-redirects"
    case code
    case oneTimeKey = "one-time-key"
    case run
    case login
    case answer
    case countOfRequests = "count-of-requests"
    case countOfCookies = "count-of-cookies"
  }

  enum Act: String {
    case showAFace = "show-a-face"
    case endThePhone = "end-the-phone"
    case keepsNoSecret = "keeps-no-secret"
  }

  struct GivenKeys: Decodable {
    struct Key: Decodable {
      let name: String
      let password: String
    }

    let keys: [Key]
  }

  struct GivenLogin: Decodable {
    struct Login: Decodable {
      let username: String
      let password: String
    }

    let login: Login
  }

  private static let patience: TimeInterval = 180

  let address: String

  init() throws {
    address = try XCTUnwrap(ProcessInfo.processInfo.environment["SERVER_OF_THE_TEST"])
  }

  func told(
    _ question: Question, _ given: KeyValuePairs<String, String> = [:]
  ) async throws -> String {
    let (answer, _) = try await URLSession.shared.data(for: request(question.rawValue, given))
    return try XCTUnwrap(String(data: answer, encoding: .utf8))
  }

  func act(_ act: Act, _ given: KeyValuePairs<String, String> = [:]) async throws {
    let (_, response) = try await URLSession.shared.data(for: request(act.rawValue, given))
    XCTAssertEqual(try XCTUnwrap(response as? HTTPURLResponse).statusCode, 200)
  }

  func countOfRequests(_ request: String) async throws -> Int {
    let count = try await told(.countOfRequests, ["request": request])
    return try XCTUnwrap(Int(count))
  }

  func countOfRequests(_ request: String, signedAfter moment: Date) async throws -> Int {
    let second = Int(moment.timeIntervalSince1970)
    let count = try await told(
      .countOfRequests, ["request": request, "signed-after": String(second)])
    return try XCTUnwrap(Int(count))
  }

  func answer<Given: Decodable>(to approval: String, as given: Given.Type) async throws -> Given {
    let answer = Data(try await told(.answer, ["approval": approval]).utf8)
    return try JSONDecoder().decode(given, from: answer)
  }

  private func request(
    _ name: String, _ given: KeyValuePairs<String, String>
  ) throws -> URLRequest {
    var asked = try XCTUnwrap(URLComponents(string: "\(address)/of-the-test/\(name)"))
    asked.queryItems = given.map { URLQueryItem(name: $0.key, value: $0.value) }
    return URLRequest(url: try XCTUnwrap(asked.url), timeoutInterval: ServerOfTheTest.patience)
  }
}
