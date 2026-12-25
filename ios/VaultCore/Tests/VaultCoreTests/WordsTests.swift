import Foundation
import Testing

@testable import VaultCore

struct WordsTests {
  @Test(arguments: [
    (1, "1분"), (15, "15분"), (60, "1시간"), (90, "1시간 30분"), (480, "8시간"), (1440, "24시간"),
  ])
  func minutesAreToldInHoursAndMinutes(minutes: Int, length: String) {
    #expect(WordsOfACard.opensFor(minutes: minutes) == "\(length) 동안 열려요")
    #expect(WordsOfACard.fillsFor(minutes: minutes) == "\(length) 동안 다시 묻지 않고 채워요")
  }

  @Test(arguments: [
    (0, "방금"), (59, "방금"), (-5, "방금"), (60, "1분 전"), (3_599, "59분 전"),
    (3_600, "1시간 전"), (86_399, "23시간 전"), (86_400, "1일 전"), (2_591_999, "29일 전"),
    (2_592_000, "11월 26일"), (31_536_000, "2025년 12월 26일"),
  ])
  func aTimeIsToldFromNowAndAfterThirtyDaysAsADate(seconds: Int, told: String) throws {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .gmt
    let now = try #require(Date(writtenInISO8601: "2026-12-26T12:00:00Z"))
    #expect(now.addingTimeInterval(TimeInterval(-seconds)).told(at: now, in: calendar) == told)
  }

  @Test func aKeyIsToldWithItsEnvironment() {
    let key = KeyOnACard(
      name: "records", environment: "production", held: .never, isAskedEachTime: false)
    #expect(key.label == "records (production)")
    #expect(key.whyItIsNotGiven == "이 기기의 금고에 records (production) 키가 없어요")
  }
}
