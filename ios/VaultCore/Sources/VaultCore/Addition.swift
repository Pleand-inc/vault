import Foundation

struct Addition {
  private static let keysAreTaken = NotTaken.refused(status: 409)

  let device: ThisDevice
  let settings: ServerSettings
  let pass: Pass

  private var server: ServerOfTheSteps {
    ServerOfTheSteps(settings.address, device.way)
  }

  func outcome(of typed: TypedKey) async throws(Trouble) -> Finding.Outcome {
    let listed = try await server.keys(with: pass)
    guard listed.hasProof else {
      return .step(.noAccount(settings))
    }
    guard let accountKey = listed.wrappings.lazy.compactMap(typed.accountKey).first else {
      throw typed.troubleWhenItOpensNothing
    }
    do {
      let added = try await added(with: accountKey)
      return .connected(Connection(settings: settings, email: pass.email, added: added))
    } catch {
      try forgetTheKeys()
      throw error
    }
  }

  private func added(with accountKey: AccountKey) async throws(Trouble) -> AddedDevice {
    try keep(accountKey)
    let first = try requestWithNewKeyPairs(for: accountKey)
    do {
      return try await server.added(by: first, with: pass)
    } catch {
      guard error == Addition.keysAreTaken else {
        throw Trouble(error)
      }
    }
    let second = try requestWithNewKeyPairs(for: accountKey)
    do {
      return try await server.added(by: second, with: pass)
    } catch {
      throw Trouble(error)
    }
  }

  private func keep(_ accountKey: AccountKey) throws(Trouble) {
    do {
      try device.keys.keep(accountKey)
    } catch {
      throw .fault
    }
  }

  private func requestWithNewKeyPairs(
    for accountKey: AccountKey
  ) throws(Trouble) -> Request<AddedDevice> {
    do {
      let publicKeys = try device.keys.replaceTheKeyPairs()
      let description = try accountKey.description(ofADeviceNamed: device.name, with: publicKeys)
      let sealed = SealedDevice(
        publicKeys: publicKeys, description: description, seal: accountKey.seal(of: publicKeys))
      return .addition(of: sealed, provenBy: accountKey)
    } catch {
      throw .fault
    }
  }

  private func forgetTheKeys() throws(Trouble) {
    do {
      try device.keys.removeAll()
    } catch {
      throw .fault
    }
  }
}

extension TypedKey {
  var troubleWhenItOpensNothing: Trouble {
    switch kind {
    case .connectionKey: .wrongConnectionKey
    case .oneTimeKey: .wrongOneTimeKey
    }
  }
}
