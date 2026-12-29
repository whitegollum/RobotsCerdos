"""Robots de cada club

Revisión: 0003
Anterior: 0002
"""

import sqlalchemy as sa

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "robots",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("club_id", sa.Integer(), nullable=False),
        sa.Column("nombre", sa.Text(), nullable=False),
        sa.Column("nombre_clave", sa.Text(), nullable=False),
        sa.Column("foto", sa.Text(), nullable=True),
        sa.Column("fecha_creacion", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fecha_actualizacion", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_robots"),
        sa.ForeignKeyConstraint(["club_id"], ["clubes.id"], name="fk_robots_club_id_clubes"),
        sa.UniqueConstraint("club_id", "nombre_clave", name="uq_robots_club_id"),
        sa.CheckConstraint("char_length(nombre) BETWEEN 1 AND 60", name="nombre"),
    )


def downgrade() -> None:
    op.drop_table("robots")
