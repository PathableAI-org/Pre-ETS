@preets-ops
@preets-ops-006
Feature: Start a deployment alongside the one it replaces
  Evidence: a container with valid system configuration, whose session store and collector answer and whose
  static alias has a valid tenant file, starts and answers a request without a server error.
  Not shown: that a start checks its tenant files; every failed start; a deployment replacing another; two
  deployments side by side.

  @preets-ops-006-ac1
  Rule: A container starts when its system configuration and tenant files are valid and its startup health checks pass

    Scenario: Every setting is valid, every service answers and the static alias has a valid tenant file
      Given a session store that answers
      And a collector that answers
      And a configuration directory that holds only a valid tenant file for the static alias
      And system configuration that is valid for those services
      When a container starts
      Then the container answers a request without a server error
