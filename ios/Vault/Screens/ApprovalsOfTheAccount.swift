import SwiftUI
import VaultCore

struct ApprovalsOfTheAccount: View {
  private static let timeWithoutAPress = Duration.seconds(1)
  private nonisolated static let content = "content"

  @Binding var app: VaultApp
  let account: OpenAccount
  @State private var tops: [Identifier: CGFloat] = [:]
  @State private var endOfWhatIsSeen = CGFloat.infinity
  @State private var heightOfTheEdge: CGFloat = 0
  @State private var roomForTheEdge: CGFloat = 0

  var body: some View {
    ScrollViewReader { reader in
      ScrollView {
        VStack(spacing: 16) {
          ForEach(account.cards) { card in
            CardOfAnApproval(app: $app, card: card)
              .onGeometryChange(for: CGFloat.self) { place in
                place.frame(in: .named(ApprovalsOfTheAccount.content)).minY
              } action: { top in
                move(card.id, to: top)
              }
              .task(id: card.pause) {
                await end(card.pause, of: card.id)
              }
          }
        }
        .frame(maxWidth: .infinity)
        .padding(Size.edgeOfTheScreen)
        .padding(.bottom, roomForTheEdge)
        .coordinateSpace(.named(ApprovalsOfTheAccount.content))
      }
      .scrollBounceBehavior(.basedOnSize)
      .onScrollGeometryChange(for: CGFloat.self) { scroll in
        scroll.contentOffset.y + scroll.containerSize.height - scroll.contentInsets.bottom
      } action: { _, end in
        endOfWhatIsSeen = end
      }
      .overlay {
        WhatWaits(shown: account.shown)
      }
      .overlay(alignment: .bottom) {
        EdgeOfTheScreen(reachesTheServer: account.reachesTheServer, isMoreBelow: cardBelow != nil) {
          reader.scrollTo(cardBelow, anchor: .top)
        }
        .onGeometryChange(for: CGFloat.self) { place in
          place.size.height
        } action: { height in
          heightOfTheEdge = height
          roomForTheEdge = max(roomForTheEdge, height)
        }
      }
    }
    .gesture(
      TouchOfThePerson {
        app.touch()
      })
  }

  private var cardBelow: Identifier? {
    account.cards.first { card in
      guard let top = tops[card.id] else {
        return false
      }
      return !card.presses.isEmpty && top >= endOfWhatIsSeen - heightOfTheEdge
    }?.id
  }

  private func move(_ card: Identifier, to top: CGFloat) {
    if tops[card] != nil {
      app.changeTheAccount { $0.takeNoPressForAMoment(on: card) }
    }
    tops[card] = top
  }

  private func end(_ pause: Int, of card: Identifier) async {
    do {
      try await Task.sleep(for: ApprovalsOfTheAccount.timeWithoutAPress)
      app.changeTheAccount { $0.endPause(pause, on: card) }
    } catch {
      return
    }
  }
}

struct WhatWaits: View {
  let shown: OpenAccount.Shown?

  var body: some View {
    switch shown {
    case .fetching:
      MiddleOfTheScreen {
        Text(WordsOfTheApp.fetching)
          .foregroundStyle(.quiet)
      }
    case .nothingWaits:
      MiddleOfTheScreen {
        Message(WordsOfTheApp.nothingWaits)
          .foregroundStyle(.quiet)
      }
    case .cards, nil:
      EmptyView()
    }
  }
}

struct EdgeOfTheScreen: View {
  let reachesTheServer: Bool
  let isMoreBelow: Bool
  let showWhatWaits: () -> Void

  var body: some View {
    VStack(spacing: 0) {
      if !reachesTheServer || isMoreBelow {
        VStack(spacing: 12) {
          if isMoreBelow {
            Button(WordsOfTheApp.showWhatWaits, action: showWhatWaits)
              .buttonStyle(.main)
          }
          if !reachesTheServer {
            Message(WordsOfTheApp.doesNotReachTheServer)
              .font(.subheadline)
              .foregroundStyle(.warning)
              .multilineTextAlignment(.center)
          }
        }
        .frame(maxWidth: .infinity)
        .padding(Size.edgeOfTheScreen)
        .background(.page)
      }
    }
    .frame(maxWidth: .infinity)
  }
}
