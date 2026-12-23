@preets-ops
@preets-ops-006
Feature: Start a deployment alongside the one it replaces
  Evidence: a container with valid system configuration, whose session store and collector answer, starts and
  takes a request when the configuration directory holds no tenant files.
  Not shown: missing, unreadable or malformed tenant files that a request selects; every failed start; a
  deployment replacing another; two deployments side by side.

  @preets-ops-006-ac1
  Rule: A container with valid system configuration whose startup health checks pass starts whatever the tenant files hold

    Scenario: Every setting is valid, every service answers and there are no tenant files
      Given a session store that answers
      And a collector that answers
      And a configuration directory with no tenant files
      And system configuration that is valid for those services
      When a container starts
      Then the container takes a request
