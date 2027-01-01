---
id: PREETS-SESSION-015
classifications:
  - Functional
dependencies:
  - PREETS-SECURITY-004
---

# Offer to sign in again when the deployment refuses the identity provider connection

## Description

A person whose sign-in is a refused sign-in must be told that it did not succeed, and be offered a way to try again. A
sign-in must be considered a refused sign-in if it stops because the deployment, to meet
[PREETS-SECURITY-004](../security/PREETS-SECURITY-004.md), refuses to use a connection the sign-in needs, or to send a
service credential over one. The connection is one to the tenant's identity provider or to a learned address that
provider gave. That includes a sign-in that stops before there is a credential to send.

A refused sign-in must be answered with HTTP 500 and a Login action, and must not establish a session. This holds
at whichever of the following steps the deployment refuses the connection:

- before the browser is sent to the identity provider;
- at the callback.

A person whose sign-in is refused at the callback gets the same outcome as one whose identity provider cannot answer
for the callback, which [PREETS-SESSION-006](PREETS-SESSION-006.md) sets.

This contract does not set what the answer says about the cause. It does not cover a sign-in that stops for any other
reason, such as an identity provider that does not answer or a denied callback.

## Rationale

PREETS-SECURITY-004 stops the credential from being sent but does not say what the person then gets. Tenant files name
the identity providers, and a start checks the tenant files themselves, never the providers they
name, so a refused connection first shows itself to a person trying to sign in. Without this contract, that person could be left at an error with no way on, or be told that their own
authentication failed.

The person did nothing wrong and cannot repair the connection, so the answer reports a failure of the service, not a
denial. From where they stand, a provider the deployment will not talk to is no different from one that does not
answer, so both get the same outcome. Trying again succeeds only once the connection is one the deployment may use, but
the person has no other way to find out that it has been repaired.

## Acceptance criteria

1. A refused sign-in is answered with HTTP 500 and offers a Login action, whether the deployment refused the
   connection before the browser was sent to the identity provider or at the callback.
2. A refused sign-in establishes no session, gives no access to a protected resource and is not reported as a
   successful sign-in or as a denied one.
3. The Login action of a refused sign-in starts a new sign-in. Once PREETS-SECURITY-004 allows every connection that
   sign-in needs, the earlier refusal does not stop it from completing.

## Open questions

- What a person gets when the identity provider does not answer before the browser is sent to it. PREETS-SESSION-006 AC5
  sets the outcome only for a callback.
