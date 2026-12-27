import Foundation
import LocalAuthentication
import Security
import VaultCore

enum KeychainFailure: Error {
  case refused(status: OSStatus)
  case unfit(KeychainOfTheApp.Item)
}

struct KeychainOfTheApp {
  enum Item: String {
    case accountKey = "account-key"
    case signatureKey = "signature-key"
    case encryptionKey = "encryption-key"
  }

  func replace(_ item: Item, with bytes: Data) throws(KeysFailure) {
    try remove(named(item))
    let added = named(item)
    added[kSecValueData] = bytes
    switch item {
    case .accountKey:
      added[kSecAttrAccessControl] = try controlOfTheAccountKey()
    case .signatureKey, .encryptionKey:
      added[kSecAttrAccessible] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    }
    let status = SecItemAdd(added as CFDictionary, nil)
    guard status == errSecSuccess else {
      throw .refused(status: Int(status))
    }
  }

  func holds(_ item: Item) throws(KeychainFailure) -> Bool {
    let silent = LAContext()
    silent.interactionNotAllowed = true
    let query = named(item)
    query[kSecUseAuthenticationContext] = silent
    query[kSecReturnAttributes] = true
    let (status, _) = answer(to: query)
    switch status {
    case errSecSuccess, errSecInteractionNotAllowed: return true
    case errSecItemNotFound: return false
    default: throw .refused(status: status)
    }
  }

  func bytes(of item: Item, openedWith context: LAContext) throws(KeychainFailure) -> Data? {
    let query = named(item)
    query[kSecUseAuthenticationContext] = context
    query[kSecReturnData] = true
    let (status, found) = answer(to: query)
    if status == errSecItemNotFound {
      return nil
    }
    guard status == errSecSuccess else {
      throw .refused(status: status)
    }
    guard let bytes = found as? Data else {
      throw .unfit(item)
    }
    return bytes
  }

  func removeAll() throws(KeysFailure) {
    try remove([kSecClass: kSecClassGenericPassword])
  }

  private func named(_ item: Item) -> NSMutableDictionary {
    [kSecClass: kSecClassGenericPassword, kSecAttrAccount: item.rawValue]
  }

  private func controlOfTheAccountKey() throws(KeysFailure) -> SecAccessControl {
    guard
      let control = SecAccessControlCreateWithFlags(
        nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .userPresence, nil)
    else {
      throw .refused(status: Int(errSecParam))
    }
    return control
  }

  private func answer(to query: NSDictionary) -> (OSStatus, CFTypeRef?) {
    var found: CFTypeRef?
    let status = unsafe SecItemCopyMatching(query as CFDictionary, &found)
    return (status, found)
  }

  private func remove(_ query: NSDictionary) throws(KeysFailure) {
    let status = SecItemDelete(query as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else {
      throw .refused(status: Int(status))
    }
  }
}
