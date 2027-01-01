# Design

## Context

Read on 2027-01-01 in the code of this repository and in that of the server. No request was sent to a server.

- The server answers each of the four addresses with the function that answers the address of before. It takes the same callers at both.
- It checks the signature of a request over its own address, the method, the path with the query as the request line holds them, the time and the SHA-256 of the body. A signature over `/end` does not hold for `:end`.
- `PUT …/roots/<grant>` takes `signature`, `grant` with `signature` alone, and `wrapping`. It refuses a body that holds `grant.id` with 400. It answers 201, and 200 when that grant is the root of the company already, stands, and belongs to the device that asks.
- An end answers 200, again for a second end, and 404 for an identifier that the person does not have.
- A refusal holds `error` with `code` and `message`, and `reason` with the same word. `time`, `id`, `version`, `deleted` and `generation` stand beside `error` and not in it.
- `headersOfADevice` of `extension/src/server.ts` signs the path that `answeredTo` sends, so a new path needs no change of the signature.
- Of the refusals, two readers take the reason: `addAnAskingDevice` of the extension, for a Mac that is one too many, and `ask` of `crates/vault-key/src/approvals.rs`, for an approval that waits. Every other reader takes the status, and `time` for a clock that is off.
- No crate names one of the four addresses. The app for iPhone names one, `POST /api/devices/<id>/end`.

The levels are the architecture level and the code level.

## Goals / Non-Goals

Goals:

- The extension asks at no address of before that has one of the guide beside it.
- A server that leaves `reason` out is understood by the extension and by `vault key`.

Non-Goals: what the proposal names under "What is not in this unit".

## A root by the guide

```text
before   POST /api/companies/<A>/root
         {"signature":…, "grant":{"id":<G>, "signature":…}, "wrapping":…}

after    PUT  /api/companies/<A>/roots/<G>
         {"signature":…, "grant":{"signature":…}, "wrapping":…}

         201   the root was taken
         200   this root was taken before
         409   {"error":{"code":"another-state","message":…},"reason":"another-state"}
```

## Decisions

### 200 is taken as 201 at a root

A `PUT` can be repeated, so a browser or a proxy may send it again when a connection broke. The server then has the root, and answers the second request with 200. The identifier of the grant is drawn for each request that the device makes, so 200 says that the root with the key of this very request stands.

Rejected: to take 201 alone. The device would hold its own root for a refusal that fits no form, and the match of the company would stop.

### No second request at the address of before

Rejected: to ask at the address of before when the new one is answered 404. An end is answered 404 for a device that is gone too, so the status does not tell the two apart, and each such end would be sent twice. The server answers at both addresses.

Cost: a server that a person runs by `docs/requests-of-the-server.md` has to answer at the four addresses before its extensions are updated. The document says so.

### `error` is looked at first, and `reason` where it is missing

Both hold one word as long as the server gives both. A reader of either alone would break when the server leaves the other out. Each reader takes the two forms in one type: `refusalForAReason` in `extension/src/server.ts`, and `ReasonOfARefusal` in `crates/vault-key/src/approvals.rs`.

Rejected: to give each refusal of the extension its reason. No other reader has a use for it.

### The server of the tests answers at the new addresses alone, and refuses in both forms

A request to an address of before is answered 404 there, so a test fails when the extension goes back to one. The tests of the reading give each of the three forms by themselves.

### The app for iPhone stays

The proposal names the extension and the program. Until the app asks at `:end`, `POST /api/devices/<id>/end` has a caller that is not an earlier version, and the document on the requests names it.

## Scenario review

The session that wrote the scenarios searched them itself, without a run of its own: 14 requirements with 44 scenarios. Of the clauses that this unit adds or changes it found 1 that no scenario showed and 1 that a scenario showed in part, and 5 behaviors.

Ended: 2026-12-31T23:35:25Z

Cut:

- "The time of the server" of the spec `account-of-a-device` was reworded: it names the three calls that stay and one that moved, because a refusal is read in one place for every call.
- No scenario of the same sentence was written for `connection-of-the-commands` and `approvals-in-the-extension`: the reading of a refusal stands in one requirement of `account-of-a-device`.
- Nothing was split and nothing was taken out. The modified requirements stand with the sentences that the main specs give them.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A device ends itself at the address of before | "The end that a device sends of itself SHALL go to the same address with its own identifier" | "The end of the device itself" |
| The path of a root of `이 기기에서 승인하기` and its body without an identifier | | "A signed device, one that waits and one that is not enrolled" |
| The address of the end of an enrollment | | "A device that shares the entries" |
| An end that is answered 404 is sent once more, at the address of before | "The extension does not ask at the address of before when the new one is refused" of the proposal | "A device that is gone", and "An asking device that is gone" of the spec `connection-of-the-commands` |

Asked: none

Dropped:

- A root that is refused is sent once more at the address of before: "It SHALL not send the request again by itself" of the spec `entries-of-a-company` forbids it for a press, and "send one `PUT`" for a match.
- A device that gets 200 for a root keeps another key than that of its wrapping: "A root request that arrived twice" rejects it, because the device shares the entries in that same match.
- A root that is signed once more with the time of the server is sent with another grant: the requirement "A device whose clock is off signs once more with the time of the server" sends the request once more.

Not searched: what this review added.

## Risks

- The extension of a person whose server answers at the addresses of before alone ends no device and makes no root until that server is updated. The page then shows the sentence of an answer that it does not expect, or, at 404, the list as it stands.
