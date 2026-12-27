---
type: Decision
title: MIT licence for original application code
description: License the original application code and its associated application documentation under MIT without relicensing third-party data or the Gnostoa submodule.
status: draft
generated:
  by: openai/dot
  at: "2026-12-24T15:04:00Z"
x-project-knowledge:
  id: lng.decision.0011-application-code-license
  owners:
    - human:ktogias
  scope:
    - application code licensing
  relations:
    - kind: references
      target: /project.md
    - kind: depends-on
      target: /decisions/0003-greek-word-list-from-hunspell.md
---

# MIT licence for original application code

## Context

The baseline is public and the README describes offline classroom use, but
the original application code previously had no explicit licence grant.
During PR #1 review, the owner explicitly approved MIT on 2026-12-24.

## Decision

Add the [MIT licence](../../LICENSE) for original application code and its
associated application documentation. Keep separate notices for the Greek
and English dictionaries, the provenance of other datasets and the
Gnostoa submodule. This is not a grant of rights over third-party materials.

The MIT scope includes the project's own selection and explanations in
the supplementary classroom lists. Keep the Gnostoa attribution and
Apache terms for adapted development templates. Distribute the classroom
files using [the package builder](../../tools/build-school-package.py)
from a reviewed checkout. Include both generators and pinned dictionary
inputs, including both upstream SCOWL en_US and en_GB-ise 2026.02.25 archives. Leave
research, version history and local state out of the classroom ZIP.

## Consequences

School users can use, adapt and redistribute the original application code
under the MIT terms, including keeping the copyright and permission notice.
Dataset distribution still requires its applicable separate terms. The
English and Greek READMEs identify the scope and link to the licence. The
[classroom conditions of use, privacy and accessibility guide](../../docs/use-and-care.md)
([Greek version](../../docs/use-and-care.el.md)) explains practical use and
responsible distribution without imposing restrictions beyond the licence
notices or asserting clearance of third-party marks. The record remains draft
pending verification of the full baseline by the owner.
