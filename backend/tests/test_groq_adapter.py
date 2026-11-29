from __future__ import annotations

from types import SimpleNamespace

from app import llm_adapter
from app.config import settings


def test_groq_adapter_uses_gpt_oss_context_without_trusting_claims(monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "gsk-test-key")
    monkeypatch.setattr(settings, "groq_model", "openai/gpt-oss-120b")

    payloads = []

    class FakeCompletions:
        def create(self, **kwargs):
            payloads.append(kwargs)
            content = (
                '{"intent_summary":"Buyer requests a lower price.",'
                '"objection":"price","requested_terms":["priority onboarding"],'
                '"buyer_stance":"firm","preferred_action":"small_concession",'
                '"strategy_rationale":"Buyer seeks a modest adjustment.","commercial_claims":[{'
                '"claim":"Competitor has a lower quote.","claim_type":"competitor_price",'
                '"verification":"verified"}]}'
            )
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions()))
    monkeypatch.setattr(llm_adapter, "_client", lambda: fake_client)

    result = llm_adapter.classify_buyer_message(
        "A competitor has a lower quote. Can you improve price?",
        {
            "product_category": "Workstations", "buyer_persona": "hard_bargainer",
            "list_price": 84000, "buyer_budget": 76000, "buyer_offer": 72000,
            "quantity": 12, "round_number": 4, "previous_rejections": 2,
            "unit_cost": 54400, "minimum_margin": 22,
        },
    )

    assert result["model_used"] is True
    assert result["provider"] == "groq"
    assert result["model"] == "openai/gpt-oss-120b"
    assert result["objection"] == "price"
    assert result["preferred_action"] == "small_concession"
    assert result["commercial_claims"][0]["verification"] == "unverified"
    assert payloads[0]["model"] == "openai/gpt-oss-120b"
    schema_format = payloads[0]["response_format"]
    assert schema_format["type"] == "json_schema"
    assert schema_format["json_schema"]["strict"] is True
    assert schema_format["json_schema"]["schema"]["additionalProperties"] is False
    import json
    user_payload = json.loads(payloads[0]["messages"][1]["content"].split("\n", 1)[1])
    assert "buyer_message_untrusted" in user_payload
    assert user_payload["strategy_context"]["list_price"] == 84000
    assert "unit_cost" not in user_payload["strategy_context"]
    assert "minimum_margin" not in user_payload["strategy_context"]


def test_groq_adapter_falls_back_without_exposing_provider_error(monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "gsk-test-key")

    def failed_client():
        raise RuntimeError("provider response contains private details")

    monkeypatch.setattr(llm_adapter, "_client", failed_client)
    result = llm_adapter.classify_buyer_message("Can you improve this offer?")
    assert result["model_used"] is False
    assert result["model_status"] == "request_failed"
    assert "private details" not in str(result)
