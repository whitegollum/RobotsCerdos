"""Dibujo de los participantes

Revisión: 0005
Anterior: 0004
"""

import sqlalchemy as sa

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("participantes", sa.Column("dibujo", sa.Integer(), nullable=True))
    op.execute("UPDATE participantes SET dibujo = robot_id")


def downgrade() -> None:
    op.drop_column("participantes", "dibujo")
