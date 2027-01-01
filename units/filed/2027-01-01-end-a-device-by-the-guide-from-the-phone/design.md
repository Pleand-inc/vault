# Design

## Context

Read on 2027-01-01 in the code of this repository. No request was sent to a server.

- The app names an address of before in one place, `Request.end(ofDevice:)` of `ios/VaultCore/Sources/VaultCore/Listings.swift`.
- The path that the app signs is the path that it sends, so a new path needs no change of the signature.
- The identifier of a device is written into the path with each byte escaped that is no plain part of an address. The `:` before `end` stands after it and is not escaped.

The level is the code level.

## Goals / Non-Goals

Goals:

- The app for iPhone asks at no address of before.

Non-Goals: what the proposal names as not in this unit.

## Decisions

### No second request at the address of before

Rejected: to ask at the address of before when the new one is refused. The app does not regard the answer, and a server answers 404 for a device that is gone too, so such an end would be sent twice.

Cost: at a server without the new address the iPhone stays in the list of the devices until the person ends it there.

### The server of the tests ends a device at the new address alone

It ended a device at any path that held its identifier. It now compares the whole path and answers 404 to another one, so a test fails when the app goes back to the address of before.

## Scenario review

The session that wrote the delta searched it itself, without a run of its own: 1 requirement with 3 scenarios. It found 1 behavior that the scenarios let through in part.

Ended: 2027-01-01T01:15:47Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| An end that gets no answer is sent once more, at the address of before | "without regard to the answer" | "A server that is away" |

Asked: none

Dropped: none

Not searched: what this review added.

## Risks

- None was found beyond the cost above.
