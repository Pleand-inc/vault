import Foundation

public struct Opening: Identifiable {
  public let id = UUID()

  public func outcome(on phone: any Phone, by way: any Way) async -> OutcomeOfAnOpening {
    do {
      guard let connection = try phone.connection() else {
        return OutcomeOfAnOpening(opening: id, kind: .keyIsGone(endedItself: false))
      }
      let kind = await outcome(of: connection, on: phone, by: way)
      return OutcomeOfAnOpening(opening: id, kind: kind)
    } catch {
      return OutcomeOfAnOpening(opening: id, kind: .notOpened)
    }
  }

  private func outcome(
    of connection: Connection, on phone: any Phone, by way: any Way
  ) async -> OutcomeOfAnOpening.Kind {
    do {
      let accountKey = try await phone.accountKey(askingBecause: WordsOfTheApp.whyItAsks)
      let account = OpenAccount(accountKey: accountKey, device: try connection.device(on: phone))
      return .opened(account, at: connection.address)
    } catch .isGone {
      return .keyIsGone(endedItself: await end(connection, on: phone, by: way))
    } catch {
      return .notOpened
    }
  }

  private func end(
    _ connection: Connection, on phone: any Phone, by way: any Way
  ) async -> Bool {
    do {
      var asks = Asks(
        server: Server(address: connection.address, way: way),
        device: try connection.device(on: phone),
        deadline: ContinuousClock.now.advanced(by: Server.longestWait))
      try await asks.send(.end(ofDevice: connection.device))
      return true
    } catch {
      return false
    }
  }
}

public struct OutcomeOfAnOpening {
  enum Kind {
    case opened(OpenAccount, at: ServerAddress)
    case notOpened
    case keyIsGone(endedItself: Bool)
  }

  let opening: UUID
  let kind: Kind
}

extension Connection {
  fileprivate func device(on phone: any Phone) throws(KeyFailure) -> SigningDevice {
    SigningDevice(person: person, id: device, key: try phone.signatureKey())
  }
}
