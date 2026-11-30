---
name: grill-me
description: Interview a person to sharpen a Pre-ETS plan or design, and on a delivery point to the requirements and delivery-planning workflow. Use when a person asks to be grilled, or to plan a change by interview.
disable-model-invocation: true
---

# Grill me

<!-- Adapted from mattpocock/skills skills/productivity/grill-me/SKILL.md @ v1.3.1. MIT License, Copyright (c) 2026 Matt Pocock. -->

Run the `grilling` skill.

When grilling ends with a shared understanding of a delivery, point the person
to the current path:

1. If the delivery needs new or changed behavior that no accepted requirement
   covers, run `requirements-author` to propose it in a requirements pull
   request. Delivery scope waits until that pull request merges.
2. Then run `delivery-plan` on the accepted requirement IDs to draft the plan
   and its proposed delivery issues, as the
   [delivery guide](../../../docs/delivery/README.md) describes.

This skill writes and files nothing itself. If the person does not want a
requirement or a plan, stop at the shared understanding.
