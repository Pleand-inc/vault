import Foundation

struct HeldEntries: Equatable {
  private struct Held: Equatable {
    let version: VersionOfAnEntry
    var content: Entry.Content?
  }

  static let mostInOneRequest = 40

  private var held: [String: Held] = [:]

  func readAnew(
    with asks: inout Asks, openedBy accountKey: AccountKey
  ) async throws(NotTaken) -> HeldEntries {
    let listed = try await asks.answer(to: .entries).entries
    let key = EntryKey(of: accountKey)
    var read = keepingThose(as: listed)
    for page in read.pagesToRead(of: listed) {
      read.take(try await asks.answer(to: .ciphertexts(of: page)).entries, openedWith: key)
    }
    return read
  }

  private func keepingThose(as listed: [VersionOfAnEntry]) -> HeldEntries {
    var kept = HeldEntries()
    for version in listed {
      if version.deleted {
        kept.held[version.id] = Held(version: version, content: nil)
      } else if let mine = held[version.id], mine.version == version {
        kept.held[version.id] = mine
      }
    }
    return kept
  }

  private func pagesToRead(of listed: [VersionOfAnEntry]) -> [[String]] {
    let missing = listed.map(\.id).filter { held[$0] == nil }
    return stride(from: 0, to: missing.count, by: HeldEntries.mostInOneRequest).map {
      Array(missing[$0..<min($0 + HeldEntries.mostInOneRequest, missing.count)])
    }
  }

  private mutating func take(_ sealed: [SealedEntry], openedWith key: EntryKey) {
    for entry in sealed {
      let version = VersionOfAnEntry(id: entry.id, version: entry.version, deleted: entry.deleted)
      held[entry.id] = Held(version: version, content: content(of: entry, at: version, with: key))
    }
  }

  mutating func take(newerOf read: HeldEntries) {
    held.merge(read.held) { mine, other in
      other.version.version > mine.version.version ? other : mine
    }
  }

  func withContents(where isNeeded: (Entry.Content) -> Bool) -> HeldEntries {
    var reduced = self
    for (id, entry) in held {
      reduced.held[id]?.content = entry.content.flatMap { isNeeded($0) ? $0 : .other }
    }
    return reduced
  }

  func keys(named asked: AskedKey) -> [Entry.Key] {
    held.values.compactMap { held in
      guard case .key(let key) = held.content, key.name == asked else {
        return nil
      }
      return key
    }
  }

  func logins(fitting page: Site) -> [Entry.Login] {
    held.values
      .compactMap { held in
        guard case .login(let login) = held.content, login.fits(page) else {
          return nil
        }
        return login
      }
      .sorted { $0.comesBefore($1) }
  }

  private func content(
    of entry: SealedEntry, at version: VersionOfAnEntry, with key: EntryKey
  ) -> Entry.Content? {
    if entry.deleted {
      return nil
    }
    do {
      return try key.entry(version, sealedAs: entry.ciphertext.bytes).content
    } catch {
      return nil
    }
  }
}

extension Entry.Login {
  private static let orderOfTheList = Locale(identifier: "ko")

  func fits(_ page: Site) -> Bool {
    guard let site, !password.isEmpty else {
      return false
    }
    return page.isFilledFrom(site)
  }

  func comesBefore(_ other: Entry.Login) -> Bool {
    let order = name.compare(other.name, locale: Entry.Login.orderOfTheList)
    return order == .orderedSame ? id < other.id : order == .orderedAscending
  }
}
