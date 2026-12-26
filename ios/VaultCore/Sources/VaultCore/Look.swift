import Foundation

enum Listing {
  case approvals
  case askingDevices
  case entries
}

public struct Look {
  let account: UUID
  let device: SigningDevice
  let accountKey: AccountKey
  let notAnswered: Set<Listing>
  let readsTheEntries: Bool

  public func looked(at server: Server) async -> Looked {
    var asks = Asks(server: server, device: device)
    var looked = Looked(account: account)
    var asked = Listing.approvals
    do throws(NotTaken) {
      let approvals = try await asks.answer(to: .approvals).approvals
      looked.approvals = approvals
      looked.answered.insert(.approvals)
      if !approvals.isEmpty || notAnswered.contains(.askingDevices) {
        asked = .askingDevices
        looked.macs = try await asks.answer(to: .askingDevices).devices
        looked.answered.insert(.askingDevices)
      }
      if readsTheEntries {
        asked = .entries
        looked.entries = try await HeldEntries().readAnew(with: &asks, openedBy: accountKey)
        looked.answered.insert(.entries)
      }
    } catch {
      looked.failure = .init(listing: asked, reason: error)
    }
    looked.secondsAhead = asks.device.secondsAhead
    return looked
  }
}

public struct Looked {
  struct Failure {
    let listing: Listing
    let reason: NotTaken
  }

  let account: UUID
  var approvals: [Approval] = []
  var macs: [AskingMac] = []
  var entries: HeldEntries?
  var answered: Set<Listing> = []
  var failure: Failure?
  var secondsAhead = 0

  var isRecognized: Bool {
    failure?.reason != .notRecognized
  }
}
