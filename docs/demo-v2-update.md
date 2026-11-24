# Historical record: two-student V2 demo upgrade

V2 introduced the second fictional student and the restricted two-student administrative view. The hosted application now uses canonical V3 academic snapshots. This record explains migration intent; it is not an instruction to replay the upgrade on the current database.

## Migration design

The V1→V2 transition recognizes the exact known fictional V1 graph and deterministic ownership. It preserves the original student/admin account IDs, login identities, roles, and password hashes, updates the fictional display name to Alex Demo, creates Jordan's distinct account/record/audit/plan, and revokes old Alex sessions. Unexpected ownership, identity collisions, or graph drift cause transaction refusal.

Ordinary setup reruns are idempotent and preserve existing account hashes. V1/V2 fixtures remain in source to recognize older synthetic data and exercise regressions. V3 uses the canonical fictional transcripts and begins personal demo plans empty. No new schema migration was needed for the academic snapshot upgrades.

The V2-only hosted startup upgrade flag is not required by the current V3 database. A code deployment alone is not a substitute for a reviewed data upgrade. Never run a historical reset as an upgrade or credential-rotation shortcut.

## Historical validation

The V2 milestone passed 55 local regression cases and a comprehensive three-account Chrome workflow. Database checks exercised serialized reruns, rollback, idempotency, target/ownership restrictions, and unchanged existing passwords. Those results describe the V2 milestone, not the final release's current counts or academic values.

The subsequent V3 release was backed up, restored and compared, rehearsed, upgraded, and tested on the public site. See the [current release and maintenance record](final-release.md), [deployment instructions](demo-deployment.md), and [verified results](../README.md#testing-and-verified-release).
