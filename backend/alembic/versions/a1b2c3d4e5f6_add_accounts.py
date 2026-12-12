"""add_accounts_and_score_weights

Revision ID: a1b2c3d4e5f6
Revises: 5e47eddd3338
Create Date: 2026-12-12 09:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = '5e47eddd3338'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'accounts',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('email', sa.Text(), nullable=False),
        sa.Column('password_hash', sa.Text(), nullable=False),
        sa.Column('client_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
        sa.UniqueConstraint('client_id'),
    )


    # Poids du score choisis par la cliente : les jumeaux existants gardent les poids par defaut
    for name, default in (('w1', '0.5'), ('w2', '0.2'), ('w3', '0.3')):
        op.add_column('client_twin', sa.Column(name, sa.Float(), nullable=False, server_default=default))


def downgrade() -> None:
    for name in ('w3', 'w2', 'w1'):
        op.drop_column('client_twin', name)
    op.drop_table('accounts')
