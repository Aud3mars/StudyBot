"""Keep one ongoing conversation per user."""
from alembic import op

revision = "0002_one_conversation_per_user"
down_revision = "0001_initial"
branch_labels = None
depends_on = None

def upgrade():
    # Keep the latest session for each user. Delete messages belonging to older
    # sessions first so the migration is safe even if SQLite FK cascades are off.
    op.execute("""
        DELETE FROM messages
        WHERE session_id IN (
            SELECT old_sessions.id
            FROM chat_sessions AS old_sessions
            WHERE old_sessions.id NOT IN (
                SELECT MAX(id) FROM chat_sessions GROUP BY user_id
            )
        )
    """)
    op.execute("""
        DELETE FROM chat_sessions
        WHERE id NOT IN (
            SELECT MAX(id) FROM chat_sessions GROUP BY user_id
        )
    """)

def downgrade():
    # Removed conversations cannot be reconstructed.
    pass
