import Foundation

public enum Method: String {
  case get = "GET"
  case post = "POST"
  case put = "PUT"
}

public struct Letter: Equatable {
  public let method: Method
  public let path: String
  public let body: Data?

  public init(method: Method, path: String, body: Data? = nil) {
    self.method = method
    self.path = path
    self.body = body
  }
}

public struct Delivery {
  public let address: ServerAddress
  public let headers: [String: String]
  public let deadline: ContinuousClock.Instant

  public init(address: ServerAddress, headers: [String: String], deadline: ContinuousClock.Instant)
  {
    self.address = address
    self.headers = headers
    self.deadline = deadline
  }
}

public struct Answered: Equatable, Sendable {
  public let status: Int
  public let body: Data

  public init(status: Int, body: Data) {
    self.status = status
    self.body = body
  }
}

public enum WayFailure: Error {
  case noAddress
  case noAnswer(any Error)
  case notHTTP
  case tooLate
}

public protocol Way {
  func answer(to letter: Letter, by delivery: Delivery) async throws(WayFailure) -> Answered
}

public struct WayOfTheNetwork: Way {
  private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(
      _ session: URLSession, task: URLSessionTask,
      willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest
    ) async -> URLRequest? {
      nil
    }
  }

  private let session: URLSession

  public init() {
    let configuration = URLSessionConfiguration.ephemeral
    configuration.httpCookieStorage = nil
    configuration.httpShouldSetCookies = false
    configuration.urlCache = nil
    configuration.urlCredentialStorage = nil
    configuration.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
    session = URLSession(configuration: configuration)
  }

  public func answer(
    to letter: Letter, by delivery: Delivery
  ) async throws(WayFailure) -> Answered {
    guard let url = URL(string: delivery.address.text + letter.path) else {
      throw .noAddress
    }
    var request = URLRequest(url: url)
    request.httpMethod = letter.method.rawValue
    request.httpBody = letter.body
    for (name, value) in delivery.headers {
      request.setValue(value, forHTTPHeaderField: name)
    }
    if letter.body != nil {
      request.setValue("application/json", forHTTPHeaderField: "content-type")
    }
    return try await answer(to: request, until: delivery.deadline)
  }

  private func answer(
    to request: URLRequest, until deadline: ContinuousClock.Instant
  ) async throws(WayFailure) -> Answered {
    guard deadline > .now else {
      throw .tooLate
    }
    let first = await withTaskGroup(of: Result<Answered, WayFailure>.self) { group in
      group.addTask {
        await self.result(of: request)
      }
      group.addTask {
        await self.lateness(at: deadline)
      }
      let first = await group.next()
      group.cancelAll()
      return first
    }
    guard let first else {
      throw .tooLate
    }
    return try first.get()
  }

  private func result(of request: URLRequest) async -> Result<Answered, WayFailure> {
    do {
      let (body, response) = try await session.data(for: request, delegate: NoRedirect())
      guard let response = response as? HTTPURLResponse else {
        return .failure(.notHTTP)
      }
      return .success(Answered(status: response.statusCode, body: body))
    } catch {
      return .failure(.noAnswer(error))
    }
  }

  private func lateness(at deadline: ContinuousClock.Instant) async -> Result<Answered, WayFailure>
  {
    do {
      try await Task.sleep(until: deadline, clock: .continuous)
      return .failure(.tooLate)
    } catch {
      return .failure(.noAnswer(error))
    }
  }
}
