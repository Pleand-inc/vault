import Foundation

public enum NotTaken: Error, Equatable {
  case refused(status: Int)
  case tooOften
  case away
  case withoutAnAnswer
  case unfit
  case notRecognized
}

enum RequestFailure: Error {
  case notWritten(any Error)
}

struct Request<Body> {
  struct Statuses {
    var taken: Set = [200]
    var refused: Set<Int> = []
  }

  let method: Method
  let path: String
  var fields: [String: String?]?
  var statuses = Statuses()

  func letter() throws(RequestFailure) -> Letter {
    do {
      let encoder = JSONEncoder()
      encoder.outputFormatting = .sortedKeys
      let body = try fields.map { try encoder.encode($0) }
      return Letter(method: method, path: path, body: body)
    } catch {
      throw .notWritten(error)
    }
  }

  func checkTheStatus(of answered: Answered) throws(NotTaken) {
    if answered.status == 503 {
      throw .away
    }
    if answered.status == 429 {
      throw .tooOften
    }
    if statuses.refused.contains(answered.status) {
      throw .refused(status: answered.status)
    }
    if !statuses.taken.contains(answered.status) {
      throw .unfit
    }
  }
}

extension Request where Body: Decodable {
  func body(in answered: Answered) throws(NotTaken) -> Body {
    try checkTheStatus(of: answered)
    do {
      return try JSONDecoder().decode(Body.self, from: answered.body)
    } catch {
      throw .unfit
    }
  }
}
