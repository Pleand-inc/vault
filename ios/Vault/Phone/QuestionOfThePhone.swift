import LocalAuthentication

enum QuestionFailure: Error {
  case notAnswered(any Error)
  case refused
}

struct QuestionOfThePhone {
  private static let policy = LAPolicy.deviceOwnerAuthentication

  private let context = LAContext()

  var canBeAsked: Bool {
    unsafe context.canEvaluatePolicy(QuestionOfThePhone.policy, error: nil)
  }

  func answered(askingBecause reason: String) async throws(QuestionFailure) -> LAContext {
    let isThePerson: Bool
    do {
      isThePerson = try await context.evaluatePolicy(
        QuestionOfThePhone.policy, localizedReason: reason)
    } catch {
      throw .notAnswered(error)
    }
    guard isThePerson else {
      throw .refused
    }
    return context
  }
}
