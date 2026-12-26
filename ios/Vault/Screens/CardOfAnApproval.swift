import SwiftUI
import VaultCore

struct CardOfAnApproval: View {
  @Binding var app: VaultApp
  let card: Card

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      switch card.contents {
      case .confirmed(let confirmed):
        WhoAsks(card: confirmed)
        WhatIsAsked(app: $app, card: card, asked: confirmed.asked)
        AnswersToACard(app: $app, card: card, asked: confirmed.asked)
      case .unconfirmed:
        if let sentence = card.sentence {
          Message(sentence)
            .foregroundStyle(.warning)
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(Size.edgeOfTheScreen)
    .background(.surface, in: shape)
    .overlay(shape.strokeBorder(.line))
    .accessibilityElement(children: .contain)
  }

  private var shape: RoundedRectangle {
    RoundedRectangle(cornerRadius: Size.cornerOfACard)
  }
}

struct WhoAsks: View {
  private static let secondsBetweenTwoTimes: TimeInterval = 10

  let card: ConfirmedCard
  @Environment(\.dynamicTypeSize) private var sizeOfTheText

  var body: some View {
    Text(card.whoAsks)
    order {
      Text(card.asked.title)
        .font(.title3.bold())
        .frame(maxWidth: .infinity, alignment: .leading)
      TimelineView(.periodic(from: .now, by: WhoAsks.secondsBetweenTwoTimes)) { timeline in
        Text(card.askedAt.told(at: timeline.date))
          .font(.subheadline)
          .foregroundStyle(.quiet)
      }
    }
  }

  private var order: AnyLayout {
    sizeOfTheText.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline))
  }
}

struct WhatIsAsked: View {
  @Binding var app: VaultApp
  let card: Card
  let asked: AskedOnACard

  var body: some View {
    switch asked {
    case .keys(_, let keys):
      ForEach(keys, id: \.self) { key in
        KeyThatIsAsked(key: key)
      }
    case .login(_, let minutes, let logins):
      Text(WordsOfACard.fillsFor(minutes: minutes))
        .font(.subheadline)
        .foregroundStyle(.quiet)
      if logins.isEmpty {
        Text(WordsOfACard.noLogin)
      } else if logins.count == 1 {
        ForEach(logins) { login in
          LoginThatFits(login: login)
        }
      } else {
        PickOfALogin(app: $app, card: card, logins: logins)
      }
    }
  }
}

struct KeyThatIsAsked: View {
  let key: KeyOnACard

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(key.label)
        .font(.headline)
      Group {
        Text(key.whatItGives)
        if key.isAskedEachTime {
          Text(WordsOfACard.askedEachTime)
        }
      }
      .font(.subheadline)
      .foregroundStyle(.quiet)
    }
    .accessibilityElement(children: .combine)
  }
}

struct LoginThatFits: View {
  let login: LoginOnACard

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(login.name)
        .font(.headline)
      Group {
        Text(login.username ?? WordsOfACard.noUsername)
        if let site = login.site {
          Text(site)
        }
      }
      .font(.subheadline)
      .foregroundStyle(.quiet)
    }
    .accessibilityElement(children: .combine)
  }
}

struct PickOfALogin: View {
  @Binding var app: VaultApp
  let card: Card
  let logins: [LoginOnACard]

  var body: some View {
    Text(WordsOfACard.pickALogin)
      .font(.subheadline)
      .foregroundStyle(.quiet)
    VStack(alignment: .leading, spacing: 4) {
      ForEach(logins) { login in
        Button {
          app.pick(login.id, on: card.id)
        } label: {
          HStack(spacing: 12) {
            Image(systemName: isPicked(login) ? "largecircle.fill.circle" : "circle")
              .font(.title3)
              .foregroundStyle(.tint)
              .accessibilityHidden(true)
            LoginThatFits(login: login)
          }
          .frame(maxWidth: .infinity, minHeight: Size.smallestControl, alignment: .leading)
          .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isPicked(login) ? .isSelected : [])
      }
    }
    .disabled(!card.takesPicks)
  }

  private func isPicked(_ login: LoginOnACard) -> Bool {
    card.picked == login.id
  }
}

struct AnswersToACard: View {
  @Binding var app: VaultApp
  let card: Card
  let asked: AskedOnACard
  @Environment(\.dynamicTypeSize) private var sizeOfTheText

  var body: some View {
    if card.isOver {
      ZStack(alignment: .leading) {
        answers(asked.presses)
          .hidden()
        if let sentence = card.sentence {
          Message(sentence)
            .font(.headline)
        }
      }
    } else {
      answers(card.presses)
      if let sentence = card.sentence {
        Message(sentence)
          .foregroundStyle(card.said == .failed ? .trouble : .warning)
      }
    }
  }

  private func answers(_ presses: [Press]) -> some View {
    VStack(alignment: .leading, spacing: 14) {
      if presses.contains(.tellWhy) {
        Text(asked.reasonsEndTheRequest)
          .font(.subheadline)
          .foregroundStyle(.quiet)
      }
      order {
        ForEach(presses, id: \.self) { press in
          Button(press.label) {
            app.begin(press, on: card.id)
          }
          .buttonStyle(.answer)
          .disabled(!card.takes(press))
        }
      }
    }
  }

  private var order: AnyLayout {
    sizeOfTheText.isAccessibilitySize
      ? AnyLayout(VStackLayout(spacing: 10)) : AnyLayout(HStackLayout(spacing: 10))
  }
}

extension AskedOnACard {
  var title: String {
    switch self {
    case .keys(let program, _): program
    case .login(let site, _, _): site
    }
  }
}
