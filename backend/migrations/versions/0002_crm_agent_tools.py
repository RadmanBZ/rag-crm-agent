"""CRM (contacts, deals), tickets, orders read model, conversation ownership.

Revision ID: 0002
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

NEW_TENANT_SCOPED = ("contacts", "deals", "tickets", "orders")


def _id() -> sa.Column:
    return sa.Column("id", UUID(as_uuid=True), primary_key=True)


def _tenant() -> sa.Column:
    return sa.Column(
        "tenant_id",
        UUID(as_uuid=True),
        sa.ForeignKey("tenants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )


def _created() -> sa.Column:
    return sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False)


def upgrade() -> None:
    op.create_table(
        "contacts",
        _id(),
        _tenant(),
        sa.Column("name", sa.String(200)),
        sa.Column("email", sa.String(320)),
        sa.Column("phone", sa.String(40)),
        sa.Column("lead_score", sa.Integer()),
        sa.Column("summary", sa.Text()),
        sa.Column("next_action", sa.Text()),
        _created(),
    )
    op.create_index(
        "uq_contacts_tenant_email",
        "contacts",
        ["tenant_id", "email"],
        unique=True,
        postgresql_where=sa.text("email IS NOT NULL"),
    )
    op.create_index(
        "uq_contacts_tenant_phone",
        "contacts",
        ["tenant_id", "phone"],
        unique=True,
        postgresql_where=sa.text("phone IS NOT NULL"),
    )
    op.create_table(
        "deals",
        _id(),
        _tenant(),
        sa.Column(
            "contact_id",
            UUID(as_uuid=True),
            sa.ForeignKey("contacts.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Numeric(12, 3)),
        _created(),
    )
    op.create_table(
        "tickets",
        _id(),
        _tenant(),
        sa.Column(
            "conversation_id",
            UUID(as_uuid=True),
            sa.ForeignKey("conversations.id", ondelete="SET NULL"),
            index=True,
        ),
        sa.Column("subject", sa.String(200), nullable=False),
        sa.Column("priority", sa.String(10), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        _created(),
    )
    op.create_table(
        "orders",
        _id(),
        _tenant(),
        sa.Column("ref", sa.String(40), nullable=False),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("eta", sa.String(40)),
        sa.Column("total", sa.Numeric(12, 3)),
        _created(),
    )
    op.create_index("uq_orders_tenant_ref", "orders", ["tenant_id", "ref"], unique=True)

    op.add_column(
        "conversations",
        sa.Column(
            "contact_id",
            UUID(as_uuid=True),
            sa.ForeignKey("contacts.id", ondelete="SET NULL"),
            index=True,
        ),
    )
    op.add_column(
        "conversations",
        sa.Column(
            "assignee_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")
        ),
    )
    op.add_column(
        "conversations",
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_conversations_status_updated", "conversations", ["status", "updated_at"])

    for table in NEW_TENANT_SCOPED:
        op.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {table} TO app_tenant")
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
        op.execute(
            f"""
            CREATE POLICY tenant_isolation ON {table}
              USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
              WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
            """
        )


def downgrade() -> None:
    op.drop_index("ix_conversations_status_updated", "conversations")
    for col in ("updated_at", "assignee_id", "contact_id"):
        op.drop_column("conversations", col)
    for table in reversed(NEW_TENANT_SCOPED):
        op.drop_table(table)
