import pytest

@pytest.mark.asyncio
async def test_create_session_and_send_message_saves_both(client):
    registration = await client.post("/auth/register", json={
        "email": "student@example.com", "password": "strongpass123"
    })
    assert registration.status_code == 201
    token = registration.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post("/chat/session", headers=headers, json={})
    assert created.status_code == 201
    session_id = created.json()["id"]

    sent = await client.post("/chat/message", headers=headers, json={
        "session_id": session_id, "text": "Как подготовиться к экзамену?"
    })
    assert sent.status_code == 200
    assert sent.json()["user_message"]["sender"] == "user"
    assert sent.json()["bot_message"]["sender"] == "bot"

    history = await client.get(f"/chat/history/{session_id}", headers=headers)
    assert history.status_code == 200
    assert len(history.json()) == 2

@pytest.mark.asyncio
async def test_history_is_only_available_to_owner(client):
    first = await client.post("/auth/register", json={
        "email": "first@example.com", "password": "strongpass123"
    })
    second = await client.post("/auth/register", json={
        "email": "second@example.com", "password": "strongpass123"
    })
    token1 = first.json()["access_token"]
    token2 = second.json()["access_token"]
    session = await client.post("/chat/session", headers={"Authorization": f"Bearer {token1}"}, json={})
    session_id = session.json()["id"]

    response = await client.get(
        f"/chat/history/{session_id}",
        headers={"Authorization": f"Bearer {token2}"}
    )
    assert response.status_code == 404

@pytest.mark.asyncio
async def test_empty_message_is_rejected(client):
    registration = await client.post("/auth/register", json={
        "email": "third@example.com", "password": "strongpass123"
    })
    headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}
    session = await client.post("/chat/session", headers=headers, json={})
    response = await client.post("/chat/message", headers=headers, json={
        "session_id": session.json()["id"], "text": "   "
    })
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_user_reuses_the_same_conversation_after_reopening(client):
    registration = await client.post("/auth/register", json={
        "email": "reuse@example.com", "password": "strongpass123"
    })
    headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}

    first = await client.post("/chat/session", headers=headers, json={})
    second = await client.post("/chat/session", headers=headers, json={})

    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]
