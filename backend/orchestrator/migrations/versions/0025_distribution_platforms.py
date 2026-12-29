"""Widen external distribution copy platforms for YouTube and short-form announcements.

Revision ID: 0025_distribution_platforms
Revises: 0024_public_addresses
"""

from __future__ import annotations

import alembic.op as op

revision = "0025_distribution_platforms"
down_revision = "0024_public_addresses"
branch_labels = None
depends_on = None

NEW_CHECK = "platform IN ('linkedin', 'substack', 'medium', 'youtube', 'x', 'bluesky')"
OLD_CHECK = "platform IN ('linkedin', 'substack', 'medium')"


def upgrade() -> None:
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table("distribution_copies") as batch_op:
            batch_op.drop_constraint("distribution_copies_platform_check", type_="check")
            batch_op.create_check_constraint("distribution_copies_platform_check", NEW_CHECK)
    else:
        op.drop_constraint(
            "distribution_copies_platform_check", "distribution_copies", type_="check"
        )
        op.create_check_constraint(
            "distribution_copies_platform_check", "distribution_copies", NEW_CHECK
        )


def downgrade() -> None:
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table("distribution_copies") as batch_op:
            batch_op.drop_constraint("distribution_copies_platform_check", type_="check")
            batch_op.create_check_constraint("distribution_copies_platform_check", OLD_CHECK)
    else:
        op.drop_constraint(
            "distribution_copies_platform_check", "distribution_copies", type_="check"
        )
        op.create_check_constraint(
            "distribution_copies_platform_check", "distribution_copies", OLD_CHECK
        )
