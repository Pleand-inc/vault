import Foundation
import VaultCore

struct FileOfTheConnection {
  private static let address = URL.applicationSupportDirectory
    .appending(component: "connection.json")

  func connection() throws(FileFailure) -> Connection? {
    do {
      let text = try Data(contentsOf: FileOfTheConnection.address)
      return try JSONDecoder().decode(Connection.self, from: text)
    } catch CocoaError.fileReadNoSuchFile {
      return nil
    } catch {
      throw .notRead(error)
    }
  }

  func keep(_ connection: Connection) throws(FileFailure) {
    do {
      try FileManager.default.createDirectory(
        at: .applicationSupportDirectory, withIntermediateDirectories: true)
      let text = try JSONEncoder().encode(connection)
      try text.write(
        to: FileOfTheConnection.address, options: [.atomic, .completeFileProtection])
      var written = FileOfTheConnection.address
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try written.setResourceValues(values)
    } catch {
      throw .notWritten(error)
    }
  }

  func remove() throws(FileFailure) {
    do {
      try FileManager.default.removeItem(at: FileOfTheConnection.address)
    } catch CocoaError.fileNoSuchFile {
      return
    } catch {
      throw .notRemoved(error)
    }
  }
}
