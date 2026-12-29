"""Sesiones de quien entra con PiarApp

Revisión: 0002
Anterior: 0001
"""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sesiones",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.Text(), nullable=False),
        sa.Column("usuario_id", sa.Integer(), nullable=False),
        sa.Column("nombre", sa.Text(), nullable=False),
        sa.Column("es_superadmin", sa.Boolean(), nullable=False),
        sa.Column("fecha_inicio", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fecha_caducidad", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ultima_comprobacion", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ultimo_fallo", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_sesiones"),
        sa.UniqueConstraint("token_hash", name="uq_sesiones_token_hash"),
    )
    op.create_index("ix_sesiones_usuario_id", "sesiones", ["usuario_id"])
    op.create_table(
        "sesion_clubes",
        sa.Column("sesion_id", sa.Integer(), nullable=False),
        sa.Column("club_id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("rol", sa.String(length=20), nullable=False),
        sa.PrimaryKeyConstraint("sesion_id", "club_id", name="pk_sesion_clubes"),
        sa.ForeignKeyConstraint(
            ["sesion_id"], ["sesiones.id"], name="fk_sesion_clubes_sesion_id_sesiones", ondelete="CASCADE"
        ),
        sa.CheckConstraint("rol IN ('administrador', 'socio')", name="rol"),
    )


def downgrade() -> None:
    op.drop_table("sesion_clubes")
    op.drop_table("sesiones")
