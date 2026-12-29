---
id: PREETS-SECURITY-005
classifications:
  - Security
dependencies:
  - PREETS-SECURITY-004
---

# Reach the session store only over a protected connection

## Description

An auditor can rely on nobody between a deployment in a deployed environment and its session store reading or altering
what passes between them. A deployment must reach its session store only over a connection that is at least one of the
following, whether or not the store asks for a password:

- one on which nobody can read or alter what it carries on its protected path, and on which the store is verified,
  before any session or sign-in data is sent, to be the one the deployment was configured to reach;
- a same-machine connection;
- a local development connection.

The protected path is the one [PREETS-SECURITY-004](PREETS-SECURITY-004.md) sets: when another organization runs the
store and the hosting platform does not carry the path to it, the path ends where that organization accepts the
connection. Either the deployment or the platform encryption that protects the connection may verify the store.

A connection must not be considered protected only because it runs over a private network. A local development
connection is the one PREETS-SECURITY-004 defines, so a deployed environment has none. If the address a deployment was
configured with for its session store asks for a protected connection, as PREETS-SECURITY-004 says an address does,
every connection it makes to the store must be of the first kind listed above, whichever environment it is in. So must a
connection to an address the store gave, if that address asks for a protected connection.

The session store of a deployment in a local development environment must not contain session or sign-in data of anyone
but a synthetic user.

## Rationale

The session store holds who is signed in, to which tenant and until when, and the one-time values that protect a sign-in
in progress. Someone who can alter that connection could keep an ended session alive or point one at another user, and
someone who can read it learns who is using the system. None of that needs the store's password, so protecting only the
password leaves it open.

[PREETS-SECURITY-004](PREETS-SECURITY-004.md) protects every credential a deployment sends to a service, the session
store's password included, and says which connection is a same-machine connection, which is a local development
connection and where the protected path ends. This requirement adds the connection that carries no credential. Local
development gets the same exception here as there, so a developer's plain session store works with a password and
without one. What crosses that connection can be read or altered, so a store that local development uses holds nothing
of a real person's.

This is a product decision, not a direct regulatory duty.

## Acceptance criteria

1. Every connection a deployment makes to its session store is at least one of the following, whether or not the store
   asks for a password:
   - one on which nobody can read or alter what it carries on its protected path, and on which the store has been
     verified, before any session or sign-in data is sent, to be the one the deployment was configured to reach;
   - a same-machine connection;
   - a local development connection.
2. A deployment that cannot reach its session store over a connection that criterion 1 allows does not use another one.
   When the configured address asks for a protected connection, every connection the deployment makes to the store is of
   the first kind criterion 1 lists. So is every connection to an address the store gave that asks for a protected
   connection.
3. The session store of a deployment in a local development environment contains session and sign-in data of synthetic
   users only.

## Verification Plan

A local check of the application at its boundary, with a system configuration that says the environment is a deployed
one, must show, with no password set, that it uses a session store on the same machine over a plain connection and one
it can verify over a protected connection, and that it refuses a store at another host that offers no protection and one
that cannot be verified. It must also show that, when a protected connection fails while an unprotected one to the same
store is available, the application does not use the unprotected one. With a system configuration that says the
environment is a local development one, it must show that the application uses a store at another host whose address
asks for an unprotected connection, and still does not fall back from a protected one. The same cases with a password
set are shown by the evidence for PREETS-SECURITY-004. Limits: the stand-ins may run on the same machine as the
application, so the check shows how the application treats a store it takes to be elsewhere, not a connection between
two machines. A configuration assessment and a check of the deployed environment must show which part of criterion 1 its
connection meets, where its protected path ends and, when the hosting platform protects it, what verifies the store. An
assessment of local development must show that the users who can sign in to it are synthetic users, and that its session
store is not one a deployed environment uses. Each result holds for the environment and time assessed.
