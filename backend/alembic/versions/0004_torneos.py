"""Torneos, participantes y combates

Revisión: 0004
Anterior: 0003
"""

import sqlalchemy as sa

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_unique_constraint("uq_robots_id", "robots", ["id", "club_id"])
    op.create_table(
        "torneos",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("club_id", sa.Integer(), nullable=False),
        sa.Column("nombre", sa.Text(), nullable=False),
        sa.Column("nombre_clave", sa.Text(), nullable=False),
        sa.Column("estado", sa.Text(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("fecha_creacion", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fecha_actualizacion", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fecha_finalizacion", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_torneos"),
        sa.ForeignKeyConstraint(["club_id"], ["clubes.id"], name="fk_torneos_club_id_clubes"),
        sa.UniqueConstraint("club_id", "nombre_clave", name="uq_torneos_club_id"),
        sa.UniqueConstraint("id", "club_id", name="uq_torneos_id"),
        sa.CheckConstraint("char_length(nombre) BETWEEN 1 AND 80", name="nombre"),
        sa.CheckConstraint("estado IN ('en_directo', 'finalizado')", name="estado"),
        sa.CheckConstraint(
            "(estado = 'finalizado') = (fecha_finalizacion IS NOT NULL)", name="fecha_finalizacion"
        ),
    )
    op.create_index(
        "uq_torneos_en_directo",
        "torneos",
        ["club_id"],
        unique=True,
        postgresql_where=sa.text("estado = 'en_directo'"),
    )
    op.create_table(
        "participantes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("torneo_id", sa.Integer(), nullable=False),
        sa.Column("club_id", sa.Integer(), nullable=False),
        sa.Column("robot_id", sa.Integer(), nullable=True),
        sa.Column("nombre", sa.Text(), nullable=True),
        sa.Column("foto", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_participantes"),
        sa.UniqueConstraint("id", "torneo_id", name="uq_participantes_id"),
        sa.UniqueConstraint("torneo_id", "robot_id", name="uq_participantes_torneo_id"),
        sa.ForeignKeyConstraint(
            ["torneo_id", "club_id"],
            ["torneos.id", "torneos.club_id"],
            name="fk_participantes_torneo_id_torneos",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["robot_id", "club_id"],
            ["robots.id", "robots.club_id"],
            name="fk_participantes_robot_id_robots",
            ondelete="SET NULL (robot_id)",
        ),
        sa.CheckConstraint("robot_id IS NOT NULL OR nombre IS NOT NULL", name="nombre"),
    )
    op.create_index("ix_participantes_robot_id", "participantes", ["robot_id"])
    op.create_table(
        "combates",
        sa.Column("torneo_id", sa.Integer(), nullable=False),
        sa.Column("ronda", sa.Integer(), nullable=False),
        sa.Column("posicion", sa.Integer(), nullable=False),
        sa.Column("rival_1_id", sa.Integer(), nullable=True),
        sa.Column("rival_2_id", sa.Integer(), nullable=True),
        sa.Column("ganador_id", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("torneo_id", "ronda", "posicion", name="pk_combates"),
        sa.ForeignKeyConstraint(
            ["torneo_id"], ["torneos.id"], name="fk_combates_torneo_id_torneos", ondelete="CASCADE"
        ),
        *[
            sa.ForeignKeyConstraint(
                [columna, "torneo_id"],
                ["participantes.id", "participantes.torneo_id"],
                name=f"fk_combates_{columna}_participantes",
            )
            for columna in ("rival_1_id", "rival_2_id", "ganador_id")
        ],
        sa.CheckConstraint("ronda >= 1 AND posicion >= 0", name="sitio"),
        sa.CheckConstraint("rival_1_id <> rival_2_id", name="rivales"),
        sa.CheckConstraint(
            "ganador_id IS NULL OR ganador_id IS NOT DISTINCT FROM rival_1_id"
            " OR ganador_id IS NOT DISTINCT FROM rival_2_id",
            name="ganador",
        ),
        sa.CheckConstraint(
            "CASE WHEN ronda = 1"
            " THEN rival_1_id IS NOT NULL AND (rival_2_id IS NOT NULL OR ganador_id IS NOT NULL)"
            " ELSE ganador_id IS NULL OR (rival_1_id IS NOT NULL AND rival_2_id IS NOT NULL) END",
            name="pase",
        ),
    )


def downgrade() -> None:
    op.drop_table("combates")
    op.drop_table("participantes")
    op.drop_table("torneos")
    op.drop_constraint("uq_robots_id", "robots")
